import { api, avatar, confirm, empty, form, fullDate, h, number, plural, toast, xpBar } from '../lib.js';
import { journalList } from './journal.js';
import { sanctionForm } from './moderation.js';

export default async function member({ base, home, guild, detail, me, reload }) {
    const data = await api(`${base}/members/${encodeURIComponent(detail)}`);
    const can = guild.permissions;
    const input = h('input', { id: 'exp', type: 'number', min: 0, max: 1e12, step: 1, required: true, value: data.exp });
    const line = (name, value) => h('div', null, h('dt', null, name), h('dd', null, value));

    const saveExp = async () => {
        const exp = input.valueAsNumber;
        if (exp === data.exp) return toast('L\'XP n\'a pas changé.');
        if (await confirm({ title: `Passer ${data.name} à ${number(exp)} XP ?`, text: `Actuellement ${number(data.exp)} XP. Le niveau sera recalculé.`, action: 'Modifier l\'XP' }) === null) return;
        const result = await api(`${base}/members/${data.id}`, { method: 'PATCH', body: { exp } });
        toast(`${data.name} est maintenant au niveau ${result.level}.`);
        reload();
    };

    return [
        h('p', null, h('a', { href: `${home}/niveaux` }, 'Retour au classement')),
        h('div', { class: 'sheet' },
            avatar(data.avatar, 96),
            h('div', null, h('h1', null, data.name), h('p', null, data.tag)),
            h('div', { class: 'big' }, h('span', null, 'Niveau'), h('strong', null, data.level)),
            h('div', { class: 'climb' }, xpBar(data.percent), h('span', null, `${number(data.exp)} XP, prochain palier à ${number(data.next)} XP`))),
        h('div', { class: 'columns' },
            h('section', null,
                h('h2', null, 'Fiche'),
                h('dl', null,
                    line('Classement', `${data.rank}${data.rank === 1 ? 'er' : 'e'}`),
                    line('Arrivée sur le serveur', data.joinedAt ? fullDate(data.joinedAt) : 'Inconnue'),
                    line('Compte créé', fullDate(data.createdAt)),
                    line('Tickets', plural(data.ticketCount, 'ouvert au total', 'ouverts au total')),
                    data.mutedUntil && line('Muet jusqu\'au', fullDate(data.mutedUntil)),
                    line('Rôles', data.roles.join(', ') || 'Aucun'),
                    line('Identifiant', data.id)),
                can.manage && form({ class: 'inline' }, saveExp,
                    h('div', { class: 'field' }, h('label', { for: 'exp' }, 'Modifier l\'XP'), input),
                    h('button', { type: 'submit' }, 'Enregistrer'))),
            h('section', null,
                h('h2', null, 'Sanctions'),
                (can.ban || can.kick || can.moderate) && data.id !== me.user.id && sanctionForm({ base, guild, target: data, onDone: type => type === 'ban' || type === 'kick' ? history.back() : reload() }),
                data.journal.length ? journalList(data.journal) : empty('Aucune sanction', 'Rien n\'a été enregistré contre ce membre.')))
    ];
}
