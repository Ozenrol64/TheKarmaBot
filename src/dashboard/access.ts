import { Client, Guild, GuildMember, PermissionFlagsBits, PermissionsBitField } from "discord.js";
import type { ShewenyClient } from "sheweny";
import { isTicketStaff } from "../services/tickets";
import { DBTicketSettings } from "../structures/class";
import * as guildSettings from "../structures/providers/guildProvider";
import * as moderationSettings from "../structures/providers/moderationProvider";
import { UserError } from "../util/userError";

// Les droits du dashboard sont ceux de Discord, relus à chaque requête.
export type Permissions = {
    manage: boolean
    admin: boolean
    ban: boolean
    kick: boolean
    moderate: boolean
    tickets: boolean
}

function permissionsOf(member: GuildMember, tickets: DBTicketSettings): Permissions {
    const has = (flag: bigint) => member.permissions.has(flag);
    return {
        manage: has(PermissionFlagsBits.ManageGuild),
        admin: has(PermissionFlagsBits.Administrator),
        ban: has(PermissionFlagsBits.BanMembers),
        kick: has(PermissionFlagsBits.KickMembers),
        moderate: has(PermissionFlagsBits.ModerateMembers),
        tickets: isTicketStaff(member, tickets)
    };
}

// Retient les absents 5 minutes pour ne pas interroger Discord à chaque page.
const absent = new Map<string, number>();

async function findMember(guild: Guild, userId: string): Promise<GuildMember | null> {
    const cached = guild.members.cache.get(userId);
    if (cached) return cached;

    const key = `${guild.id}:${userId}`;
    if (absent.get(key) > Date.now()) return null;
    absent.delete(key);
    try {
        return await guild.members.fetch(userId);
    } catch (err) {
        absent.set(key, Date.now() + 5 * 60 * 1000);
        return null;
    }
}

export const isBotAdmin = (client: Client, userId: string) => (client as ShewenyClient).admins.includes(userId);

export async function assertNotBlacklisted(client: Client, userId: string) {
    if (isBotAdmin(client, userId)) return;
    const moderation = await moderationSettings.getModeration();
    if (moderation?.blacklist.users.includes(userId)) throw new UserError("Tu es sur la liste noire du bot.", 403);
}

export async function guildAccess(client: Client, guildId: string, userId: string) {
    const guild = client.guilds.cache.get(guildId);
    const member = guild && await findMember(guild, userId);
    // Même réponse dans tous les cas : on ne révèle pas quels serveurs utilisent le bot
    const denied = new UserError("Ce serveur n'existe pas ou tu n'y as pas accès.", 404);
    if (!member) throw denied;

    const [settings, moderation] = await Promise.all([guildSettings.getGuild(guild), moderationSettings.getModeration()]);
    const permissions = permissionsOf(member, settings.tickets);
    if (!Object.values(permissions).some(Boolean)) throw denied;

    if (!isBotAdmin(client, userId)) {
        if (moderation?.blacklist.guild.includes(guildId)) throw new UserError("Ce serveur est blacklisté.", 403);
        // Le propriétaire garde l'accès pour pouvoir se retirer lui-même de la liste
        if (settings.blacklist.users.includes(userId) && guild.ownerId !== userId) throw new UserError("Tu es sur la liste noire de ce serveur.", 403);
    }
    return { guild, member, settings, permissions };
}

export type GuildAccess = Awaited<ReturnType<typeof guildAccess>>;

export async function accessibleGuilds(client: Client, userId: string) {
    const results = await Promise.all(client.guilds.cache.map(guild => guildAccess(client, guild.id, userId).catch((err): null => {
        if (err instanceof UserError) return null;
        throw err;
    })));
    return results.filter(Boolean);
}

const needed: [bigint, string][] = [
    [PermissionFlagsBits.ManageChannels, "Gérer les salons"],
    [PermissionFlagsBits.ManageRoles, "Gérer les rôles"],
    [PermissionFlagsBits.BanMembers, "Bannir des membres"],
    [PermissionFlagsBits.KickMembers, "Expulser des membres"],
    [PermissionFlagsBits.ModerateMembers, "Exclure temporairement des membres"],
    [PermissionFlagsBits.ManageMessages, "Gérer les messages"],
];

export const missingBotPermissions = (guild: Guild) => needed.filter(([flag]) => !guild.members.me?.permissions.has(flag)).map(([, name]) => name);

export function inviteUrl(client: Client) {
    const permissions = new PermissionsBitField([
        ...needed.map(([flag]) => flag), PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.ReadMessageHistory
    ]);
    return `https://discord.com/oauth2/authorize?client_id=${client.application.id}&scope=bot+applications.commands&permissions=${permissions.bitfield}`;
}

// Charge la liste complète des membres au plus une fois toutes les 10 minutes.
const loading = new Map<string, { at: number, done: Promise<unknown> }>();

export async function loadMembers(guild: Guild) {
    if (guild.members.cache.size >= guild.memberCount) return;
    let entry = loading.get(guild.id);
    if (!entry || Date.now() - entry.at > 10 * 60 * 1000) {
        entry = { at: Date.now(), done: guild.members.fetch({ time: 15000 }).catch(() => console.log(`Liste des membres de ${guild.name} incomplète`)) };
        loading.set(guild.id, entry);
    }
    await entry.done;
}
