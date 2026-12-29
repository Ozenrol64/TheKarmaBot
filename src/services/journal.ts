import { EmbedBuilder, Guild } from "discord.js";
import { DBJournalEntry, JournalType } from "../structures/class";
import { Journal } from "../structures/models/journalModel";
import * as guildSettings from "../structures/providers/guildProvider";

export type Source = DBJournalEntry["source"];
export type Actor = { id: string, name: string };

export async function record(guild: Guild, type: JournalType, actor: Actor, source: Source, extra: { target?: Actor, detail?: string } = {}) {
    await Journal.create({
        guildId: guild.id,
        type,
        actorId: actor.id,
        actorName: actor.name,
        targetId: extra.target?.id,
        targetName: extra.target?.name,
        detail: extra.detail,
        source
    });
}

// Envoie un résumé dans le salon de log, s'il est défini. Un échec ne bloque jamais l'action.
export async function sendLog(guild: Guild, title: string, description: string) {
    try {
        const { logChannel } = await guildSettings.getGuild(guild);
        const channel = guild.channels.cache.get(logChannel);
        if (!channel?.isTextBased()) return;
        await channel.send({
            embeds: [new EmbedBuilder().setColor('#dc143c').setTitle(title).setDescription(description).setTimestamp()],
            allowedMentions: { parse: [] }
        });
    } catch (e) {
        console.log(`Erreur lors de l'envoi dans le salon de log de ${guild.name}`);
    }
}
