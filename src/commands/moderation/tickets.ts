import { Command } from "sheweny";
import type { ShewenyClient } from "sheweny";
import { ApplicationCommandOptionType, ChannelType, ChatInputCommandInteraction, MessageFlags } from "discord.js";
import * as guildSettings from "../../structures/providers/guildProvider";
import { publishPanel } from "../../services/tickets";
import { errorMessage } from "../../util/userError";

export class TicketsCommand extends Command {
    constructor(client: ShewenyClient) {
        super(client, {
            name: "tickets",
            description: "Publie le panneau pour ouvrir des tickets",
            type: "SLASH_COMMAND",
            category: "Tickets",
            examples: ['/tickets', '/tickets #aide'],
            userPermissions: ["Administrator"],
            clientPermissions: ["ManageChannels"],
            options: [
                {
                    type: ApplicationCommandOptionType.Channel,
                    name: "salon",
                    description: "Où publier le panneau (par défaut : le salon actuel du panneau, ou un nouveau)",
                    channelTypes: [ChannelType.GuildText],
                }
            ],
        });
    }

    async execute(interaction: ChatInputCommandInteraction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        const { guild } = interaction;
        try {
            const { tickets } = await guildSettings.getGuild(guild);
            const id = interaction.options.getChannel("salon")?.id
                ?? guild.channels.cache.get(tickets.panelChannelId)?.id
                ?? (await guild.channels.create({ name: 'Tickets' })).id;
            const channel = await publishPanel(guild, id);
            await interaction.editReply(`Le panneau est publié dans <#${channel.id}>`);
        } catch (err) {
            await interaction.editReply(errorMessage(err));
        }
    }
}
