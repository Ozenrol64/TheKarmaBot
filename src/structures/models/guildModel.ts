import { Schema, model } from 'mongoose';
import { DBGuild } from '../class';

const guildSchema = new Schema<DBGuild>({
    id: String,
    logChannel: String,
    members: [
        {
            id: String,
            exp: Number,
            level: Number,
        }
    ],
    blacklist: {
        channels: [],
        users: []
    }
})

export const server = model('guilds', guildSchema);