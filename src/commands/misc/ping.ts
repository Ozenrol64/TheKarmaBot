import { Command } from "sheweny";
import type { ShewenyClient } from "sheweny";
import { ChatInputCommandInteraction, EmbedBuilder, TextChannel, MessageFlags } from "discord.js";

export class PingCommand extends Command {
  constructor(client: ShewenyClient) {
    super(client, {
      name: "ping",
      description: "Ping the bot",
      type: "SLASH_COMMAND",
      category: "Misc",
      examples: '/ping',
    });
  }
  async execute(interaction: ChatInputCommandInteraction) {
    const sentMessage = await (interaction.channel as TextChannel).send('Pong!');
    const timeStamp = sentMessage.editedTimestamp ? sentMessage.editedTimestamp : sentMessage.createdTimestamp;
    const botLatency = `${'```'}\n ${Math.round(sentMessage.createdTimestamp - timeStamp)}ms ${'```'}`;
    const apiLatency = `${'```'}\n ${Math.round(interaction.client.ws.ping)}ms ${'```'}`;

    const embed = new EmbedBuilder()
      .setTitle('Pong! 🏓')
      .addFields(
        { name: 'Latence du bot', value: botLatency, inline: true },
        { name: 'Latence de l\'API', value: apiLatency, inline: true }
      )
      .setFooter({ text: interaction.user.username, iconURL: interaction.user.displayAvatarURL() })
      .setTimestamp();

    await sentMessage.edit({
      content: null,
      embeds: [embed]
    });

    interaction.reply({ content: "La commande a été exécutée avec succès", flags: MessageFlags.Ephemeral });
  }
}