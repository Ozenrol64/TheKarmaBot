import { Inhibitor } from "sheweny";
import type { BaseStructure, ShewenyClient } from "sheweny";
import * as moderationSettings from "../../structures/providers/moderationProvider";
import type { CommandInteraction } from "discord.js";

export class UserGlobalBlackListInhibitor extends Inhibitor {
    constructor(client: ShewenyClient) {
        super(client, "userGlobalblacklist", {
            type: ["ALL"],
            priority: 3
        });
    }

    async execute(structure: BaseStructure, interaction: CommandInteraction) {
        const moderation = await moderationSettings.getModeration();
        const blacklist = moderation.blacklist.users;

        return !blacklist.includes(interaction.user.id!);
    }

    onFailure(structure: BaseStructure, interaction: CommandInteraction) {
        interaction.reply("Tu es sur la blacklist du bot.");
    }
}