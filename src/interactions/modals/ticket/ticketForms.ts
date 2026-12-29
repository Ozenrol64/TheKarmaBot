import { Modal, ShewenyClient } from "sheweny";
import { GuildMember, MessageFlags, ModalSubmitInteraction } from "discord.js";
import * as tickets from "../../../services/tickets";
import { errorMessage, UserError } from "../../../util/userError";

export class TicketFormsModal extends Modal {
    constructor(client: ShewenyClient) {
        super(client, [/^ticket:form:/, "ticket:closeform"]);
    }

    async execute(modal: ModalSubmitInteraction) {
        await modal.deferReply({ flags: MessageFlags.Ephemeral });
        const member = modal.member as GuildMember;
        try {
            if (modal.customId === "ticket:closeform") {
                const ticket = await tickets.findByChannel(modal.channelId);
                if (!ticket) throw new UserError("Ce salon n'est pas un ticket.");
                await tickets.closeTicket(ticket, member, modal.fields.getTextInputValue("reason"), "discord");
                await modal.editReply("Le ticket est fermé.");
            } else {
                const channel = await tickets.openTicket(
                    member,
                    modal.customId.split(':')[2],
                    modal.fields.getTextInputValue("subject"),
                    modal.fields.getTextInputValue("details")
                );
                await modal.editReply(`Ton ticket est ouvert : <#${channel.id}>`);
            }
        } catch (err) {
            await modal.editReply(errorMessage(err)).catch(() => { });
        }
    }
}
