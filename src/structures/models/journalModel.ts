import { Schema, model } from 'mongoose';
import { DBJournalEntry } from '../class';

const journalSchema = new Schema<DBJournalEntry>({
    guildId: String,
    type: String,
    actorId: String,
    actorName: String,
    targetId: { type: String, default: null },
    targetName: { type: String, default: null },
    detail: { type: String, default: null },
    source: String,
    at: { type: Date, default: Date.now }
})

journalSchema.index({ guildId: 1, at: -1 });

export const Journal = model('journal', journalSchema, 'journal');
