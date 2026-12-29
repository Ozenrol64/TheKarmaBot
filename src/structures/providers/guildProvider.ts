import type { Guild } from "discord.js";
import type { HydratedDocument } from "mongoose";
import { DBGuild, DBTicketSettings } from "../class";
import { server } from "../models/guildModel";
import { levelForXp, MAX_LEVEL, xpForLevel } from "../../util/levels";

// Chaque écriture ne touche que son champ : un message qui donne de l'XP
// ne peut pas écraser un réglage modifié au même moment.

const creating = new Map<string, Promise<HydratedDocument<DBGuild>>>();

export async function getGuild(guild: Guild): Promise<HydratedDocument<DBGuild>> {
    const data = await server.findOne({ id: guild.id });
    if (data) return data;

    // Serveur rejoint pendant que le bot était éteint : on crée sa fiche, une seule fois.
    if (!creating.has(guild.id)) {
        creating.set(guild.id, server.create({ id: guild.id, logChannel: 'null', members: [] })
            .finally(() => creating.delete(guild.id)) as Promise<HydratedDocument<DBGuild>>);
    }
    return creating.get(guild.id);
}

export async function addMembers(guild: Guild, ids: string[]) {
    const data = await getGuild(guild);
    const known = new Set(data.members.map(mem => mem.id));
    const missing = ids.filter(id => !known.has(id));
    if (!missing.length) return;

    await server.bulkWrite(missing.map(id => ({
        updateOne: {
            filter: { id: guild.id, 'members.id': { $ne: id } },
            update: { $push: { members: { id, exp: 0, level: 0 } } }
        }
    })));
}

// Ajoute de l'XP et renvoie le nouveau niveau s'il vient de changer.
export async function addExp(guild: Guild, userId: string, exp: number): Promise<number | null> {
    const update = () => server.findOneAndUpdate(
        { id: guild.id, 'members.id': userId },
        { $inc: { 'members.$.exp': exp } },
        { returnDocument: 'after', projection: { members: { $elemMatch: { id: userId } } } }
    );
    let data = await update();
    if (!data) {
        await addMembers(guild, [userId]);
        data = await update();
    }

    const member = data?.members[0];
    if (!member || member.level >= MAX_LEVEL || member.exp < xpForLevel(member.level + 1)) return null;

    const level = member.level + 1;
    const result = await server.updateOne(
        { id: guild.id, members: { $elemMatch: { id: userId, level: member.level } } },
        { $set: { 'members.$.level': level } }
    );
    return result.modifiedCount ? level : null;
}

export async function setExp(guild: Guild, userId: string, exp: number) {
    await addMembers(guild, [userId]);
    const level = levelForXp(exp);
    await server.updateOne({ id: guild.id, 'members.id': userId }, { $set: { 'members.$.exp': exp, 'members.$.level': level } });
    return { exp, level };
}

export async function setLogChannel(guild: Guild, channelId: string | null) {
    await getGuild(guild);
    return server.updateOne({ id: guild.id }, { $set: { logChannel: channelId ?? 'null' } });
}

export async function addToBlacklist(guild: Guild, list: keyof DBGuild["blacklist"], id: string): Promise<boolean> {
    await getGuild(guild);
    const result = await server.updateOne({ id: guild.id }, { $addToSet: { [`blacklist.${list}`]: id } });
    return result.modifiedCount > 0;
}

export async function removeFromBlacklist(guild: Guild, list: keyof DBGuild["blacklist"], id: string): Promise<boolean> {
    const result = await server.updateOne({ id: guild.id }, { $pull: { [`blacklist.${list}`]: id } });
    return result.modifiedCount > 0;
}

export async function updateTicketSettings(guild: Guild, settings: Partial<DBTicketSettings>) {
    await getGuild(guild);
    const fields = Object.fromEntries(Object.entries(settings).map(([key, value]) => [`tickets.${key}`, value]));
    return server.updateOne({ id: guild.id }, { $set: fields });
}

export async function nextTicketNumber(guild: Guild): Promise<number> {
    await getGuild(guild);
    const data = await server.findOneAndUpdate({ id: guild.id }, { $inc: { 'tickets.counter': 1 } }, { returnDocument: 'after' });
    return data.tickets.counter;
}
