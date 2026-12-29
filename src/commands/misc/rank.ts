import { Command } from "sheweny";
import * as guildSettings from '../../structures/providers/guildProvider';
import type { ShewenyClient } from "sheweny";
import { ChatInputCommandInteraction, EmbedBuilder, User, ApplicationCommandOptionType } from "discord.js";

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
        const data = await guildSettings.getGuild(interaction.guild);
        const member = interaction.options.getUser('member') ? interaction.options.getUser('member') : interaction.user;

        data.members.forEach(mem => {
            if (mem.id === member.id) {
                const embed = new EmbedBuilder()
                    .setTitle('Niveau')
                    .setColor('#dc143c')
                    .addFields({ name: `Niveau: ${mem.level}`, value: `XP: ${mem.exp}` })
                    .setFooter({ text: member.username, iconURL: member.displayAvatarURL() })
                    .setTimestamp();

                interaction.reply({ embeds: [embed] });
            }
        })
    }
}