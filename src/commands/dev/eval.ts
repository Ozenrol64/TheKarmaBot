import { inspect } from "node:util";
import { Command } from "sheweny";
import type { ShewenyClient } from "sheweny";
import { ApplicationCommandOptionType, ChatInputCommandInteraction, codeBlock, MessageFlags } from "discord.js";

export class EvalCommand extends Command {
  constructor(client: ShewenyClient) {
    super(client, {
      name: "eval",
      description: "Cette commande est réservée au développeur",
      type: "SLASH_COMMAND",
      category: "Dev",
      examples: '/eval code',
      adminsOnly: true,
      options: [
        {
          type: ApplicationCommandOptionType.String,
          name: "code",
          description: "Le code à exécuter",
          required: true,
        },
      ],
      
    });
  }
  async execute(interaction: ChatInputCommandInteraction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    let result: string;
    try {
      const evaled = await eval(interaction.options.getString("code"));
      result = typeof evaled === "string" ? evaled : inspect(evaled);
    } catch (err) {
      result = `ERROR ${err}`;
    }
    // Discord refuse les messages de plus de 2000 caractères
    if (result.length > 1900) result = `${result.slice(0, 1900)}\n… (coupé)`;
    await interaction.editReply(codeBlock("js", result));
  }
}
