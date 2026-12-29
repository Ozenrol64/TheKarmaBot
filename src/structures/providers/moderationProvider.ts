import type { HydratedDocument } from "mongoose";
import { DBModeration } from "../class";
import { Moderation } from "../models/moderationModel";


export async function getModeration(): Promise<HydratedDocument<DBModeration>> {
    return Moderation.findOne({ id: 1 });
}

export async function updateModeration(settings: HydratedDocument<DBModeration>) {
    const { _id, __v, ...data } = settings.toObject();
    return Moderation.updateOne({ id: 1 }, { $set: data });
}
