import { Command } from "sheweny";
import type { ShewenyClient } from "sheweny";
import * as guildSettings from "../../structures/providers/guildProvider";
import { ChatInputCommandInteraction, Message, EmbedBuilder, TextChannel, ApplicationCommandOptionType } from "discord.js";

export class BanCommand extends Command {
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
        switch (interaction.options.getSubcommand(false)) {
            case "set":
                const server = await guildSettings.getGuild(interaction.guild);
                const channel = interaction.options.getChannel("channel");

                server.logChannel = channel.id;
                await guildSettings.updateGuild(interaction.guild, server);

                interaction.reply(`Le channel de log du serveur a été défini sur <#${channel.id}>`);
                break;
            case "show":
                const server2 = await guildSettings.getGuild(interaction.guild);
            return interaction.reply(`Le channel de log du serveur est <#${server2.logChannel}>`);
        }
    }
}