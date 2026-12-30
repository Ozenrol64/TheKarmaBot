import {
    ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, Guild, GuildMember, Message,
    ModalBuilder, OverwriteType, PermissionFlagsBits, TextChannel, TextInputBuilder, TextInputStyle
} from "discord.js";
import type { HydratedDocument } from "mongoose";
import { DBTicket, DBTicketSettings, DBTranscriptMessage } from "../structures/class";
import { Ticket } from "../structures/models/ticketModel";
import * as guildSettings from "../structures/providers/guildProvider";
import { fromDiscord, UserError } from "../util/userError";
import { record, sendLog, Source } from "./journal";

export type TicketDoc = HydratedDocument<DBTicket>;

const MAX_TRANSCRIPT = 1000;
const actorOf = (member: GuildMember) => ({ id: member.id, name: member.user.tag });

export const ticketName = (ticket: Pick<DBTicket, "number">) => `ticket-${String(ticket.number).padStart(4, '0')}`;

export function isTicketStaff(member: GuildMember, settings: DBTicketSettings): boolean {
    return member.permissions.has(PermissionFlagsBits.ManageGuild) || settings.staffRoles.some(id => member.roles.cache.has(id));
}

async function requireStaff(member: GuildMember) {
    const { tickets } = await guildSettings.getGuild(member.guild);
    if (!isTicketStaff(member, tickets)) throw new UserError("Seule l'équipe peut faire ça.", 403);
}

export function findByChannel(channelId: string): Promise<TicketDoc> {
    return Ticket.findOne({ channelId }).select('-transcript') as unknown as Promise<TicketDoc>;
}

export function findByNumber(guild: Guild, number: number): Promise<TicketDoc> {
    return Ticket.findOne({ guildId: guild.id, number }).select('-transcript') as unknown as Promise<TicketDoc>;
}

/* ---------- Panneau et formulaire ---------- */

function panelMessage(settings: DBTicketSettings) {
    return {
        embeds: [new EmbedBuilder().setColor('#dc143c').setTitle(settings.panelTitle).setDescription(settings.panelText)],
        components: [new ActionRowBuilder<ButtonBuilder>().addComponents(settings.categories.map(category =>
            new ButtonBuilder().setCustomId(`ticket:open:${category.id}`).setLabel(category.label).setStyle(ButtonStyle.Success)
        ))]
    };
}

// Publie le panneau. S'il existe déjà dans ce salon, il est mis à jour sur place.
export async function publishPanel(guild: Guild, channelId: string): Promise<TextChannel> {
    const { tickets } = await guildSettings.getGuild(guild);
    const channel = guild.channels.cache.get(channelId) as TextChannel;
    if (!channel?.isTextBased()) throw new UserError("Ce salon n'existe plus.", 404);

    try {
        const old = tickets.panelMessageId && await (guild.channels.cache.get(tickets.panelChannelId) as TextChannel)
            ?.messages.fetch(tickets.panelMessageId).catch((): null => null);
        if (old && old.channelId === channelId) {
            await old.edit(panelMessage(tickets));
            return channel;
        }
        const message = await channel.send(panelMessage(tickets));
        await guildSettings.updateTicketSettings(guild, { panelChannelId: channelId, panelMessageId: message.id });
        if (old) await old.delete().catch(() => { });
        return channel;
    } catch (err) {
        throw fromDiscord(err);
    }
}

export function openModal(categoryId: string) {
    const input = (id: string, label: string, style: TextInputStyle, max: number, required: boolean) =>
        new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style).setMaxLength(max).setRequired(required)
        );
    return new ModalBuilder().setCustomId(`ticket:form:${categoryId}`).setTitle("Nouveau ticket").addComponents(
        input("subject", "Sujet", TextInputStyle.Short, 100, true),
        input("details", "Explique ta demande", TextInputStyle.Paragraph, 1000, false)
    );
}

export function closeModal() {
    return new ModalBuilder().setCustomId("ticket:closeform").setTitle("Fermer le ticket").addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId("reason").setLabel("Raison (facultatif)").setStyle(TextInputStyle.Short).setMaxLength(200).setRequired(false)
        )
    );
}

