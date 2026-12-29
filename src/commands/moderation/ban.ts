import { Command } from "sheweny";
import type { ShewenyClient } from "sheweny";
import { sanction } from "../../services/moderation";
import { errorMessage } from "../../util/userError";
import { ChatInputCommandInteraction, GuildMember, EmbedBuilder, ApplicationCommandOptionType } from "discord.js";

export class BanCommand extends Command {
    constructor(client: ShewenyClient) {
        super(client, {
            name: "ban",
            description: "La commande ban banni un membre du serveur",
            type: "SLASH_COMMAND",
            category: "Modération",
            options: [
                {
                    type: ApplicationCommandOptionType.User,
                    name: "member",
                    description: "Le membre qui doit être banni",
                    required: true,
                },
                {
                    type: ApplicationCommandOptionType.String,
                    name: "reason",
                    description: "La raison",
                },
            ],
            userPermissions: ["BanMembers"],
            clientPermissions: ["BanMembers"],
            examples: [
                '/ban @Ozenrol Raison',
                '/ban @Ozenrol'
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
                type: "ban",
                reason: interaction.options.getString("reason"),
                source: "discord"
            });

            const embed = new EmbedBuilder()
                .setAuthor({ name: `${member.tag} (${member.id})`, iconURL: member.displayAvatarURL() })
                .setTitle('Bannissement!')
                .setColor('#dc143c')
                .setDescription(`${member.tag} a été banni pour la raison: ${reason}`)
                .setFooter({ text: interaction.user.username, iconURL: interaction.user.avatarURL() })
                .setTimestamp()
            await interaction.editReply({ embeds: [embed] });
        } catch (err) {
            await interaction.editReply(errorMessage(err));
        }
    }
}
