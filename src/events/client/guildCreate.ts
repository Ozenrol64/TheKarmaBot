import { Event } from "sheweny";
import type { ShewenyClient } from "sheweny";
import type { Guild } from "discord.js";
import * as guildSettings from '../../structures/providers/guildProvider';

export class GuildCreate extends Event {
  constructor(client: ShewenyClient) {
    super(client, "guildCreate", {
      description: "A new guild was created",
      once: false,
    });
  }

  async execute(guild: Guild) {
    try {
      const members = await guild.members.fetch();
      await guildSettings.addMembers(guild, members.filter(mem => !mem.user.bot).map(mem => mem.id));
      console.log(`Nouveau Serveur => ${guild.name} (${guild.id})`);
    } catch (e) {
      console.log("Erreur de création de guild");
    }
  }
}
