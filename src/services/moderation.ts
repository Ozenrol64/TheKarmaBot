import { Guild, GuildMember, User } from "discord.js";
import { fromDiscord, UserError } from "../util/userError";
import { record, sendLog, Source } from "./journal";

export type SanctionType = "ban" | "unban" | "kick" | "mute" | "unmute";

type Sanction = {
    guild: Guild
    moderator: GuildMember
    targetId: string
    type: SanctionType
    reason?: string
    minutes?: number
    source: Source
}

export const MAX_MUTE_MINUTES = 28 * 24 * 60;

const titles: Record<SanctionType, string> = {
    ban: "Bannissement", unban: "Bannissement levé", kick: "Expulsion", mute: "Mute", unmute: "Mute levé"
};

export async function sanction({ guild, moderator, targetId, type, reason, minutes, source }: Sanction): Promise<{ target: User, reason: string }> {
    const text = reason?.trim() || "Raison non spécifiée";
    // La raison visible dans le journal d'audit de Discord, qui sinon n'affiche que le bot
    const auditReason = `${text} (par ${moderator.user.tag})`.slice(0, 512);

    try {
        const target = await guild.client.users.fetch(targetId);
        const member = await guild.members.fetch({ user: targetId, force: true }).catch((): null => null);

        if (type !== "unban") checkTarget(guild, moderator, targetId, member);

        switch (type) {
            case "ban":
                if (member && !member.bannable) throw new UserError("Le bot ne peut pas bannir ce membre : son rôle est trop haut.", 403);
                await guild.bans.create(targetId, { deleteMessageSeconds: 7 * 24 * 60 * 60, reason: auditReason });
                break;
            case "unban":
                await guild.bans.remove(targetId, auditReason);
                break;
            case "kick":
                if (!member) throw new UserError("Ce membre n'est plus sur le serveur.", 404);
                if (!member.kickable) throw new UserError("Le bot ne peut pas expulser ce membre : son rôle est trop haut.", 403);
                await member.kick(auditReason);
                break;
            case "mute":
            case "unmute":
                if (!member) throw new UserError("Ce membre n'est plus sur le serveur.", 404);
                if (!member.moderatable) throw new UserError("Le bot ne peut pas rendre muet ce membre.", 403);
                if (type === "mute" && !(minutes > 0 && minutes <= MAX_MUTE_MINUTES)) throw new UserError("La durée doit être comprise entre 1 minute et 28 jours.");
                if (type === "unmute" && !member.isCommunicationDisabled()) throw new UserError("Ce membre n'est pas muet.", 409);
                await member.timeout(type === "mute" ? minutes * 60 * 1000 : null, auditReason);
                break;
        }

        const detail = type === "mute" ? `${minutes} min, ${text}` : text;
        await record(guild, type, { id: moderator.id, name: moderator.user.tag }, source, { target: { id: target.id, name: target.tag }, detail });
        await sendLog(guild, titles[type], `${target.tag} (${target.id})\nPar ${moderator.user.tag}\n${detail}`);
        return { target, reason: text };
    } catch (err) {
        throw fromDiscord(err);
    }
}

function checkTarget(guild: Guild, moderator: GuildMember, targetId: string, member: GuildMember | null) {
    if (targetId === moderator.id) throw new UserError("Tu ne peux pas te sanctionner toi-même.");
    if (targetId === guild.client.user.id) throw new UserError("Le bot ne peut pas se sanctionner lui-même.");
    if (targetId === guild.ownerId) throw new UserError("Le propriétaire du serveur ne peut pas être sanctionné.", 403);
    if (member && moderator.id !== guild.ownerId && moderator.roles.highest.comparePositionTo(member.roles.highest) <= 0) {
        throw new UserError("Ce membre a un rôle égal ou supérieur au tien.", 403);
    }
}
