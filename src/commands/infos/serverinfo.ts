import { Command } from "sheweny";
import type { ShewenyClient } from "sheweny";
import { ChatInputCommandInteraction, EmbedBuilder, time, TimestampStyles } from "discord.js";

export class ServerInfoCommand extends Command {
    constructor(client: ShewenyClient) {
        super(client, {
            name: "serverinfo",
            description: "La commande serverinfo renvoie les informations du serveur",
            type: "SLASH_COMMAND",
            category: "Infos",
            examples: '/serverinfo',
        });
    }
    async execute(interaction: ChatInputCommandInteraction) {
        const guild = interaction.guild;
        const owner = await guild.fetchOwner();

        return interaction.reply({
            embeds: [
                new EmbedBuilder()
                    .setAuthor({ name: `${guild.name} (${guild.id})`, iconURL: guild.iconURL() })
                    .setDescription(`Owner: ${owner.displayName} (${owner.id})
          Créé le: ${time(guild.createdAt, TimestampStyles.LongDate)}
          Utilisateurs: ${guild.memberCount}
          Salons: ${guild.channels.cache.size}`)
          .setColor('#dc143c')
            ]
        })
    }
}