const openButtons = () => new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("ticket:claim").setLabel("Prendre en charge").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("ticket:close").setLabel("Fermer").setStyle(ButtonStyle.Danger)
);

const closedButtons = () => new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("ticket:reopen").setLabel("Rouvrir").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("ticket:delete").setLabel("Supprimer le salon").setStyle(ButtonStyle.Danger)
);

/* ---------- Cycle de vie ---------- */

const opening = new Set<string>();

export async function openTicket(member: GuildMember, categoryId: string, subject: string, details: string): Promise<TextChannel> {
    const { guild } = member;
    const key = `${guild.id}:${member.id}`;
    if (opening.has(key)) throw new UserError("Ton ticket est déjà en cours de création.");
    opening.add(key);

    try {
        const { tickets: settings } = await guildSettings.getGuild(guild);
        const category = settings.categories.find(c => c.id === categoryId) ?? settings.categories[0];

        const open = await Ticket.countDocuments({ guildId: guild.id, authorId: member.id, status: "open" });
        if (open >= settings.maxOpen) {
            throw new UserError(open > 1 ? `Tu as déjà ${open} tickets ouverts.` : "Tu as déjà un ticket ouvert.");
        }

        const see = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles];
        const staffRoles = settings.staffRoles.filter(id => guild.roles.cache.has(id));
        const number = await guildSettings.nextTicketNumber(guild);
        const channel = await guild.channels.create({
            name: ticketName({ number }),
            type: ChannelType.GuildText,
            parent: guild.channels.cache.has(settings.parentId) ? settings.parentId : null,
            topic: `${subject} (${member.user.tag})`,
            permissionOverwrites: [
                { id: guild.roles.everyone.id, type: OverwriteType.Role, deny: [PermissionFlagsBits.ViewChannel] },
                { id: guild.client.user.id, type: OverwriteType.Member, allow: see },
                { id: member.id, type: OverwriteType.Member, allow: see },
                ...staffRoles.map(id => ({ id, type: OverwriteType.Role, allow: see }))
            ]
        });

        try {
            await Ticket.create({
                guildId: guild.id, number, channelId: channel.id, authorId: member.id, authorName: member.user.tag,
                category: category.label, subject, details
            });
        } catch (err) {
            await channel.delete().catch(() => { });
            throw err;
        }

        const embed = new EmbedBuilder().setColor('#dc143c').setTitle(subject)
            .setDescription([details, settings.welcomeText].filter(Boolean).join('\n\n') || null)
            .setFooter({ text: category.label });
        await channel.send({
            content: [`<@${member.id}>`, ...staffRoles.map(id => `<@&${id}>`)].join(' '),
            embeds: [embed],
            components: [openButtons()],
            allowedMentions: { users: [member.id], roles: staffRoles }
        });
        await record(guild, "ticket_open", actorOf(member), "discord", { detail: `#${number} ${subject}` });
        await sendLog(guild, `Ticket #${number} ouvert`, `${subject}\nPar ${member.user.tag} dans <#${channel.id}>`);
        return channel;
    } catch (err) {
        throw fromDiscord(err);
    } finally {
        opening.delete(key);
    }
}

export async function claimTicket(ticket: TicketDoc, member: GuildMember, source: Source) {
    await requireStaff(member);
    const actor = actorOf(member);
    const done = await Ticket.updateOne(
        { _id: ticket._id, status: "open", claimedById: { $ne: actor.id } },
        { $set: { claimedById: actor.id, claimedByName: actor.name } }
    );
    if (!done.modifiedCount) throw new UserError("Tu as déjà pris ce ticket, ou il est fermé.", 409);

    await say(member.guild, ticket, `**${member.displayName}** prend ce ticket en charge.`);
    await record(member.guild, "ticket_claim", actor, source, { detail: `#${ticket.number} ${ticket.subject}` });
}

