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
    },
    tickets: {
        counter: { type: Number, default: 0 },
        parentId: { type: String, default: null },
        panelChannelId: { type: String, default: null },
        panelMessageId: { type: String, default: null },
        panelTitle: { type: String, default: "Besoin d'aide ?" },
        panelText: { type: String, default: "Ouvre un ticket et l'équipe te répondra dans un salon privé." },
        welcomeText: { type: String, default: "Merci pour ton message. Un membre de l'équipe va te répondre ici." },
        staffRoles: { type: [String], default: [] },
        maxOpen: { type: Number, default: 1 },
        categories: {
            type: [new Schema({ id: String, label: String }, { _id: false, id: false })],
            default: () => [{ id: "general", label: "Créer un ticket" }]
        }
    }
})

export const server = model('guilds', guildSchema);
