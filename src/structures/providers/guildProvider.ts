import type { Guild } from "discord.js";
import type { HydratedDocument } from "mongoose";
import { DBGuild } from "../class";
import { server } from "../models/guildModel";


export async function getGuild(guild: Guild): Promise<HydratedDocument<DBGuild>> {
    return server.findOne({ id: guild.id });
}

export async function updateGuild(guild: Guild, settings: HydratedDocument<DBGuild>) {
    const { _id, __v, ...data } = settings.toObject();
    return server.updateOne({ id: guild.id }, { $set: data });
}
