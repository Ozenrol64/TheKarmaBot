import { api, debounce, empty, h, live, pager, plural } from '../lib.js';
import { rankingTable } from './overview.js';

export default async function levels({ base, home, query }) {
    let page = 1;
    let level = /^\d+$/.test(query.get('niveau') ?? '') ? query.get('niveau') : null;
    const input = h('input', { id: 'search', type: 'search', placeholder: 'Pseudo ou identifiant', oninput: debounce(() => { page = 1; list.refresh(); }) });

    const list = live(async () => {
        const params = new URLSearchParams({ page, q: input.value.trim(), ...(level !== null && { level }) });
        const data = await api(`${base}/members?${params}`);
        const turn = next => { page = next; list.refresh(); };
        return [
            h('p', { class: 'summary' }, plural(data.total, 'membre'), level !== null && [` au niveau ${level} `,
                h('button', { type: 'button', class: 'quiet', onclick: () => { level = null; page = 1; history.replaceState(null, '', `${home}/niveaux`); list.refresh(); } }, 'Voir tous les niveaux')]),
            data.members.length ? rankingTable(data.members, home) : empty('Personne ici', 'Essaie un autre pseudo.'),
            pager(page, data.total, data.pageSize, turn)
        ];
    });
    await list.refresh();

    return [
        h('div', { class: 'heading' }, h('h1', null, 'Niveaux'), h('div', { class: 'field search' }, h('label', { for: 'search' }, 'Chercher un membre'), input)),
        list
    ];
}
