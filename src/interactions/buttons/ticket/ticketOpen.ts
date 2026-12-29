import { Button, ShewenyClient } from "sheweny";
import type { ButtonInteraction } from "discord.js";
import * as tickets from "../../../services/tickets";

export class TicketOpenButton extends Button {
    constructor(client: ShewenyClient) {
        // "create" : bouton des panneaux publiés avant le nouveau système
        super(client, [/^ticket:open:/, "create"]);
    }

    async execute(button: ButtonInteraction) {
        await button.showModal(tickets.openModal(button.customId.split(':')[2] ?? "general"));
    }
}
