import { randomBytes } from "node:crypto";
import { ChannelType, Client, Guild, OverwriteType, TextChannel } from "discord.js";
import { NextFunction, Request, Response, Router } from "express";
import { z } from "zod";
import { MAX_MUTE_MINUTES, sanction } from "../services/moderation";
import { record } from "../services/journal";
import * as tickets from "../services/tickets";
import { DBSession } from "../structures/class";
import { Journal } from "../structures/models/journalModel";
import { Ticket } from "../structures/models/ticketModel";
import * as guildSettings from "../structures/providers/guildProvider";
import * as moderationSettings from "../structures/providers/moderationProvider";
import { levelProgress } from "../util/levels";
import { UserError } from "../util/userError";
import {
    accessibleGuilds, assertNotBlacklisted, guildAccess, GuildAccess, inviteUrl, isBotAdmin, loadMembers, missingBotPermissions, Permissions
} from "./access";

const PAGE = 25;
const snowflake = z.string().regex(/^\d{17,20}$/, "Identifiant Discord invalide.");
const pageQuery = z.coerce.number().int().min(1).max(10000).catch(1);
const text = (max: number) => z.string().trim().min(1, "Un champ obligatoire est vide.").max(max, `${max} caractères maximum.`);
const search = (value: unknown) => String(value ?? "").trim().slice(0, 100);
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const access = (res: Response) => res.locals.access as GuildAccess;
const session = (res: Response) => res.locals.session as DBSession;
const me = (res: Response) => ({ id: access(res).member.id, name: access(res).member.user.tag });

const need = (...any: (keyof Permissions)[]) => (req: Request, res: Response, next: NextFunction) => {
    if (!any.some(permission => access(res).permissions[permission])) throw new UserError("Tu n'as pas la permission de faire ça sur ce serveur.", 403);
    next();
};

// 60 modifications par minute et par personne
const writes = new Map<string, { count: number, until: number }>();
function limitWrites(req: Request, res: Response, next: NextFunction) {
    if (req.method === "GET") return next();
    const id = session(res).userId;
    const now = Date.now();
    if (writes.size > 1000) writes.forEach((value, key) => value.until < now && writes.delete(key));
    const entry = writes.get(id);
    if (!entry || entry.until < now) writes.set(id, { count: 1, until: now + 60_000 });
    else if (++entry.count > 60) throw new UserError("Trop d'actions d'un coup, attends une minute.", 429);
    next();
}

async function userInfo(client: Client, id: string) {
    const user = client.users.cache.get(id) ?? await client.users.fetch(id).catch((): null => null);
    return { id, name: user?.tag ?? id, avatar: user?.displayAvatarURL({ size: 64 }) ?? null };
}

// Les membres actuels du serveur, avec leur XP. Les bots et les anciens membres n'y sont pas.
async function ranking({ guild, settings }: GuildAccess) {
    await loadMembers(guild);
    const saved = new Map(settings.members.map(mem => [mem.id, mem]));
    return guild.members.cache.filter(member => !member.user.bot).map(member => {
        const exp = saved.get(member.id)?.exp ?? 0;
        const level = saved.get(member.id)?.level ?? 0;
        return {
            id: member.id, name: member.displayName, tag: member.user.tag, avatar: member.displayAvatarURL({ size: 64 }),
            exp, level, ...levelProgress(level, exp)
        };
    }).sort((a, b) => b.exp - a.exp || a.name.localeCompare(b.name)).map((member, i) => ({ rank: i + 1, ...member }));
}

const ticketView = (ticket: any) => ({
    number: ticket.number, subject: ticket.subject, category: ticket.category, details: ticket.details, status: ticket.status,
    author: { id: ticket.authorId, name: ticket.authorName }, claimedBy: ticket.claimedByName, claimedById: ticket.claimedById,
    openedAt: ticket.openedAt, closedAt: ticket.closedAt, closedBy: ticket.closedByName, closeReason: ticket.closeReason,
    channelId: ticket.channelId, channelDeleted: ticket.channelDeleted
});

