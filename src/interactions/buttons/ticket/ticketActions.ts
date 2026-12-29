import { Button, ShewenyClient } from "sheweny";
import { ButtonInteraction, GuildMember, MessageFlags } from "discord.js";
import * as tickets from "../../../services/tickets";
import { errorMessage } from "../../../util/userError";

export class TicketActionsButton extends Button {
    constructor(client: ShewenyClient) {
        // "delete" : bouton des tickets créés avant le nouveau système
        super(client, ["ticket:claim", "ticket:close", "ticket:reopen", "ticket:delete", "delete"]);
    }

    async execute(button: ButtonInteraction) {
        if (button.customId === "ticket:close") return button.showModal(tickets.closeModal());

        await button.deferReply({ flags: MessageFlags.Ephemeral });
        const member = button.member as GuildMember;
        try {
            const ticket = await tickets.findByChannel(button.channelId);
            if (!ticket) {
                if (button.customId !== "delete" || !member.permissions.has("Administrator")) return await button.editReply("Tu n'as pas la permission de supprimer ce ticket.");
                await button.channel.delete();
                return;
            }

            switch (button.customId) {
                case "ticket:claim":
                    await tickets.claimTicket(ticket, member, "discord");
                    return await button.editReply("Tu as pris ce ticket en charge.");
                case "ticket:reopen":
                    await tickets.reopenTicket(ticket, member, "discord");
                    return await button.editReply("Le ticket est rouvert.");
                default:
                    // Le salon disparaît, et la réponse avec lui
                    await tickets.deleteTicketChannel(ticket, member, "discord");
            }
        } catch (err) {
            await button.editReply(errorMessage(err)).catch(() => { });
        }
    }
}
