import type { GuildMember } from "discord.js";
import type { HydratedDocument } from "mongoose";
import { DBRPGMember } from "../class";
import { RPGmember } from "../models/memberModel";


export async function getRPGMember(member: GuildMember): Promise<HydratedDocument<DBRPGMember>> {
    return RPGmember.findOne({ id: member.id });
}

export async function updateRPGMember(member: GuildMember, settings: HydratedDocument<DBRPGMember>) {
    const { _id, __v, ...data } = settings.toObject();
    return RPGmember.updateOne({ id: member.id }, { $set: data });
}
