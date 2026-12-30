import { Event } from "sheweny";
import type { ShewenyClient } from "sheweny";
import * as guildSettings from '../../structures/providers/guildProvider';
import type { GuildTextBasedChannel, Message } from "discord.js";

// Un gain d'XP par minute et par membre : le spam ne fait pas monter de niveau
const COOLDOWN = 60 * 1000;
const lastGain = new Map<string, number>();

function canGain(key: string): boolean {
  const now = Date.now();
  if (lastGain.get(key) > now - COOLDOWN) return false;
  if (lastGain.size > 5000) lastGain.forEach((at, k) => at <= now - COOLDOWN && lastGain.delete(k));
  lastGain.set(key, now);
  return true;
}

export class MessageCreate extends Event {
  constructor(client: ShewenyClient) {
    super(client, "messageCreate", {
      description: "A message was send",
      once: false,
    });
  }

  async execute(message: Message) {
    if (!message.inGuild() || !message.member || message.author.bot) return;
    if (!canGain(`${message.guildId}:${message.author.id}`)) return;

    // Entre 1 et 12 XP
    const xp = Math.floor(Math.random() * 12) + 1;
    const level = await guildSettings.addExp(message.guild, message.author.id, xp);
    if (level === null) return;

    await (message.channel as GuildTextBasedChannel)
      .send(`${message.member} Tu as gagné un niveau! Tu es maintenant niveau: ${level}!`)
      .catch(() => console.log(`Annonce de niveau impossible dans ${message.channelId}`));
  }
}
