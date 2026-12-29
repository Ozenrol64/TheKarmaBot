import { Event } from "sheweny";
import * as moderationSettings from '../../structures/providers/moderationProvider';
import type { ShewenyClient } from "sheweny";
import type { Client } from "discord.js";
import { Moderation } from "../../structures/models/moderationModel";
import { Ticket } from "../../structures/models/ticketModel";
import { markChannelDeleted } from "../../services/tickets";

export class Ready extends Event {
  constructor(client: ShewenyClient) {
    super(client, "clientReady", {
      description: "Client is logged in",
      once: true,
    });
  }

  async execute(client: Client) {
    const moderationDB = await moderationSettings.getModeration();
    if (!moderationDB) {
      await Moderation.create({ id: 1 });
    }

    // Salons de tickets supprimés pendant que le bot était éteint
    for (const ticket of await Ticket.find({ channelDeleted: false }).select('guildId channelId')) {
      const guild = client.guilds.cache.get(ticket.guildId);
      if (guild?.available && !guild.channels.cache.has(ticket.channelId)) await markChannelDeleted(ticket.channelId, null);
    }

    console.log("The client is logged in");
  }
}