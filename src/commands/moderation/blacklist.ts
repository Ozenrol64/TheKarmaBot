import { Command } from "sheweny";
import type { ShewenyClient } from "sheweny";
import { ChatInputCommandInteraction, EmbedBuilder, ApplicationCommandOptionType, MessageFlags } from "discord.js";
import *  as moderationSettings from '../../structures/providers/moderationProvider';
import *  as guildSettings from '../../structures/providers/guildProvider';
import { record } from '../../services/journal';

export class BlacklistCommand extends Command {
    constructor(client: ShewenyClient) {
        super(client, {
            name: "blacklist",
            description: "La commande blacklist permet de retirer, d'ajouter ou de voir la liste noire du serveur.",
            type: "SLASH_COMMAND",
            category: "Modération",
            options: [
                {
                    type: ApplicationCommandOptionType.Subcommand,
                    name: "show",
                    description: "Affiche la liste noire du serveur ou globale.",
                    options: [
                        {
                            type: ApplicationCommandOptionType.String,
                            name: "cible",
                            description: "Choisir la liste noire à afficher.",
                            choices: [
                                {
                                    name: "guild",
                                    value: "guild"
                                },
                                {
                                    name: "global",
                                    value: "global"
                                }
                            ],
                            required: true,
                        }
                    ]
                },
                {
                    type: ApplicationCommandOptionType.SubcommandGroup,
                    name: "add",
                    description: "Ajoute un utilisateur ou un salon à la liste noire du serveur.",
                    options: [
                        {
                            type: ApplicationCommandOptionType.Subcommand,
                            name: "channel",
                            description: "Ajoute un salon à la liste noire du serveur.",
                            options: [
                                {
                                    type: ApplicationCommandOptionType.Channel,
                                    name: "channel",
                                    description: "Choisir le salon à ajouter à la liste noire.",
                                    required: true,
                                },
                            ]
                        },
                        {
                            type: ApplicationCommandOptionType.Subcommand,
                            name: "member",
                            description: "Ajoute un utilisateur à la liste noire du serveur.",
                            options: [
                                {
                                    type: ApplicationCommandOptionType.User,
                                    name: "member",
                                    description: "Le membre que l'on veut ajouter à la liste noire.",
                                    required: true,
                                },
                                {
                                    type: ApplicationCommandOptionType.String,
                                    name: "cible",
                                    description: "La cible de l'action.",
                                    choices: [
                                        {
                                            name: "guild",
                                            value: "guild"
                                        },
                                        {
                                            name: "global",
                                            value: "global"
                                        }
                                    ],
                                    required: true,
                                },
                            ],
                        },
                        {
                            type: ApplicationCommandOptionType.Subcommand,
                            name: "guild",
                            description: "Ajoute un serveur à la liste noire.",
                            options: [
                                {
                                    type: ApplicationCommandOptionType.String,
                                    name: "guild",
                                    description: "L'id du serveur que l'on veut ajouter à la liste noire.",
                                    required: true,
                                },
                            ],
                        },
                    ]
                },
                {
                    type: ApplicationCommandOptionType.SubcommandGroup,
                    name: "remove",
                    description: "Retire un utilisateur ou un salon de la liste noire du serveur.",
                    options: [
                        {
                            type: ApplicationCommandOptionType.Subcommand,
                            name: "channel",
                            description: "Retire un salon à la liste noire du serveur.",
                            options: [
                                {
                                    type: ApplicationCommandOptionType.Channel,
                                    name: "channel",
                                    description: "Choisir le salon à retirer à la liste noire.",
                                    required: true,
                                },
                            ]
                        },
                        {
                            type: ApplicationCommandOptionType.Subcommand,
                            name: "member",
                            description: "Retire un utilisateur de la liste noire du serveur.",
                            options: [
                                {
                                    type: ApplicationCommandOptionType.User,
                                    name: "member",
                                    description: "Le membre que l'on veut retirer de la liste noire.",
                                    required: true,
                                },
                                {
                                    type: ApplicationCommandOptionType.String,
                                    name: "cible",
                                    description: "La cible de l'action.",
                                    choices: [
                                        {
                                            name: "guild",
                                            value: "guild"
                                        },
                                        {
                                            name: "global",
                                            value: "global"
                                        }
                                    ],
                                    required: true,
                                },
                            ],
                        },
                        {
                            type: ApplicationCommandOptionType.Subcommand,
                            name: "guild",
                            description: "Retire un serveur de la liste noire.",
                            options: [
                                {
                                    type: ApplicationCommandOptionType.String,
                                    name: "guild",
                                    description: "L'id du serveur que l'on veut retirer de la liste noire.",
                                    required: true,
                                },
                            ],
                        },
                    ]
                },
            ],
            userPermissions: ["BanMembers"],
            examples: [
                '/blacklist @Ozenrol add guild',
                '/ban @Ozenrol remove global',
            ],
        });
    }
    async execute(interaction: ChatInputCommandInteraction) {
        const group = interaction.options.getSubcommandGroup(false);
        if (!group) return this.show(interaction);

        const add = group === "add";
        const kind = interaction.options.getSubcommand();
        const isGlobal = kind === "guild" || interaction.options.getString('cible') === "global";
        const where = isGlobal ? "la liste noire globale" : "la liste noire du serveur";

        if (isGlobal && !this.client.admins.includes(interaction.user.id)) {
            return interaction.reply({ content: "Vous n'avez pas la permission d'utiliser cette commande.", flags: MessageFlags.Ephemeral });
        }

        let id: string, name: string, changed: boolean;
        if (kind === "guild") {
            id = interaction.options.getString('guild');
            name = `Le serveur ${id}`;
            changed = await (add ? moderationSettings.addToGlobalBlacklist : moderationSettings.removeFromGlobalBlacklist)("guild", id);
        } else if (kind === "channel") {
            const channel = interaction.options.getChannel('channel');
            id = channel.id;
            name = `Le salon ${channel.name}`;
            changed = await (add ? guildSettings.addToBlacklist : guildSettings.removeFromBlacklist)(interaction.guild, "channels", id);
        } else {
            const member = interaction.options.getUser('member');
            id = member.id;
            name = `L'utilisateur ${member.tag}`;
            changed = isGlobal
                ? await (add ? moderationSettings.addToGlobalBlacklist : moderationSettings.removeFromGlobalBlacklist)("users", id)
                : await (add ? guildSettings.addToBlacklist : guildSettings.removeFromBlacklist)(interaction.guild, "users", id);
        }

        if (!changed) return interaction.reply(`${name} ${add ? "est déjà" : "n'est pas"} dans ${where}.`);
        if (!isGlobal) {
            await record(interaction.guild, add ? "blacklist_add" : "blacklist_remove", { id: interaction.user.id, name: interaction.user.tag }, "discord", {
                target: { id, name: kind === "channel" ? `#${interaction.options.getChannel('channel').name}` : interaction.options.getUser('member').tag }
            });
        }

        return interaction.reply({
            embeds: [new EmbedBuilder()
                .setTitle(add ? "Ajout à la liste noire" : "Suppression de la liste noire")
                .setDescription(`${name} a été ${add ? "ajouté à" : "retiré de"} ${where}.`)
                .setColor("#dc143c")]
        });
    }

    private async show(interaction: ChatInputCommandInteraction) {
        const isGlobal = interaction.options.getString("cible") === "global";
        let users: string[], others: string;

        if (isGlobal) {
            const { blacklist } = await moderationSettings.getModeration();
            users = blacklist.users;
            others = blacklist.guild.join(", ");
        } else {
            const { blacklist } = await guildSettings.getGuild(interaction.guild);
            users = blacklist.users;
            others = blacklist.channels.map(channel => `<#${channel}>`).join(", ");
        }
        if (!users.length && !others) return interaction.reply(`La liste noire ${isGlobal ? "globale" : "du serveur"} est vide.`);

        return interaction.reply({
            embeds: [new EmbedBuilder()
                .setColor('#dc143c')
                .setTitle(isGlobal ? "Liste noire globale" : `Liste noire du serveur ${interaction.guild.name}`)
                .addFields(
                    { name: 'Membres', value: users.map(member => `<@${member}>`).join(", ") || "Aucun membre", inline: true },
                    { name: isGlobal ? 'Serveurs' : 'Salons', value: others || (isGlobal ? "Aucun serveur" : "Aucun salon"), inline: true },
                )]
        });
    }
}
