import { Inhibitor } from "sheweny";
import * as guildSettings from "../../structures/providers/guildProvider";
import type { BaseStructure, ShewenyClient } from "sheweny";
import type { CommandInteraction } from "discord.js";

export class UserGuildBlackListInhibitor extends Inhibitor {
    constructor(client: ShewenyClient) {
        super(client, "userGuildblacklist", {
            type: ["ALL"],
            priority: 1
        });
    }

    async execute(structure: BaseStructure, interaction: CommandInteraction) {
        const guild = await guildSettings.getGuild(interaction.guild);
        const blacklist:string[] = guild.blacklist.users;

        return !blacklist.includes(interaction.user.id!);
    }

    onFailure(structure: BaseStructure, interaction: CommandInteraction) {
        interaction.reply("Tu es sur la blacklist du serveur.");
    }
}