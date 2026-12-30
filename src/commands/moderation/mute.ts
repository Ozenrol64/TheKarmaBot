import { Command } from "sheweny";
import type { ShewenyClient } from "sheweny";
import { sanction } from "../../services/moderation";
import { errorMessage } from "../../util/userError";
import { ChatInputCommandInteraction, GuildMember, EmbedBuilder, ApplicationCommandOptionType } from "discord.js";

export class MuteCommand extends Command {
    constructor(client: ShewenyClient) {
        super(client, {
            name: "mute",
            description: "La commande mute fait taire un membre du serveur",
            type: "SLASH_COMMAND",
            category: "Modération",
            options: [
                {
                    type: ApplicationCommandOptionType.User,
                    name: "member",
                    description: "Le membre a faire taire",
                    required: true,
                  },
                  {
                    type: ApplicationCommandOptionType.Number,
                    name: "time",
                    description: "Le temps que la personne sera mute (En minutes)",
                    required: true,
                  },
                  {
                    type: ApplicationCommandOptionType.String,
                    name: "reason",
                    description: "La raison",
                  },
            ],
            userPermissions: ["ModerateMembers"],
            clientPermissions: ["ModerateMembers"],
            examples: [
                '/mute @Ozenrol 10mn Raison',
                '/mute @Ozenrol 100ans'
            ],
        });
    }
    async execute(interaction: ChatInputCommandInteraction) {
        await interaction.deferReply();
        const member = interaction.options.getUser("member");
        const minutes = interaction.options.getNumber("time");

        try {
            const { reason } = await sanction({
                guild: interaction.guild,
                moderator: interaction.member as GuildMember,
                targetId: member.id,
                type: "mute",
                reason: interaction.options.getString("reason"),
                minutes,
                source: "discord"
            });

            const embed = new EmbedBuilder()
                .setAuthor({ name: `${member.tag} (${member.id})`, iconURL: member.displayAvatarURL() })
                .setTitle('Mute!')
                .setColor('#dc143c')
                .setDescription(`${member.tag} a été mute ${minutes}mn pour la raison: ${reason}`)
                .setFooter({ text: interaction.user.username, iconURL: interaction.user.avatarURL() })
                .setTimestamp()
            await interaction.editReply({ embeds: [embed] });
        } catch (err) {
            await interaction.editReply(errorMessage(err));
        }
    }
}
