import { Button, ShewenyClient } from "sheweny";
import type { ButtonInteraction } from "discord.js";
import { ButtonBuilder, ActionRowBuilder, ButtonStyle, MessageFlags } from "discord.js";

export class ticketCreateButton extends Button {
  constructor(client: ShewenyClient) {
    super(client, ["create"]);
  }
  execute(button: ButtonInteraction) {
    const row = new ActionRowBuilder<ButtonBuilder>()
      .addComponents(
        new ButtonBuilder()
          .setCustomId("delete")
          .setLabel("Supprimer le ticket")
          .setStyle(ButtonStyle.Danger)
      );

    button.guild.channels.create({ name: `Ticket de ${button.user.username}` }).then(channel => {
      channel.send({ content: `Ticket de ${button.user.username}`, components: [row] });
    });

    button.reply({ content: "Tu as créé un nouveau ticket", flags: MessageFlags.Ephemeral });
  }
}