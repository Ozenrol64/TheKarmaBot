import { Inhibitor } from "sheweny";
import * as guildSettings from '../../structures/providers/guildProvider';
import type { BaseStructure, ShewenyClient } from "sheweny";
import type { CommandInteraction } from "discord.js";

export class ChannelBlackListInhibitor extends Inhibitor {
    constructor(client: ShewenyClient) {
        super(client, "channelblacklist", {
            type: ["ALL"],
            priority: 2,
        });
    }

    async execute(structure: BaseStructure, interaction: CommandInteraction) {
        const guild = await guildSettings.getGuild(interaction.guild);
        const blacklist:string[] = guild.blacklist.channels;

        return !blacklist.includes(interaction.channelId!);
    }

    onFailure(structure: BaseStructure, interaction: CommandInteraction) {
        interaction.reply("Ce salon est blacklisté.");
    }
}