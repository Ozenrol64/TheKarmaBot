import { api, button, empty, form, h, live, memberPicker, person, toast } from '../lib.js';

export default async function blacklist({ base, guild }) {
    const remove = (kind, item, name) => button('Retirer', async () => {
        await api(`${base}/blacklist/${kind}/${item.id}`, { method: 'DELETE' });
        toast(`${name} peut de nouveau utiliser le bot.`);
        await list.refresh();
    }, { 'aria-label': `Retirer ${name}` });

    const who = memberPicker(guild.id, 'member', 'Bloquer un membre');
    const add = async (kind, id, name) => {
        await api(`${base}/blacklist/${kind}`, { method: 'POST', body: { id } });
        toast(`${name} est sur la liste noire.`);
        await list.refresh();
    };

    const list = live(async () => {
        const data = await api(`${base}/blacklist`);
        const blocked = new Set(data.channels.map(channel => channel.id));
        const free = data.available.filter(channel => !blocked.has(channel.id));
        const channel = h('select', { id: 'channel' }, free.map(c => h('option', { value: c.id }, `#${c.name}`)));
        return h('div', { class: 'columns' },
            h('section', null, h('h2', null, 'Membres'),
                form({ class: 'inline' }, async () => {
                    const member = who.get();
                    await add('users', member.id, member.name);
                    who.set(null);
                }, who, h('button', { type: 'submit' }, 'Bloquer')),
                data.users.length ? h('ul', { class: 'list' }, data.users.map(user => h('li', null, person(user), h('span', { class: 'grow' }), remove('users', user, user.name)))) : empty('Aucun membre bloqué')),
            h('section', null, h('h2', null, 'Salons'),
                free.length > 0 && form({ class: 'inline' }, () => add('channels', channel.value, channel.selectedOptions[0].text),
                    h('div', { class: 'field' }, h('label', { for: 'channel' }, 'Bloquer un salon'), channel), h('button', { type: 'submit' }, 'Bloquer')),
                data.channels.length ? h('ul', { class: 'list' }, data.channels.map(c => {
                    const name = c.name ? `#${c.name}` : `Salon supprimé (${c.id})`;
                    return h('li', null, h('span', { class: 'grow' }, name), remove('channels', c, name));
                })) : empty('Aucun salon bloqué')));
    });
    await list.refresh();

    return [h('h1', null, 'Liste noire'), h('p', { class: 'lead' }, 'Les membres et salons bloqués ne peuvent plus utiliser les commandes ni les boutons du bot.'), list];
}
