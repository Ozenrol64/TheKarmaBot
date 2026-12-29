import { api, debounce, empty, h, live, number, pager, tabs, time } from '../lib.js';

export default async function tickets({ base, home, guild, onLeave }) {
    let page = 1, status = 'open';
    const input = h('input', { id: 'search', type: 'search', placeholder: 'Sujet, auteur ou numéro', oninput: debounce(() => { page = 1; list.refresh(); }) });

    const list = live(async () => {
        const data = await api(`${base}/tickets?${new URLSearchParams({ status, page, q: input.value.trim() })}`);
        const search = input.value.trim();
        return [
            tabs('État', [['open', `Ouverts (${number(data.counts.open)})`], ['closed', `Fermés (${number(data.counts.closed)})`]], status, next => { status = next; page = 1; list.refresh(); }),
            data.tickets.length
                ? h('ul', { class: 'cards' }, data.tickets.map(ticket => h('li', null, h('a', { href: `${home}/tickets/${ticket.number}` },
                    h('span', { class: 'num' }, `#${ticket.number}`),
                    h('span', { class: 'grow' }, h('strong', null, ticket.subject), h('span', null, `${ticket.author.name}, ${ticket.category}`)),
                    h('span', { class: 'end' },
                        status === 'open' ? (ticket.claimedBy ? h('span', null, `Suivi par ${ticket.claimedBy}`) : h('span', { class: 'tag' }, 'À prendre')) : h('span', null, ticket.closedBy ? `Fermé par ${ticket.closedBy}` : 'Fermé'),
                        time(status === 'open' ? ticket.openedAt : ticket.closedAt))))))
                : search ? empty('Aucun ticket ne correspond', 'Essaie un autre mot.')
                    : status === 'open' ? empty('Aucun ticket ouvert', 'Les demandes des membres arriveront ici.', guild.permissions.admin && h('a', { class: 'button', href: `${home}/reglages` }, 'Configurer le panneau de tickets'))
                        : empty('Aucun ticket fermé'),
            pager(page, data.total, data.pageSize, next => { page = next; list.refresh(); })
        ];
    });
    await list.refresh();

    // Les nouveaux tickets apparaissent tout seuls
    const timer = setInterval(() => document.hidden || list.contains(document.activeElement) || list.refresh(), 15000);
    onLeave(() => clearInterval(timer));

    return [h('div', { class: 'heading' }, h('h1', null, 'Tickets'), h('div', { class: 'field search' }, h('label', { for: 'search' }, 'Chercher un ticket'), input)), list];
}
