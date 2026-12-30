import { Command } from "sheweny";
import type { ShewenyClient } from "sheweny";
import { ChatInputCommandInteraction, EmbedBuilder, TextChannel, ApplicationCommandOptionType } from "discord.js";
import { errorMessage } from "../../util/userError";

export class ClearCommand extends Command {
    constructor(client: ShewenyClient) {
        super(client, {
            name: "clear",
            description: "La commande clear supprime des messages d'un salon",
            type: "SLASH_COMMAND",
            category: "Modération",
            channel: 'GUILD',
            options: [
                {
                    type: ApplicationCommandOptionType.Integer,
                    name: "number",
                    description: "Le nombre de messages à supprimer",
                    minValue: 1,
                    maxValue: 99,
                    required: true,
                },
            ],
            userPermissions: ["ManageMessages"],
            clientPermissions: ["ManageMessages"],
            examples: '/clear 10',
        });
    }
    async execute(interaction: ChatInputCommandInteraction) {
        const number = interaction.options.getInteger("number");
        const channel = interaction.channel as TextChannel;
        await interaction.deferReply();

        try {
            // "before" évite de supprimer la réponse du bot elle-même
            const messages = await channel.messages.fetch({ limit: number, before: interaction.id });
            const deletable = messages.filter(message => message.bulkDeletable);
            await channel.bulkDelete(deletable);

            const count = deletable.size;
            const lines = [count > 1 ? `${count} messages ont été supprimés!` : count ? "1 message a été supprimé!" : "Aucun message n'a été supprimé."];
            if (count < messages.size) lines.push("Discord ne permet pas de supprimer ainsi les messages de plus de 14 jours, ni certains messages système.");

            const embed = new EmbedBuilder()
                .setTitle('Résumé du clear')
                .setColor('#dc143c')
                .setDescription(lines.join('\n'))
                .setFooter({ text: interaction.user.username, iconURL: interaction.user.avatarURL() })
                .setTimestamp();
            await interaction.editReply({ embeds: [embed] });
        } catch (err) {
            await interaction.editReply(errorMessage(err));
        }
    }
}