export async function closeTicket(ticket: TicketDoc, member: GuildMember, reason: string, source: Source) {
    if (member.id !== ticket.authorId) await requireStaff(member);
    const actor = actorOf(member);
    const closeReason = reason?.trim() || null;

    const done = await Ticket.updateOne(
        { _id: ticket._id, status: "open" },
        { $set: { status: "closed", closedAt: new Date(), closedById: actor.id, closedByName: actor.name, closeReason } }
    );
    if (!done.modifiedCount) throw new UserError("Ce ticket est déjà fermé.", 409);

    const channel = channelOf(member.guild, ticket);
    if (channel) {
        await setAuthorCanWrite(channel, ticket, false);
        await channel.send({
            embeds: [new EmbedBuilder().setColor('#dc143c').setTitle("Ticket fermé").setDescription(`Par ${member.displayName}${closeReason ? `\n${closeReason}` : ''}`)],
            components: [closedButtons()]
        }).catch(() => { });
        await saveTranscript(ticket, channel);
    }
    await record(member.guild, "ticket_close", actor, source, { detail: `#${ticket.number} ${ticket.subject}${closeReason ? ` (${closeReason})` : ''}` });
    await sendLog(member.guild, `Ticket #${ticket.number} fermé`, `${ticket.subject}\nPar ${actor.name}${closeReason ? `\n${closeReason}` : ''}`);
}

export async function reopenTicket(ticket: TicketDoc, member: GuildMember, source: Source) {
    await requireStaff(member);
    const channel = channelOf(member.guild, ticket);
    if (!channel) throw new UserError("Le salon de ce ticket a été supprimé, il ne peut plus être rouvert.", 409);

    const done = await Ticket.updateOne(
        { _id: ticket._id, status: "closed" },
        { $set: { status: "open", closedAt: null, closedById: null, closedByName: null, closeReason: null } }
    );
    if (!done.modifiedCount) throw new UserError("Ce ticket est déjà ouvert.", 409);

    await setAuthorCanWrite(channel, ticket, true);
    await channel.send({
        content: `<@${ticket.authorId}>`,
        embeds: [new EmbedBuilder().setColor('#dc143c').setTitle("Ticket rouvert").setDescription(`Par ${member.displayName}`)],
        components: [openButtons()]
    }).catch(() => { });
    await record(member.guild, "ticket_reopen", actorOf(member), source, { detail: `#${ticket.number} ${ticket.subject}` });
}

// Supprime le salon Discord. Le ticket et sa conversation restent consultables sur le dashboard.
export async function deleteTicketChannel(ticket: TicketDoc, member: GuildMember, source: Source) {
    await requireStaff(member);
    const channel = channelOf(member.guild, ticket);
    if (!channel) throw new UserError("Le salon de ce ticket est déjà supprimé.", 409);

    try {
        if (!await saveTranscript(ticket, channel)) throw new UserError("La conversation n'a pas pu être enregistrée, le salon est donc conservé. Réessaie dans un instant.", 503);
        await markChannelDeleted(ticket.channelId, actorOf(member));
        await channel.delete(`Ticket supprimé par ${member.user.tag}`);
    } catch (err) {
        await Ticket.updateOne({ _id: ticket._id }, { $set: { channelDeleted: false } });
        throw fromDiscord(err);
    }
    await record(member.guild, "ticket_delete", actorOf(member), source, { detail: `#${ticket.number} ${ticket.subject}` });
}

export async function markChannelDeleted(channelId: string, by: { id: string, name: string } | null) {
    await Ticket.updateOne(
        { channelId, status: "open" },
        { $set: { status: "closed", closedAt: new Date(), closedById: by?.id ?? null, closedByName: by?.name ?? null, closeReason: "Salon supprimé" } }
    );
    await Ticket.updateOne({ channelId }, { $set: { channelDeleted: true } });
}

