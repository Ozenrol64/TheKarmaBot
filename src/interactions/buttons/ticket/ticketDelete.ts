import { Button, ShewenyClient } from "sheweny";
import type { ButtonInteraction, GuildMember } from "discord.js";
import { MessageFlags } from "discord.js";

export class ticketDeleteButton extends Button {
    constructor(client: ShewenyClient) {
        super(client, ["delete"]);
    }
    
    execute(button: ButtonInteraction) {
        if ((button.member as GuildMember).permissions.has("Administrator")) {
            button.channel.delete();
        } else {
            button.reply({ content: "Tu n'as pas la permission de supprimer ce ticket", flags: MessageFlags.Ephemeral });
        }
    }
}