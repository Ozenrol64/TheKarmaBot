import { Command } from "sheweny";
import type { ShewenyClient } from "sheweny";
import { sanction } from "../../services/moderation";
import { errorMessage } from "../../util/userError";
import { ChatInputCommandInteraction, GuildMember, EmbedBuilder, ApplicationCommandOptionType } from "discord.js";

export class KickCommand extends Command {
    constructor(client: ShewenyClient) {
        super(client, {
            name: "kick",
            description: "La commande ban exclu un membre du serveur",
            type: "SLASH_COMMAND",
            category: "Modération",
            options: [
                {
                    type: ApplicationCommandOptionType.User,
                    name: "member",
                    description: "Le membre qui doit être exclu",
                    required: true,
                },
                {
                    type: ApplicationCommandOptionType.String,
                    name: "reason",
                    description: "La raison",
                },
            ],
            userPermissions: ["KickMembers"],
            clientPermissions: ["KickMembers"],
            examples: [
                '/kick @Ozenrol Raison',
                '/kick @Ozenrol'
            ],
        });
    }
    async execute(interaction: ChatInputCommandInteraction) {
        await interaction.deferReply();
        const member = interaction.options.getUser("member");
        try {
            const { reason } = await sanction({
                guild: interaction.guild,
                moderator: interaction.member as GuildMember,
                targetId: member.id,
                type: "kick",
                reason: interaction.options.getString("reason"),
                source: "discord"
            });

            const embed = new EmbedBuilder()
                .setAuthor({ name: `${member.tag} (${member.id})`, iconURL: member.displayAvatarURL() })
                .setTitle('Expulsion!')
                .setColor('#dc143c')
                .setDescription(`${member.tag} a été expulsé pour la raison ${reason}`)
                .setFooter({ text: interaction.user.username, iconURL: interaction.user.avatarURL() })
                .setTimestamp()
            await interaction.editReply({ embeds: [embed] });
        } catch (err) {
            await interaction.editReply(errorMessage(err));
        }
    }
}
