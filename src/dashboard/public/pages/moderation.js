import { api, button, confirm, debounce, empty, form, h, live, memberPicker, person, toast } from '../lib.js';
import { journalList } from './journal.js';

const types = {
    mute: { name: 'Rendre muet', permission: 'moderate', done: 'est maintenant muet' },
    unmute: { name: 'Rendre la parole', permission: 'moderate', done: 'peut de nouveau parler' },
    kick: { name: 'Expulser', permission: 'kick', done: 'a été expulsé', danger: true, text: 'Ce membre pourra revenir avec une invitation.' },
    ban: { name: 'Bannir', permission: 'ban', done: 'a été banni', danger: true, text: 'Ses messages des 7 derniers jours seront aussi supprimés.' }
};
const durations = [[5, '5 minutes'], [30, '30 minutes'], [60, '1 heure'], [360, '6 heures'], [1440, '1 jour'], [10080, '7 jours'], [40320, '28 jours']];

// target : membre déjà connu (fiche), sinon un champ de recherche est affiché
export function sanctionForm({ base, guild, target, onDone }) {
    const available = Object.entries(types).filter(([, type]) => guild.permissions[type.permission]);
    const who = target ? null : memberPicker(guild.id, 'target', 'Membre', { hint: 'Un identifiant permet de bannir quelqu\'un qui n\'est plus là.' });
    const reason = h('input', { id: 'reason', type: 'text', maxlength: 400, autocomplete: 'off' });
    const duration = h('select', { id: 'duration', value: 60 }, durations.map(([minutes, name]) => h('option', { value: minutes }, name)));
    const durationField = h('div', { class: 'field' }, h('label', { for: 'duration' }, 'Durée'), duration);
    const submit = h('button', { type: 'submit' });
    const select = h('select', { id: 'type', onchange: () => update() }, available.map(([id, type]) => h('option', { value: id }, type.name)));
    const update = () => {
        durationField.hidden = select.value !== 'mute';
        submit.textContent = types[select.value].name;
        submit.className = types[select.value].danger ? 'danger' : 'main';
    };
    update();

    return form({ class: 'panel' }, async () => {
        const member = target ?? who.get();
        const type = types[select.value];
        const length = select.value === 'mute' ? ` pendant ${durations.find(([minutes]) => minutes === Number(duration.value))[1]}` : '';
        if (await confirm({ title: `${type.name} ${member.name}${length} ?`, text: type.text, action: type.name, danger: type.danger }) === null) return;
        const { name } = await api(`${base}/sanctions`, {
            method: 'POST',
            body: { type: select.value, userId: member.id, reason: reason.value.trim(), ...(length && { minutes: Number(duration.value) }) }
        });
        toast(`${name} ${type.done}.`);
        reason.value = '';
        who?.set(null);
        onDone?.(select.value);
    },
        who,
        h('div', { class: 'row' }, h('div', { class: 'field' }, h('label', { for: 'type' }, 'Action'), select), durationField),
        h('div', { class: 'field' }, h('label', { for: 'reason' }, 'Raison (facultatif)'), reason),
        h('div', { class: 'actions' }, submit));
}

export default async function moderation({ base, guild }) {
    const history = live(async () => {
        const { entries } = await api(`${base}/journal?type=sanctions`);
        return entries.length ? journalList(entries) : empty('Aucune sanction enregistrée', 'Celles données ici ou avec les commandes du bot apparaîtront dans cette liste.');
    });

    let banned = [];
    const filter = h('input', { id: 'ban-search', type: 'search', placeholder: 'Pseudo ou identifiant', oninput: debounce(() => drawBans(), 100) });
    const banList = h('div');
    const drawBans = () => {
        const q = filter.value.trim().toLowerCase();
        const found = banned.filter(ban => ban.name.toLowerCase().includes(q) || ban.id === q);
        banList.replaceChildren(found.length
            ? h('ul', { class: 'list' }, found.slice(0, 50).map(ban => h('li', null, person(ban), h('span', { class: 'grow' }, ban.reason ?? 'Sans raison'),
                button('Lever', async () => {
                    if (await confirm({ title: `Lever le bannissement de ${ban.name} ?`, action: 'Lever le bannissement' }) === null) return;
                    await api(`${base}/sanctions`, { method: 'POST', body: { type: 'unban', userId: ban.id } });
                    toast(`${ban.name} peut revenir sur le serveur.`);
                    await Promise.all([bans.refresh(), history.refresh()]);
                }, { 'aria-label': `Lever le bannissement de ${ban.name}` }))))
            : empty(banned.length ? 'Aucun résultat' : 'Personne n\'est banni'));
    };
    const bans = live(async () => {
        banned = await api(`${base}/bans`);
        drawBans();
        return [banned.length > 5 && h('div', { class: 'field' }, h('label', { for: 'ban-search' }, 'Chercher un banni'), filter), banList];
    });

    await Promise.all([history.refresh(), guild.permissions.ban && bans.refresh()]);
    return [
        h('h1', null, 'Modération'),
        h('div', { class: 'columns' },
            h('section', null, h('h2', null, 'Sanctionner'), sanctionForm({ base, guild, onDone: () => { history.refresh(); if (guild.permissions.ban) bans.refresh(); } }),
                guild.permissions.ban && [h('h2', null, 'Bannis'), bans]),
            h('section', null, h('h2', null, 'Dernières sanctions'), history))
    ];
}
