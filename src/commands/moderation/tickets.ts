import { Command } from "sheweny";
import type { ShewenyClient } from "sheweny";
import { ChatInputCommandInteraction, ButtonStyle, MessageFlags } from "discord.js";
import { ButtonBuilder, ActionRowBuilder } from "discord.js";

export class TicketsCommand extends Command {
    constructor(client: ShewenyClient) {
        super(client, {
            name: "tickets",
            description: "Cette commande créé un salon de ticket",
            type: "SLASH_COMMAND",
            category: "Modération",
            examples: '/tickets',
            userPermissions: ["Administrator"],
            clientPermissions: ["ManageChannels"],
        });
    }
    execute(interaction: ChatInputCommandInteraction) {
        const row = new ActionRowBuilder<ButtonBuilder>()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId("create")
                    .setLabel("Créer un ticket")
                    .setStyle(ButtonStyle.Success)
            );

        interaction.guild.channels.create({ name: 'Tickets' }).then(channel => {
            channel.send({ content: "Créer un ticket", components: [row] });
        })
            interaction.reply({ content: "Le salon de ticket a été créé avec succès", flags: MessageFlags.Ephemeral });
        }
}