export function apiRoutes(client: Client): Router {
    const router = Router();
    router.use(limitWrites);
    router.use(async (req, res, next) => {
        await assertNotBlacklisted(client, session(res).userId);
        next();
    });

    router.get("/me", async (req, res) => {
        const { userId, username, avatar, csrf } = session(res);
        const guilds = await accessibleGuilds(client, userId);
        res.json({
            user: { id: userId, name: username, avatar },
            csrf,
            botAdmin: isBotAdmin(client, userId),
            invite: inviteUrl(client),
            canReadMessages: client.options.intents.has("MessageContent"),
            guilds: guilds.map(({ guild, permissions }) => ({
                id: guild.id, name: guild.name, icon: guild.iconURL({ size: 128 }), memberCount: guild.memberCount, permissions
            })).sort((a, b) => a.name.localeCompare(b.name))
        });
    });

    router.use("/guilds/:guildId", async (req, res, next) => {
        res.locals.access = await guildAccess(client, String(req.params.guildId), session(res).userId);
        next();
    }, guildRoutes(client));

    router.use("/admin", (req, res, next) => {
        if (!isBotAdmin(client, session(res).userId)) throw new UserError("Page introuvable.", 404);
        next();
    }, adminRoutes(client));

    router.use(() => { throw new UserError("Page introuvable.", 404); });
    return router;
}

