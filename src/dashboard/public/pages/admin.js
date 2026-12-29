import { api, avatar, button, confirm, empty, form, h, live, number, person, plural, toast } from '../lib.js';

export default async function admin() {
    const block = (kind, label, id) => {
        const input = h('input', { id, type: 'text', inputmode: 'numeric', pattern: '\\d{17,20}', title: 'Un identifiant Discord, 17 à 20 chiffres', required: true, autocomplete: 'off' });
        return form({ class: 'inline' }, async () => {
            if (await confirm({ title: 'Bloquer partout ?', text: 'Le bot et le dashboard lui seront fermés sur tous les serveurs.', action: 'Bloquer', danger: true }) === null) return;
            await api(`/api/admin/blacklist/${kind}`, { method: 'POST', body: { id: input.value.trim() } });
            toast('Ajouté à la liste noire globale.');
            await list.refresh();
        }, h('div', { class: 'field' }, h('label', { for: id }, label), input), h('button', { type: 'submit' }, 'Bloquer'));
    };
    const unblock = (kind, id, name) => button('Retirer', async () => {
        await api(`/api/admin/blacklist/${kind}/${id}`, { method: 'DELETE' });
        toast(`${name} n'est plus bloqué.`);
        await list.refresh();
    }, { 'aria-label': `Retirer ${name}` });

    const list = live(async () => {
        const data = await api('/api/admin');
        const hours = Math.floor(data.uptime / 3600000), minutes = Math.floor(data.uptime / 60000) % 60;
        return [
            h('p', { class: 'lead' }, `En ligne depuis ${hours ? `${number(hours)} h ` : ''}${minutes} min${data.ping > 0 ? `, ${data.ping} ms de latence` : ''}, sur ${plural(data.guilds.length, 'serveur')}.`),
            h('div', { class: 'columns' },
                h('section', null, h('h2', null, 'Membres bloqués partout'), block('users', 'Identifiant du membre', 'block-user'),
                    data.users.length ? h('ul', { class: 'list' }, data.users.map(user => h('li', null, person(user), h('span', { class: 'grow' }), unblock('users', user.id, user.name)))) : empty('Personne')),
                h('section', null, h('h2', null, 'Serveurs bloqués'), block('guild', 'Identifiant du serveur', 'block-guild'),
                    data.blockedGuilds.length ? h('ul', { class: 'list' }, data.blockedGuilds.map(guild => h('li', null, h('span', { class: 'grow' }, guild.name ?? guild.id), unblock('guild', guild.id, guild.name ?? guild.id)))) : empty('Aucun'))),
            h('section', null, h('h2', null, 'Serveurs'), h('ul', { class: 'list' }, data.guilds.map(guild => h('li', null, avatar(guild.icon), h('span', { class: 'grow' }, guild.name), h('span', null, plural(guild.memberCount, 'membre')), h('code', null, guild.id)))))
        ];
    });
    await list.refresh();
    return [h('h1', null, 'Espace développeur'), list];
}
