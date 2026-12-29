import type { HydratedDocument } from "mongoose";
import { DBModeration } from "../class";
import { Moderation } from "../models/moderationModel";


export async function getModeration(): Promise<HydratedDocument<DBModeration>> {
    return Moderation.findOne({ id: 1 });
}

export async function addToGlobalBlacklist(list: keyof DBModeration["blacklist"], id: string): Promise<boolean> {
    const result = await Moderation.updateOne({ id: 1 }, { $addToSet: { [`blacklist.${list}`]: id } });
    return result.modifiedCount > 0;
}

export async function removeFromGlobalBlacklist(list: keyof DBModeration["blacklist"], id: string): Promise<boolean> {
    const result = await Moderation.updateOne({ id: 1 }, { $pull: { [`blacklist.${list}`]: id } });
    return result.modifiedCount > 0;
}
