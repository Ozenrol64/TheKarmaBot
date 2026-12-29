import { api, avatar, button, confirm, empty, form, fullDate, h, memberPicker, time, toast } from '../lib.js';

// Le gras de Discord, le reste du texte est affiché tel quel
const bold = text => text.split(/\*\*(.+?)\*\*/).map((part, i) => i % 2 ? h('strong', null, part) : part);

const message = m => h('li', { class: m.bot ? 'bot' : null },
    avatar(m.avatar, 40),
    h('div', null,
        h('p', { class: 'meta' }, h('strong', null, m.authorName), ' ', time(m.at)),
        m.content && h('p', { class: 'text' }, bold(m.content)),
        m.attachments.map(file => h('p', null, h('a', { href: file.url, target: '_blank', rel: 'noreferrer' }, `Pièce jointe : ${file.name}`)))));

export default async function ticket({ base, home, guild, detail, me, onLeave }) {
    const url = `${base}/tickets/${encodeURIComponent(detail)}`;
    let data = await api(url);
    let last = '';

    const act = (action, body = {}) => api(`${url}/${action}`, { method: 'POST', body });
    const after = async text => { toast(text); await refresh(); };

    const log = h('ol', { class: 'chat', tabindex: '0', 'aria-label': 'Conversation' });
    const side = h('div', { class: 'side' });
    const title = h('div');
    const text = h('textarea', { id: 'reply', rows: 3, maxlength: 1800, required: true, placeholder: 'Écris ta réponse' });
    text.addEventListener('keydown', event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) event.target.form.requestSubmit(); });
    const answer = form({ class: 'reply' }, async () => {
        await act('reply', { content: text.value });
        text.value = '';
        await refresh();
    }, h('div', { class: 'field' }, h('label', { for: 'reply' }, 'Répondre au nom de l\'équipe'), text), h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'main' }, 'Envoyer')));
    const guest = memberPicker(guild.id, 'guest', 'Ajouter un membre au ticket');

    function draw() {
        const open = data.status === 'open';
        title.replaceChildren(h('h1', null, data.subject), h('p', { class: 'lead' }, `Ticket #${data.number}, ${data.category}. ${open ? 'Ouvert' : data.channelDeleted ? 'Fermé, salon supprimé' : 'Fermé'}.`));

        // Ne touche au fil que s'il a changé, et suit le bas seulement si on y était déjà
        const signature = JSON.stringify(data.messages);
        if (signature !== last) {
            const bottom = !last || log.scrollHeight - log.scrollTop - log.clientHeight < 80;
            log.replaceChildren(...data.messages.map(message));
            if (!data.messages.length) log.append(h('li', null, empty('Aucun message enregistré', 'Le salon a été supprimé avant que la conversation soit sauvegardée.')));
            last = signature;
            if (bottom) requestAnimationFrame(() => log.scrollTop = log.scrollHeight);
        }
        answer.hidden = !open || !data.url;

        const line = (name, value) => value && h('div', null, h('dt', null, name), h('dd', null, value));
        side.replaceChildren(...[
            h('dl', null,
                line('Auteur', data.author.name),
                line('Ouvert le', fullDate(data.openedAt)),
                line('Pris en charge par', data.claimedBy ?? (open && 'Personne pour l\'instant')),
                line('Fermé le', data.closedAt && fullDate(data.closedAt)),
                line('Fermé par', data.closedBy),
                line('Raison', data.closeReason)),
            h('div', { class: 'stack' },
                open && data.claimedById !== me.user.id && button(data.claimedBy ? 'Reprendre le ticket' : 'Prendre en charge', async () => { await act('claim'); await after('Tu suis maintenant ce ticket.'); }, { class: 'main' }),
                data.url && h('a', { class: 'button', href: data.url, target: '_blank', rel: 'noreferrer' }, 'Ouvrir dans Discord'),
                open && button('Fermer le ticket', async () => {
                    const reason = await confirm({ title: 'Fermer ce ticket ?', text: 'Son auteur pourra le lire mais plus y écrire.', action: 'Fermer le ticket', danger: true, field: { label: 'Raison (facultatif)', max: 200 } });
                    if (reason === null) return;
                    await act('close', { reason });
                    await after('Le ticket est fermé.');
                }, { class: 'danger' }),
                !open && data.url && button('Rouvrir', async () => { await act('reopen'); await after('Le ticket est rouvert.'); }),
                !open && data.url && button('Supprimer le salon', async () => {
                    if (await confirm({ title: 'Supprimer le salon Discord ?', text: 'La conversation restera consultable ici, mais le ticket ne pourra plus être rouvert. Les pièces jointes seront perdues.', action: 'Supprimer le salon', danger: true }) === null) return;
                    await act('delete');
                    await after('Le salon est supprimé.');
                }, { class: 'danger' })),
            open && data.url && h('div', { class: 'guests' },
                form({}, async () => {
                    const member = guest.get();
                    await act('add', { userId: member.id });
                    guest.set(null);
                    await after(`${member.name} a accès au ticket.`);
                }, guest, h('div', { class: 'actions' }, h('button', { type: 'submit' }, 'Ajouter'))),
                data.guests.length > 0 && h('ul', { class: 'list' }, data.guests.map(user => h('li', null, avatar(user.avatar, 28), h('span', { class: 'grow' }, user.name),
                    button('Retirer', async () => { await act('remove', { userId: user.id }); await after(`${user.name} n'a plus accès au ticket.`); }, { 'aria-label': `Retirer ${user.name}` })))))
        ].filter(Boolean));
    }

    async function refresh() {
        data = await api(url);
        draw();
    }
    draw();

    const poll = setInterval(async () => {
        if (document.hidden || data.status !== 'open') return;
        const fresh = await api(url).catch(() => null);
        if (!fresh) return;
        const changed = JSON.stringify({ ...fresh, messages: 0 }) !== JSON.stringify({ ...data, messages: 0 });
        // Pendant qu'on remplit le panneau de droite, seul le fil se met à jour
        if (changed && side.contains(document.activeElement)) return;
        data = fresh;
        draw();
    }, 5000);
    onLeave(() => clearInterval(poll));

    return [
        h('p', null, h('a', { href: `${home}/tickets` }, 'Retour aux tickets')),
        title,
        h('div', { class: 'thread' },
            h('div', null, !me.canReadMessages && data.live && h('p', { class: 'warning' }, 'Le texte des messages est masqué : active « Message Content Intent » dans le portail développeur Discord, page Bot, puis relance le bot.'), log, answer),
            side)
    ];
}
