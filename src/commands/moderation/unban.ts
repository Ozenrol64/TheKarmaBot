import { Command } from "sheweny";
import type { ShewenyClient } from "sheweny";
import { sanction } from "../../services/moderation";
import { errorMessage, UserError } from "../../util/userError";
import {
    ApplicationCommandOptionType, AutocompleteInteraction, ChatInputCommandInteraction, EmbedBuilder, Guild, GuildMember, PermissionFlagsBits
} from "discord.js";

type Ban = { id: string, tag: string, reason: string | null };

// Les suggestions sont demandées à chaque lettre tapée : la liste est gardée 10 secondes
const cache = new Map<string, { until: number, bans: Promise<Ban[]> }>();

function listBans(guild: Guild): Promise<Ban[]> {
    const known = cache.get(guild.id);
    if (known?.until > Date.now()) return known.bans;

    const bans = guild.bans.fetch({ limit: 1000, cache: false })
        .then(found => found.map(ban => ({ id: ban.user.id, tag: ban.user.tag, reason: ban.reason ?? null })));
    cache.set(guild.id, { until: Date.now() + 10 * 1000, bans });
    bans.catch(() => cache.delete(guild.id));
    return bans;
}

export class UnbanCommand extends Command {
    constructor(client: ShewenyClient) {
        super(client, {
            name: "unban",
            description: "La commande unban lève le bannissement d'une personne",
            type: "SLASH_COMMAND",
            category: "Modération",
            options: [
                {
                    type: ApplicationCommandOptionType.String,
                    name: "member",
                    description: "La personne bannie, à choisir dans la liste (ou son identifiant)",
                    autocomplete: true,
                    required: true,
                },
                {
                    type: ApplicationCommandOptionType.String,
                    name: "reason",
                    description: "La raison",
                    maxLength: 400,
                },
            ],
            userPermissions: ["BanMembers"],
            clientPermissions: ["BanMembers"],
            examples: [
                '/unban Ozenrol Raison',
                '/unban 708015637645099049'
            ],
        });
    }
    async execute(interaction: ChatInputCommandInteraction) {
        await interaction.deferReply();
        const { guild } = interaction;
        try {
            const typed = interaction.options.getString("member").trim();
            // Une suggestion donne un identifiant. Un pseudo tapé en entier est accepté aussi
            const id = /^\d{17,20}$/.test(typed) ? typed : (await listBans(guild)).find(ban => ban.tag.toLowerCase() === typed.toLowerCase())?.id;
            if (!id) throw new UserError("Cette personne n'est pas dans les bannis. Choisis-la dans la liste, ou donne son identifiant.", 404);

            const { target, reason } = await sanction({
                guild,
                moderator: interaction.member as GuildMember,
                targetId: id,
                type: "unban",
                reason: interaction.options.getString("reason"),
                source: "discord"
            });
            cache.delete(guild.id);

            const embed = new EmbedBuilder()
                .setAuthor({ name: `${target.tag} (${target.id})`, iconURL: target.displayAvatarURL() })
                .setTitle('Bannissement levé!')
                .setColor('#dc143c')
                .setDescription(`${target.tag} peut revenir sur le serveur pour la raison: ${reason}`)
                .setFooter({ text: interaction.user.username, iconURL: interaction.user.avatarURL() })
                .setTimestamp()
            await interaction.editReply({ embeds: [embed] });
        } catch (err) {
            await interaction.editReply(errorMessage(err));
        }
    }

    async onAutocomplete(interaction: AutocompleteInteraction) {
        // Les permissions de la commande ne couvrent pas les suggestions : sans ce contrôle, tout le monde verrait les bannis
        const allowed = interaction.inCachedGuild() && interaction.member.permissions.has(PermissionFlagsBits.BanMembers);
        const search = interaction.options.getFocused().trim().toLowerCase();
        const bans = allowed ? await listBans(interaction.guild).catch((): Ban[] => []) : [];

        await interaction.respond(bans
            .filter(ban => ban.tag.toLowerCase().includes(search) || ban.id.startsWith(search))
            .slice(0, 25)
            .map(ban => ({ name: (ban.reason ? `${ban.tag} (${ban.reason})` : ban.tag).slice(0, 100), value: ban.id })));
    }
}
