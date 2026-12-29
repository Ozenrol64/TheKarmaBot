import { Schema, model } from 'mongoose';
import { DBModeration } from '../class';

const moderationSchema = new Schema<DBModeration>({
    id: { type: Number, default: 1 },
    blacklist: {
      guild: [],
      users: []
    }
})

export const Moderation = model('moderation', moderationSchema);