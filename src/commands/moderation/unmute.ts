import { Command } from "sheweny";
import type { ShewenyClient } from "sheweny";
import { sanction } from "../../services/moderation";
import { errorMessage } from "../../util/userError";
import { ChatInputCommandInteraction, GuildMember, EmbedBuilder, ApplicationCommandOptionType } from "discord.js";

export class UnmuteCommand extends Command {
    constructor(client: ShewenyClient) {
        super(client, {
            name: "unmute",
            description: "La commande unmute rend la parole à un membre du serveur",
            type: "SLASH_COMMAND",
            category: "Modération",
            options: [
                {
                    type: ApplicationCommandOptionType.User,
                    name: "member",
                    description: "Le membre à qui rendre la parole",
                    required: true,
                },
                {
                    type: ApplicationCommandOptionType.String,
                    name: "reason",
                    description: "La raison",
                    maxLength: 400,
                },
            ],
            userPermissions: ["ModerateMembers"],
            clientPermissions: ["ModerateMembers"],
            examples: [
                '/unmute @Ozenrol Raison',
                '/unmute @Ozenrol'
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
                type: "unmute",
                reason: interaction.options.getString("reason"),
                source: "discord"
            });

            const embed = new EmbedBuilder()
                .setAuthor({ name: `${member.tag} (${member.id})`, iconURL: member.displayAvatarURL() })
                .setTitle('Mute levé!')
                .setColor('#dc143c')
                .setDescription(`${member.tag} peut de nouveau parler pour la raison: ${reason}`)
                .setFooter({ text: interaction.user.username, iconURL: interaction.user.avatarURL() })
                .setTimestamp()
            await interaction.editReply({ embeds: [embed] });
        } catch (err) {
            await interaction.editReply(errorMessage(err));
        }
    }
}
