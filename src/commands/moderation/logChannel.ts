import { Command } from "sheweny";
import type { ShewenyClient } from "sheweny";
import * as guildSettings from "../../structures/providers/guildProvider";
import { record } from "../../services/journal";
import { ChannelType, ChatInputCommandInteraction, ApplicationCommandOptionType } from "discord.js";

export class LogChannelCommand extends Command {
    constructor(client: ShewenyClient) {
        super(client, {
            name: "logchannel",
            description: "La commande logChannel permet de définir ou de voir le channel de log du serveur",
            type: "SLASH_COMMAND",
            category: "Modération",
            options: [
                {
                    type: ApplicationCommandOptionType.Subcommand,
                    name: "set",
                    description: "Définir le channel de log du serveur",
                    options: [
                        {
                            type: ApplicationCommandOptionType.Channel,
                            name: "channel",
                            description: "Le channel de log du serveur",
                            channelTypes: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
                            required: true,
                        }
                    ]
                },
                {
                    type: ApplicationCommandOptionType.Subcommand,
                    name: "show",
                    description: "Voir le channel de log du serveur",
                },
            ],
            userPermissions: ["Administrator"],
            examples: [
                '/logChannel set #logs',
                '/logChannel show',
            ],
        });
    }
    async execute(interaction: ChatInputCommandInteraction) {
        if (interaction.options.getSubcommand() === "set") {
            const channel = interaction.options.getChannel("channel");
            await guildSettings.setLogChannel(interaction.guild, channel.id);
            await record(interaction.guild, "log_channel", { id: interaction.user.id, name: interaction.user.tag }, "discord", { detail: `#${channel.name}` });
            return interaction.reply(`Le channel de log du serveur a été défini sur <#${channel.id}>`);
        }

        const { logChannel } = await guildSettings.getGuild(interaction.guild);
        return interaction.reply(logChannel === 'null' ? "Aucun channel de log n'est défini" : `Le channel de log du serveur est <#${logChannel}>`);
    }
}