function guildRoutes(client: Client): Router {
    const router = Router({ mergeParams: true });

    /* ---------- Vue d'ensemble ---------- */

    router.get("/overview", async (req, res) => {
        const { guild, settings, permissions } = access(res);
        const [members, open, unclaimed, oldest, journal] = await Promise.all([
            ranking(access(res)),
            Ticket.countDocuments({ guildId: guild.id, status: "open" }),
            Ticket.countDocuments({ guildId: guild.id, status: "open", claimedById: null }),
            Ticket.findOne({ guildId: guild.id, status: "open" }).sort({ openedAt: 1 }).select("openedAt").lean(),
            permissions.manage ? Journal.find({ guildId: guild.id }).sort({ at: -1 }).limit(6).lean() : []
        ]);
        const levels: number[] = [];
        members.forEach(member => levels[member.level] = (levels[member.level] ?? 0) + 1);

        res.json({
            levels: Array.from(levels, count => count ?? 0),
            memberCount: members.length,
            top: members.filter(member => member.exp > 0).slice(0, 5),
            tickets: { open, unclaimed, oldest: oldest?.openedAt ?? null },
            blacklist: { users: settings.blacklist.users.length, channels: settings.blacklist.channels.length },
            logChannel: guild.channels.cache.get(settings.logChannel)?.name ?? null,
            missingPermissions: missingBotPermissions(guild),
            journal
        });
    });

    /* ---------- Niveaux et membres ---------- */

    router.get("/members", async (req, res) => {
        const q = search(req.query.q).toLowerCase();
        const level = z.coerce.number().int().min(0).optional().catch(undefined).parse(req.query.level);
        const page = pageQuery.parse(req.query.page);
        const found = (await ranking(access(res))).filter(member =>
            (!q || member.name.toLowerCase().includes(q) || member.tag.toLowerCase().includes(q) || member.id === q)
            && (level === undefined || member.level === level));
        res.json({ total: found.length, pageSize: PAGE, members: found.slice((page - 1) * PAGE, page * PAGE) });
    });

    router.get("/members/:userId", async (req, res) => {
        const { guild } = access(res);
        const userId = snowflake.parse(req.params.userId);
        const member = (await ranking(access(res))).find(mem => mem.id === userId);
        if (!member) throw new UserError("Ce membre n'est plus sur le serveur.", 404);
        const [discord, journal, ticketCount] = await Promise.all([
            // Relu chez Discord : un mute donné à l'instant doit déjà se voir
            guild.members.fetch({ user: userId, force: true }),
            Journal.find({ guildId: guild.id, targetId: userId, type: { $in: ["ban", "unban", "kick", "mute", "unmute"] } }).sort({ at: -1 }).limit(10).lean(),
            Ticket.countDocuments({ guildId: guild.id, authorId: userId })
        ]);
        res.json({
            ...member, journal, ticketCount,
            joinedAt: discord.joinedAt,
            createdAt: discord.user.createdAt,
            mutedUntil: discord.isCommunicationDisabled() ? discord.communicationDisabledUntil : null,
            roles: discord.roles.cache.filter(role => role.id !== guild.id).sort((a, b) => b.position - a.position).map(role => role.name)
        });
    });

    router.patch("/members/:userId", need("manage"), async (req, res) => {
        const { guild } = access(res);
        const userId = snowflake.parse(req.params.userId);
        const { exp } = z.object({ exp: z.number("L'XP doit être un nombre entier.").int("L'XP doit être un nombre entier.").min(0, "L'XP ne peut pas être négative.").max(1e12, "C'est un peu trop d'XP.") }).parse(req.body);
        const target = guild.members.cache.get(userId);
        if (!target || target.user.bot) throw new UserError("Ce membre n'est plus sur le serveur.", 404);
        const before = access(res).settings.members.find(mem => mem.id === userId)?.exp ?? 0;
        const result = await guildSettings.setExp(guild, userId, exp);
        await record(guild, "xp", me(res), "dashboard", { target: { id: userId, name: target.user.tag }, detail: `${before} → ${exp} XP` });
        res.json({ ...result, ...levelProgress(result.level, result.exp) });
    });

    /* ---------- Modération ---------- */

    const sanctionPermission = { ban: "ban", unban: "ban", kick: "kick", mute: "moderate", unmute: "moderate" } as const;

    router.post("/sanctions", async (req, res) => {
        const body = z.object({
            type: z.enum(["ban", "unban", "kick", "mute", "unmute"]),
            userId: snowflake,
            reason: z.string().trim().max(400, "400 caractères maximum.").optional(),
            minutes: z.number().int().min(1).max(MAX_MUTE_MINUTES, "28 jours maximum.").optional()
        }).parse(req.body);
        const { guild, member, permissions } = access(res);
        if (!permissions[sanctionPermission[body.type]]) throw new UserError("Tu n'as pas la permission de faire ça sur ce serveur.", 403);
        const { target } = await sanction({ guild, moderator: member, targetId: body.userId, type: body.type, reason: body.reason, minutes: body.minutes, source: "dashboard" });
        res.json({ name: target.tag });
    });

    router.get("/bans", need("ban"), async (req, res) => {
        const { guild } = access(res);
        if (!guild.members.me?.permissions.has("BanMembers")) throw new UserError("Il manque au bot la permission de bannir des membres.", 403);
        const bans = await guild.bans.fetch({ limit: 200, cache: false });
        res.json(bans.map(ban => ({ id: ban.user.id, name: ban.user.tag, avatar: ban.user.displayAvatarURL({ size: 64 }), reason: ban.reason ?? null })));
    });

    router.get("/journal", need("manage", "ban", "kick", "moderate"), async (req, res) => {
        const { guild, permissions } = access(res);
        const page = pageQuery.parse(req.query.page);
        const groups: Record<string, string[]> = {
            sanctions: ["ban", "unban", "kick", "mute", "unmute"],
            tickets: ["ticket_open", "ticket_claim", "ticket_close", "ticket_reopen", "ticket_delete"],
            reglages: ["xp", "blacklist_add", "blacklist_remove", "log_channel", "ticket_settings"]
        };
        // Sans la gestion du serveur, un modérateur ne voit que les sanctions
        const types = permissions.manage ? groups[search(req.query.type)] : groups.sanctions;
        const filter = { guildId: guild.id, ...(types && { type: { $in: types } }) } as object;
        const [total, entries] = await Promise.all([
            Journal.countDocuments(filter),
            Journal.find(filter).sort({ at: -1 }).skip((page - 1) * PAGE).limit(PAGE).lean()
        ]);
        res.json({ total, pageSize: PAGE, entries });
    });

    /* ---------- Liste noire ---------- */

    router.get("/blacklist", need("ban"), async (req, res) => {
        const { guild, settings } = access(res);
        res.json({
            users: await Promise.all(settings.blacklist.users.map(id => userInfo(client, id))),
            channels: settings.blacklist.channels.map(id => ({ id, name: guild.channels.cache.get(id)?.name ?? null })),
            available: textChannels(guild)
        });
    });

    const blacklistKind = z.enum(["users", "channels"]);

    router.post("/blacklist/:kind", need("ban"), async (req, res) => {
        const { guild } = access(res);
        const kind = blacklistKind.parse(req.params.kind);
        const { id } = z.object({ id: snowflake }).parse(req.body);
        if (kind === "channels" && !guild.channels.cache.has(id)) throw new UserError("Ce salon n'existe pas sur ce serveur.", 404);
        const name = kind === "channels" ? `#${guild.channels.cache.get(id).name}` : (await userInfo(client, id)).name;
        if (!await guildSettings.addToBlacklist(guild, kind, id)) throw new UserError(`${name} est déjà dans la liste noire.`, 409);
        await record(guild, "blacklist_add", me(res), "dashboard", { target: { id, name } });
        res.json({ name });
    });

    router.delete("/blacklist/:kind/:id", need("ban"), async (req, res) => {
        const { guild } = access(res);
        const kind = blacklistKind.parse(req.params.kind);
        const id = snowflake.parse(req.params.id);
        const channel = guild.channels.cache.get(id)?.name;
        const name = kind === "channels" ? (channel ? `#${channel}` : id) : (await userInfo(client, id)).name;
        if (!await guildSettings.removeFromBlacklist(guild, kind, id)) throw new UserError(`${name} n'est pas dans la liste noire.`, 404);
        await record(guild, "blacklist_remove", me(res), "dashboard", { target: { id, name } });
        res.json({ name });
    });

    /* ---------- Tickets ---------- */

    router.get("/tickets", need("tickets"), async (req, res) => {
        const { guild } = access(res);
        const q = search(req.query.q);
        const page = pageQuery.parse(req.query.page);
        const status = z.enum(["open", "closed"]).catch("open").parse(req.query.status);
        const filter: Record<string, unknown> = { guildId: guild.id, status };
        if (/^#?\d{1,9}$/.test(q)) filter.number = Number(q.replace("#", ""));
        else if (q) {
            const like = { $regex: escapeRegex(q), $options: "i" };
            filter.$or = [{ subject: like }, { authorName: like }, { category: like }];
        }
        const [total, found, open, closed] = await Promise.all([
            Ticket.countDocuments(filter),
            Ticket.find(filter).select("-transcript").sort(status === "open" ? { openedAt: 1 } : { closedAt: -1 }).skip((page - 1) * PAGE).limit(PAGE).lean(),
            Ticket.countDocuments({ guildId: guild.id, status: "open" }),
            Ticket.countDocuments({ guildId: guild.id, status: "closed" })
        ]);
        res.json({ total, pageSize: PAGE, counts: { open, closed }, tickets: found.map(ticketView) });
    });

    const ticketOf = async (req: Request, res: Response) => {
        const number = z.coerce.number().int().min(1).catch(0).parse(req.params.number);
        const ticket = await tickets.findByNumber(access(res).guild, number);
        if (!ticket) throw new UserError("Ce ticket n'existe pas.", 404);
        return ticket;
    };

    router.get("/tickets/:number", need("tickets"), async (req, res) => {
        const { guild } = access(res);
        const ticket = await ticketOf(req, res);
        const channel = tickets.channelOf(guild, ticket);
        const guests = channel?.permissionOverwrites.cache
            .filter(overwrite => overwrite.type === OverwriteType.Member && ![ticket.authorId, client.user.id].includes(overwrite.id))
            .map(overwrite => overwrite.id) ?? [];
        res.json({
            ...ticketView(ticket),
            ...await tickets.conversation(guild, ticket),
            guests: await Promise.all(guests.map(id => userInfo(client, id))),
            url: channel ? channel.url : null
        });
    });

    router.post("/tickets/:number/:action", need("tickets"), async (req, res) => {
        const { member } = access(res);
        const action = z.enum(["claim", "close", "reopen", "delete", "reply", "add", "remove"]).parse(req.params.action);
        const ticket = await ticketOf(req, res);
        const userId = () => z.object({ userId: snowflake }).parse(req.body).userId;

        switch (action) {
            case "claim": await tickets.claimTicket(ticket, member, "dashboard"); break;
            case "close": await tickets.closeTicket(ticket, member, z.object({ reason: z.string().max(200, "200 caractères maximum.").optional() }).parse(req.body).reason, "dashboard"); break;
            case "reopen": await tickets.reopenTicket(ticket, member, "dashboard"); break;
            case "delete": await tickets.deleteTicketChannel(ticket, member, "dashboard"); break;
            case "reply": await tickets.reply(ticket, member, z.object({ content: text(1800) }).parse(req.body).content); break;
            case "add": await tickets.setTicketMember(ticket, member, userId(), true); break;
            case "remove": await tickets.setTicketMember(ticket, member, userId(), false); break;
        }
        res.json({ ok: true });
    });

    /* ---------- Réglages ---------- */

    router.get("/settings", need("admin"), (req, res) => {
        const { guild, settings } = access(res);
        const { counter, ...ticketSettings } = settings.toObject().tickets;
        res.json({
            logChannel: guild.channels.cache.has(settings.logChannel) ? settings.logChannel : null,
            tickets: ticketSettings,
            channels: textChannels(guild),
            parents: guild.channels.cache.filter(channel => channel.type === ChannelType.GuildCategory).map(channel => ({ id: channel.id, name: channel.name })),
            roles: guild.roles.cache.filter(role => role.id !== guild.id && !role.managed).sort((a, b) => b.position - a.position).map(role => ({ id: role.id, name: role.name })),
            missingPermissions: missingBotPermissions(guild)
        });
    });

    router.put("/settings/log-channel", need("admin"), async (req, res) => {
        const { guild } = access(res);
        const { channelId } = z.object({ channelId: snowflake.nullable() }).parse(req.body);
        const channel = channelId && textChannels(guild).find(c => c.id === channelId);
        if (channelId && !channel) throw new UserError("Ce salon n'existe pas sur ce serveur.", 404);
        await guildSettings.setLogChannel(guild, channelId);
        await record(guild, "log_channel", me(res), "dashboard", { detail: channel ? `#${channel.name}` : "Désactivé" });
        res.json({ ok: true });
    });

    router.put("/settings/tickets", need("admin"), async (req, res) => {
        const { guild, settings } = access(res);
        const body = z.object({
            panelTitle: text(100),
            panelText: text(1000),
            welcomeText: text(1000),
            parentId: snowflake.nullable(),
            staffRoles: z.array(snowflake).max(10, "10 rôles maximum."),
            maxOpen: z.number().int().min(1).max(10),
            categories: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]{1,32}$/).optional(), label: text(80) })).min(1, "Il faut au moins un bouton.").max(5, "5 boutons maximum.")
        }).parse(req.body);
        if (body.parentId && guild.channels.cache.get(body.parentId)?.type !== ChannelType.GuildCategory) throw new UserError("Cette catégorie n'existe pas sur ce serveur.", 404);
        if (body.staffRoles.some(id => id === guild.id || !guild.roles.cache.has(id))) throw new UserError("Un des rôles n'existe pas sur ce serveur.", 404);

        const categories = body.categories.map(({ id, label }) => ({ id: id ?? randomBytes(4).toString("hex"), label }));
        if (new Set(categories.map(c => c.id)).size !== categories.length) throw new UserError("Deux boutons ont le même identifiant.");

        await guildSettings.updateTicketSettings(guild, { ...body, categories });
        await record(guild, "ticket_settings", me(res), "dashboard");
        // Le panneau déjà publié suit les nouveaux réglages
        const panel = guild.channels.cache.get(settings.tickets.panelChannelId);
        if (panel) await tickets.publishPanel(guild, panel.id);
        res.json({ categories, panelUpdated: Boolean(panel) });
    });

    router.post("/settings/tickets/panel", need("admin"), async (req, res) => {
        const { guild } = access(res);
        const { channelId } = z.object({ channelId: snowflake }).parse(req.body);
        const channel = await tickets.publishPanel(guild, channelId);
        res.json({ name: channel.name });
    });

    return router;
}

