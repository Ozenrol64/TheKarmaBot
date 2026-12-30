import { Command } from "sheweny";
import type { ShewenyClient } from "sheweny";
import { ChatInputCommandInteraction, EmbedBuilder, ApplicationCommandOptionType, MessageFlags, TextChannel } from "discord.js";
import BlaguesAPI from 'blagues-api';

type Category = Parameters<BlaguesAPI['randomCategorized']>[0];
import { BLAGUES_TOKEN } from '../../util/config';

export class JokeCommand extends Command {
    constructor(client: ShewenyClient) {
        super(client, {
            name: "joke",
            description: "La commande joke envoie une blague",
            type: "SLASH_COMMAND",
            category: "Misc",
            options: [
                {
                    name: "type",
                    description: "Choisir le type de blague",
                    type: ApplicationCommandOptionType.String,
                    choices: [
                        {
                            name: 'Aléatoire',
                            value: 'random'
                        },
                        {
                            name: 'Tout public',
                            value: 'global'
                        },
                        {
                            name: 'Humour Noir',
                            value: 'dark'
                        },
                        {
                            name: 'Blague de dev',
                            value: 'dev'
                        },
                        {
                            name: 'Blague 18+',
                            value: '18+'
                        },
                        {
                            name: 'Blague beauf',
                            value: 'beauf'
                        },
                        {
                            name: 'Blondes',
                            value: 'blondes'
                        },
                    ],
                    required: true
                }
            ],
            examples: [
                '/joke'
            ],
        });
    }
    async execute(interaction: ChatInputCommandInteraction) {
        const type = interaction.options.getString('type');
        const { channel } = interaction;
        const adult = (channel.isThread() ? channel.parent : channel as TextChannel)?.nsfw === true;
        if (type === '18+' && !adult) {
            return interaction.reply({ content: "Les blagues 18+ sont réservées aux salons avec limite d'âge.", flags: MessageFlags.Ephemeral });
        }

        await interaction.deferReply();
        try {
            const jokeAPI = new BlaguesAPI(BLAGUES_TOKEN);
            const { LIMIT } = jokeAPI.categories;
            const blague = type === 'random'
                ? await jokeAPI.random(adult ? undefined : { disallow: [LIMIT] })
                : await jokeAPI.randomCategorized(type === '18+' ? LIMIT : type as Category);
            // En cas de refus (jeton invalide par exemple), l'API répond sans blague
            if (!blague.joke) throw new Error(`Blagues-API : ${JSON.stringify(blague)}`);

            const embed = new EmbedBuilder()
                .setColor('#dc143c')
                .setTitle('Joke!')
                .setDescription(`${blague.joke} \n ||${blague.answer}||`)
                .setFooter({ text: blague.type, iconURL: interaction.user.avatarURL() });
            await interaction.editReply({ embeds: [embed] });
        } catch (err) {
            console.error(err);
            await interaction.editReply("Impossible de récupérer une blague pour le moment, réessaie plus tard.");
        }
    }
}
