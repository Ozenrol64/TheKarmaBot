import { Event } from "sheweny";
import type { ShewenyClient } from "sheweny";
import * as guildSettings from '../../structures/providers/guildProvider';
import type { GuildTextBasedChannel, Message } from "discord.js";

export class MessageCreate extends Event {
  constructor(client: ShewenyClient) {
    super(client, "messageCreate", {
      description: "A message was send",
      once: false,
    });
  }

  async execute(message: Message) {
    if (!message.inGuild() || !message.member || message.author.bot) return;

    // Entre 1 et 12 XP par message
    const xp = Math.floor(Math.random() * 12) + 1;
    const level = await guildSettings.addExp(message.guild, message.author.id, xp);
    if (level === null) return;

    await (message.channel as GuildTextBasedChannel)
      .send(`${message.member} Tu as gagné un niveau! Tu es maintenant niveau: ${level}!`)
      .catch(() => console.log(`Annonce de niveau impossible dans ${message.channelId}`));
  }
}