export async function setTicketMember(ticket: TicketDoc, member: GuildMember, targetId: string, allowed: boolean) {
    await requireStaff(member);
    const channel = channelOf(member.guild, ticket);
    if (!channel) throw new UserError("Le salon de ce ticket a été supprimé.", 409);
    if (targetId === ticket.authorId) throw new UserError("L'auteur du ticket y a toujours accès.");
    try {
        if (allowed) {
            await member.guild.members.fetch(targetId);
            await channel.permissionOverwrites.edit(targetId, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true, AttachFiles: true }, { type: OverwriteType.Member });
        } else await channel.permissionOverwrites.delete(targetId);
        // La mémoire du bot n'est à jour qu'une fois l'événement de Discord reçu : on relit tout de suite
        await channel.fetch();
    } catch (err) {
        throw fromDiscord(err);
    }
}

/* ---------- Conversation ---------- */

export async function reply(ticket: TicketDoc, member: GuildMember, content: string) {
    await requireStaff(member);
    if (ticket.status !== "open") throw new UserError("Ce ticket est fermé, rouvre-le pour répondre.", 409);
    const channel = channelOf(member.guild, ticket);
    if (!channel) throw new UserError("Le salon de ce ticket a été supprimé.", 409);
    try {
        await channel.send({ content: `**${member.displayName}** (équipe)\n${content}`, allowedMentions: { users: [ticket.authorId] } });
    } catch (err) {
        throw fromDiscord(err);
    }
}

// La conversation en direct si le salon existe, sinon la copie enregistrée.
export async function conversation(guild: Guild, ticket: TicketDoc): Promise<{ live: boolean, messages: DBTranscriptMessage[] }> {
    const channel = channelOf(guild, ticket);
    if (channel) {
        try {
            return { live: true, messages: await readMessages(channel, 100) };
        } catch (err) {
            console.log(`Lecture du ticket #${ticket.number} impossible, copie enregistrée utilisée`);
        }
    }
    const saved = await Ticket.findById(ticket._id).select('transcript').lean();
    return { live: false, messages: saved?.transcript ?? [] };
}

export function toTranscript(message: Message): DBTranscriptMessage {
    // Les messages du bot sont des encadrés : on garde leur texte
    const embeds = message.embeds.map(embed => [embed.title, embed.description].filter(Boolean).join('\n'));
    return {
        id: message.id,
        authorId: message.author.id,
        authorName: message.member?.displayName ?? message.author.displayName,
        avatar: message.author.displayAvatarURL({ size: 64 }),
        bot: message.author.bot,
        content: [message.cleanContent, ...embeds].filter(Boolean).join('\n'),
        attachments: message.attachments.map(file => ({ name: file.name, url: file.url })),
        at: message.createdAt
    };
}

async function readMessages(channel: TextChannel, max: number): Promise<DBTranscriptMessage[]> {
    const messages: Message[] = [];
    let before: string;
    while (messages.length < max) {
        const page = await channel.messages.fetch({ limit: Math.min(100, max - messages.length), before });
        messages.push(...page.values());
        if (page.size < 100) break;
        before = page.last().id;
    }
    return messages.sort((a, b) => a.createdTimestamp - b.createdTimestamp).map(toTranscript);
}

async function saveTranscript(ticket: TicketDoc, channel: TextChannel): Promise<boolean> {
    try {
        const transcript = await readMessages(channel, MAX_TRANSCRIPT);
        await Ticket.updateOne({ _id: ticket._id }, { $set: { transcript } });
        return true;
    } catch (err) {
        console.error(`La conversation du ticket #${ticket.number} n'a pas pu être enregistrée :`, err);
        return false;
    }
}

export function channelOf(guild: Guild, ticket: DBTicket): TextChannel | undefined {
    return ticket.channelDeleted ? undefined : guild.channels.cache.get(ticket.channelId) as TextChannel;
}

async function setAuthorCanWrite(channel: TextChannel, ticket: DBTicket, allowed: boolean) {
    await channel.permissionOverwrites.edit(ticket.authorId, { ViewChannel: true, SendMessages: allowed }, { type: OverwriteType.Member })
        .catch(() => console.log(`Permissions du ticket #${ticket.number} non modifiées : il manque « Gérer les permissions » au bot, ou l'auteur est parti`));
}

async function say(guild: Guild, ticket: DBTicket, content: string) {
    await channelOf(guild, ticket)?.send({ content, allowedMentions: { parse: [] } }).catch(() => { });
}
