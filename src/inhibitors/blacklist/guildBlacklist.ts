import { Inhibitor } from "sheweny";
import type { BaseStructure, ShewenyClient } from "sheweny";
import * as moderationSettings from "../../structures/providers/moderationProvider";
import type { CommandInteraction } from "discord.js";

export class GuildBlackListInhibitor extends Inhibitor {
    constructor(client: ShewenyClient) {
        super(client, "guildblacklist", {
            type: ["ALL"],
            priority: 4
        });
    }

    async execute(structure: BaseStructure, interaction: CommandInteraction) {
        const moderation = await moderationSettings.getModeration();
        const blacklist = moderation.blacklist.guild;

        return !blacklist.includes(interaction.guildId!);
    }

    onFailure(structure: BaseStructure, interaction: CommandInteraction) {
        interaction.reply("Ce serveur est blacklisté.");
    }
}