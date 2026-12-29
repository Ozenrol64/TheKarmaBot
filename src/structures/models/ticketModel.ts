import { Schema, model } from 'mongoose';
import { DBTicket } from '../class';

const ticketSchema = new Schema<DBTicket>({
    guildId: String,
    number: Number,
    channelId: String,
    channelDeleted: { type: Boolean, default: false },
    authorId: String,
    authorName: String,
    category: String,
    subject: String,
    details: { type: String, default: "" },
    status: { type: String, default: "open" },
    claimedById: { type: String, default: null },
    claimedByName: { type: String, default: null },
    openedAt: { type: Date, default: Date.now },
    closedAt: { type: Date, default: null },
    closedById: { type: String, default: null },
    closedByName: { type: String, default: null },
    closeReason: { type: String, default: null },
    transcript: [new Schema({
        id: String,
        authorId: String,
        authorName: String,
        avatar: String,
        bot: Boolean,
        content: String,
        attachments: [new Schema({ name: String, url: String }, { _id: false })],
        at: Date
    }, { _id: false, id: false })]
})

ticketSchema.index({ guildId: 1, number: 1 }, { unique: true });
ticketSchema.index({ guildId: 1, status: 1, openedAt: -1 });
ticketSchema.index({ channelId: 1 });

export const Ticket = model('tickets', ticketSchema);
