import { Event } from "sheweny";
import type { ShewenyClient } from "sheweny";
import type { DMChannel, NonThreadGuildBasedChannel, TextChannel } from "discord.js";
import * as tickets from "../../services/tickets";
import { Ticket } from "../../structures/models/ticketModel";

export class ChannelDelete extends Event {
    constructor(client: ShewenyClient) {
        super(client, "channelDelete", {
            description: "A channel was deleted",
            once: false,
        });
    }

    async execute(channel: DMChannel | NonThreadGuildBasedChannel) {
        const ticket = await Ticket.findOne({ channelId: channel.id, channelDeleted: false }).select('status');
        if (!ticket) return;

        // Salon supprimé à la main sur Discord : on garde les messages encore en mémoire
        const messages = [...(channel as TextChannel).messages.cache.values()].sort((a, b) => a.createdTimestamp - b.createdTimestamp);
        if (ticket.status === "open" && messages.length) {
            await Ticket.updateOne({ _id: ticket._id }, { $set: { transcript: messages.map(tickets.toTranscript) } });
        }
        await tickets.markChannelDeleted(channel.id, null);
    }
}
