import { Command } from "sheweny";
import type { ShewenyClient } from "sheweny";
import { UserContextMenuCommandInteraction, EmbedBuilder, time, TimestampStyles } from "discord.js";

export class UserInfoCommand extends Command {
    constructor(client: ShewenyClient) {
        super(client, {
            name: "userinfo",
            description: "La commande userinfo renvoie les informations de l'utilisateur",
            type: "CONTEXT_MENU_USER",
            category: "Infos",
            examples: 'CONTEXT MENU',
        });
    }
    async execute(interaction: UserContextMenuCommandInteraction) {
        const user = interaction.targetUser;
        const member = await interaction.guild.members.fetch(user.id).catch((): null => null);
        const lines = [`Son compte a été créé le ${time(user.createdAt, TimestampStyles.LongDate)}`];
        if (member?.joinedAt) lines.push(`Il a rejoint le serveur le ${time(member.joinedAt, TimestampStyles.LongDate)}`);
        lines.push(`Bot: ${user.bot ? 'oui' : 'non'}`);
        if (member) lines.push(`Rôles: ${member.roles.cache.map(role => role.name).join(', ')}`);

    return interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setAuthor({
            name: `${user.username} (${user.id})`, iconURL: user.avatarURL()
          })
          .setColor('#dc143c')
          .setDescription(lines.join('\n'))
      ]
    })
    }
}