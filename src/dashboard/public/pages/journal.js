import { api, empty, h, live, pager, tabs, time } from '../lib.js';

// Phrase de chaque action, après le nom de son auteur
const sentences = {
    ban: 'a banni', unban: 'a levé le bannissement de', kick: 'a expulsé', mute: 'a rendu muet', unmute: 'a rendu la parole à',
    xp: 'a modifié l\'XP de', blacklist_add: 'a mis sur la liste noire', blacklist_remove: 'a retiré de la liste noire',
    log_channel: 'a changé le salon de log', ticket_open: 'a ouvert un ticket', ticket_claim: 'a pris en charge un ticket',
    ticket_close: 'a fermé un ticket', ticket_reopen: 'a rouvert un ticket', ticket_delete: 'a supprimé le salon d\'un ticket',
    ticket_settings: 'a modifié les réglages des tickets'
};

export const journalList = entries => h('ul', { class: 'journal' }, entries.map(entry => h('li', null,
    h('p', null, h('strong', null, entry.actorName), ` ${sentences[entry.type] ?? entry.type} `, entry.targetName && h('strong', null, entry.targetName)),
    entry.detail && h('p', { class: 'detail' }, entry.detail),
    h('p', { class: 'meta' }, time(entry.at), entry.source === 'dashboard' ? ', depuis le dashboard' : ', sur Discord'))));

export default async function journal({ base, guild }) {
    let page = 1, type = guild.permissions.manage ? 'tout' : 'sanctions';
    const filters = h('div');
    const drawFilters = () => filters.replaceChildren(tabs('Filtrer', [['tout', 'Tout'], ['sanctions', 'Sanctions'], ['tickets', 'Tickets'], ['reglages', 'Réglages et XP']], type,
        next => { type = next; page = 1; drawFilters(); list.refresh(); }));
    const list = live(async () => {
        const data = await api(`${base}/journal?type=${type}&page=${page}`);
        return data.entries.length
            ? [journalList(data.entries), pager(page, data.total, data.pageSize, next => { page = next; list.refresh(); })]
            : empty('Rien à afficher', 'Le journal se remplit à partir de l\'installation du dashboard.');
    });
    if (guild.permissions.manage) drawFilters();
    await list.refresh();
    return [h('h1', null, 'Journal'), filters, list];
}
