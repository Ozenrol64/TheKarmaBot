import { Command } from "sheweny";
import * as guildSettings from '../../structures/providers/guildProvider';
import type { ShewenyClient } from "sheweny";
import { ChatInputCommandInteraction, EmbedBuilder, ApplicationCommandOptionType, MessageFlags } from "discord.js";

export class RankCommand extends Command {
    constructor(client: ShewenyClient) {
        super(client, {
            name: "rank",
            description: "Affiche ton niveau ou celui d'un utilisateur",
            type: "SLASH_COMMAND",
            category: "Misc",
            examples: '/rank',
            options: [
                {
                    name: "member",
                    description: "Donner un membre pour afficher son niveau",
                    type: ApplicationCommandOptionType.User,
                }
            ]
        });
    }
    async execute(interaction: ChatInputCommandInteraction) {
        const user = interaction.options.getUser('member') ?? interaction.user;
        if (user.bot) return interaction.reply({ content: "Les bots n'ont pas de niveau.", flags: MessageFlags.Ephemeral });

        const data = await guildSettings.getGuild(interaction.guild);
        // Pas encore enregistré : il n'a simplement pas encore d'XP
        const { level, exp } = data.members.find(mem => mem.id === user.id) ?? { level: 0, exp: 0 };

        const embed = new EmbedBuilder()
            .setTitle('Niveau')
            .setColor('#dc143c')
            .addFields({ name: `Niveau: ${level}`, value: `XP: ${exp}` })
            .setFooter({ text: user.username, iconURL: user.displayAvatarURL() })
            .setTimestamp();
        return interaction.reply({ embeds: [embed] });
    }
}
