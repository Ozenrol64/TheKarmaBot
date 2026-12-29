import { Command } from "sheweny";
import type { ShewenyClient } from "sheweny";
import { ApplicationCommandOptionType, ChatInputCommandInteraction, GuildMember, MessageFlags } from "discord.js";
import * as tickets from "../../services/tickets";
import { errorMessage, UserError } from "../../util/userError";

const memberOption = (description: string) => [{
    type: ApplicationCommandOptionType.User as const,
    name: "member",
    description,
    required: true,
}];

export class TicketCommand extends Command {
    constructor(client: ShewenyClient) {
        super(client, {
            name: "ticket",
            description: "Gère le ticket du salon actuel",
            type: "SLASH_COMMAND",
            category: "Tickets",
            examples: ['/ticket claim', '/ticket add @Ozenrol', '/ticket close Réglé'],
            clientPermissions: ["ManageChannels"],
            options: [
                { type: ApplicationCommandOptionType.Subcommand, name: "claim", description: "Prendre le ticket en charge" },
                {
                    type: ApplicationCommandOptionType.Subcommand, name: "close", description: "Fermer le ticket",
                    options: [{ type: ApplicationCommandOptionType.String, name: "reason", description: "La raison", maxLength: 200 }]
                },
                { type: ApplicationCommandOptionType.Subcommand, name: "reopen", description: "Rouvrir le ticket" },
                { type: ApplicationCommandOptionType.Subcommand, name: "add", description: "Donner accès au ticket", options: memberOption("Le membre à ajouter") },
                { type: ApplicationCommandOptionType.Subcommand, name: "remove", description: "Retirer l'accès au ticket", options: memberOption("Le membre à retirer") },
            ],
        });
    }

    async execute(interaction: ChatInputCommandInteraction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        const member = interaction.member as GuildMember;
        try {
            const ticket = await tickets.findByChannel(interaction.channelId);
            if (!ticket) throw new UserError("Ce salon n'est pas un ticket.");

            switch (interaction.options.getSubcommand()) {
                case "claim":
                    await tickets.claimTicket(ticket, member, "discord");
                    return await interaction.editReply("Tu as pris ce ticket en charge.");
                case "close":
                    await tickets.closeTicket(ticket, member, interaction.options.getString("reason"), "discord");
                    return await interaction.editReply("Le ticket est fermé.");
                case "reopen":
                    await tickets.reopenTicket(ticket, member, "discord");
                    return await interaction.editReply("Le ticket est rouvert.");
                default: {
                    const add = interaction.options.getSubcommand() === "add";
                    const target = interaction.options.getUser("member");
                    await tickets.setTicketMember(ticket, member, target.id, add);
                    return await interaction.editReply(`${target.tag} ${add ? "a maintenant" : "n'a plus"} accès au ticket.`);
                }
            }
        } catch (err) {
            await interaction.editReply(errorMessage(err));
        }
    }
}