const textChannels = (guild: Guild) => guild.channels.cache
    .filter(channel => channel.type === ChannelType.GuildText || channel.type === ChannelType.GuildAnnouncement)
    .sort((a, b) => (a as TextChannel).rawPosition - (b as TextChannel).rawPosition)
    .map(channel => ({ id: channel.id, name: channel.name }));

/* ---------- Espace développeur ---------- */

function adminRoutes(client: Client): Router {
    const router = Router();
    const kindOf = z.enum(["users", "guild"]);

    router.get("/", async (req, res) => {
        const { blacklist } = await moderationSettings.getModeration();
        res.json({
            uptime: client.uptime,
            ping: client.ws.ping,
            guilds: client.guilds.cache.map(guild => ({ id: guild.id, name: guild.name, icon: guild.iconURL({ size: 64 }), memberCount: guild.memberCount })).sort((a, b) => b.memberCount - a.memberCount),
            users: await Promise.all(blacklist.users.map(id => userInfo(client, id))),
            blockedGuilds: blacklist.guild.map(id => ({ id, name: client.guilds.cache.get(id)?.name ?? null }))
        });
    });

    router.post("/blacklist/:kind", async (req, res) => {
        const kind = kindOf.parse(req.params.kind);
        const { id } = z.object({ id: snowflake }).parse(req.body);
        if (kind === "users" && isBotAdmin(client, id)) throw new UserError("Tu ne peux pas bloquer un développeur du bot.");
        if (!await moderationSettings.addToGlobalBlacklist(kind, id)) throw new UserError("Déjà dans la liste noire globale.", 409);
        res.json({ ok: true });
    });

    router.delete("/blacklist/:kind/:id", async (req, res) => {
        if (!await moderationSettings.removeFromGlobalBlacklist(kindOf.parse(req.params.kind), String(req.params.id))) throw new UserError("Absent de la liste noire globale.", 404);
        res.json({ ok: true });
    });

    return router;
}
