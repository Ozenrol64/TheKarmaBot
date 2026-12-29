import { tower } from './art.js';
import { api, button, empty, h, onNavigate, plural, setCsrf, toast } from './lib.js';
import admin from './pages/admin.js';
import blacklist from './pages/blacklist.js';
import journal from './pages/journal.js';
import levels from './pages/levels.js';
import member from './pages/member.js';
import moderation from './pages/moderation.js';
import overview from './pages/overview.js';
import settings from './pages/settings.js';
import ticket from './pages/ticket.js';
import tickets from './pages/tickets.js';

const app = document.getElementById('app');
let me;

// [adresse, nom, page, permissions qui donnent accès (une suffit)]
const sections = [
    ['', 'La tour', overview],
    ['niveaux', 'Niveaux', levels],
    ['moderation', 'Modération', moderation, ['ban', 'kick', 'moderate']],
    ['liste-noire', 'Liste noire', blacklist, ['ban']],
    ['tickets', 'Tickets', tickets, ['tickets']],
    ['journal', 'Journal', journal, ['manage', 'ban', 'kick', 'moderate']],
    ['reglages', 'Réglages', settings, ['admin']]
];
const details = { niveaux: member, tickets: ticket };
const allowed = (guild, needs) => !needs || needs.some(permission => guild.permissions[permission]);

/* ---------- Écrans hors serveur ---------- */

function login() {
    const failed = new URLSearchParams(location.search).has('erreur');
    return h('main', { class: 'login' },
        h('div', { class: 'pitch' },
            h('h1', null, 'Karma'),
            h('p', null, 'Les niveaux, la modération et les tickets de ton serveur, réunis au même endroit.'),
            failed && h('p', { class: 'warning', role: 'alert' }, 'La connexion n\'a pas abouti. Réessaie.'),
            h('a', { class: 'button main', href: '/auth/login' }, 'Se connecter avec Discord')),
        h('div', { class: 'scene', 'aria-hidden': 'true' }, tower([12, 9, 7, 5, 4, 2, 1, 1], { labels: false })));
}

function picker() {
    return h('main', { class: 'page' },
        h('h1', null, me.guilds.length ? 'Choisis ton donjon' : 'Aucun donjon à garder'),
        me.guilds.length
            ? h('ul', { class: 'doors' }, me.guilds.map(guild => h('li', null, h('a', { href: `/s/${guild.id}` },
                guild.icon ? h('img', { src: guild.icon, alt: '', width: 88, height: 88 }) : h('span', { class: 'crest' }, guild.name.slice(0, 1).toUpperCase()),
                h('strong', null, guild.name),
                h('span', null, plural(guild.memberCount, 'membre'))))))
            : empty('Karma n\'est sur aucun serveur que tu gères', 'Invite le bot, ou demande à un administrateur de te donner un rôle de modération.'),
        h('p', null, h('a', { class: 'button', href: me.invite, target: '_blank', rel: 'noreferrer' }, 'Inviter Karma sur un serveur')));
}

function shell(guild, current, content) {
    const logout = async () => {
        await api('/auth/logout', { method: 'POST' });
        location.href = '/';
    };
    const select = guild && me.guilds.length > 1 && h('select', { id: 'guild', 'aria-label': 'Changer de serveur', value: guild.id, onchange: event => show(`/s/${event.target.value}`, true) },
        me.guilds.map(g => h('option', { value: g.id }, g.name)));
    return [
        h('a', { class: 'skip', href: '#content' }, 'Aller au contenu'),
        h('header', { class: 'top' },
            h('a', { class: 'brand', href: '/' }, 'Karma'),
            guild && (select || h('strong', { class: 'guild' }, guild.name)),
            h('span', { class: 'user' },
                me.botAdmin && h('a', { href: '/admin' }, 'Développeur'),
                h('img', { class: 'avatar', src: me.user.avatar, alt: '', width: 32, height: 32 }),
                h('span', { class: 'name' }, me.user.name),
                button('Déconnexion', logout, { class: 'quiet' }))),
        guild && h('nav', { class: 'sections', 'aria-label': 'Sections' }, sections.filter(([, , , needs]) => allowed(guild, needs)).map(([slug, name]) =>
            h('a', { href: `/s/${guild.id}${slug && `/${slug}`}`, 'aria-current': slug === current ? 'page' : null }, name))),
        content].filter(Boolean);
}

/* ---------- Navigation ---------- */

let leave = [];
let visit = 0;

async function show(path = location.pathname + location.search, push = false) {
    if (push) history.pushState(null, '', path);
    const mine = ++visit;
    leave.forEach(fn => fn());
    leave = [];

    const url = new URL(path, location.origin);
    const [root, guildId, slug = '', detail] = url.pathname.split('/').filter(Boolean);
    const guild = root === 's' && me.guilds.find(g => g.id === guildId);
    const section = guild && sections.find(([s, , , needs]) => s === slug && allowed(guild, needs));

    let title, page;
    if (!root) return document.title = 'Karma', app.replaceChildren(...shell(null, null, picker()));
    if (root === 'admin' && me.botAdmin) [title, page] = ['Développeur', admin];
    else if (section) [title, page] = [section[1], detail ? details[slug] : section[2]];

    const main = h('main', { class: 'page', id: 'content', tabindex: '-1' }, h('p', { class: 'loading' }, 'Chargement…'));
    // Garde l'ancienne page visible pendant le chargement de la suivante, sauf changement de serveur
    const frame = shell(guild, slug, main);
    if (!app.querySelector('main.page')) app.replaceChildren(...frame);
    document.title = `${title ?? 'Page introuvable'}${guild ? `, ${guild.name}` : ''}`;

    let content;
    try {
        if (!page) throw new Error('Cette page n\'existe pas, ou tu n\'y as pas accès.');
        content = await page({
            guild, detail, query: url.searchParams, me,
            base: guild && `/api/guilds/${guild.id}`,
            home: guild && `/s/${guild.id}`,
            onLeave: fn => mine === visit ? leave.push(fn) : fn(),
            reload: () => show()
        });
    } catch (err) {
        if (err.status === 401) return location.reload();
        content = [h('h1', null, 'Porte close'), empty(err.message, null, h('a', { class: 'button', href: guild ? `/s/${guild.id}` : '/' }, 'Revenir'))];
    }
    if (mine !== visit) return;
    main.replaceChildren(...[content].flat(Infinity).filter(Boolean));
    app.replaceChildren(...frame);
    if (push) {
        scrollTo(0, 0);
        main.focus({ preventScroll: true });
    }
    app.querySelector('.sections [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}

document.addEventListener('click', event => {
    const link = event.target.closest('a');
    const href = link?.getAttribute('href');
    if (!href?.startsWith('/') || href.startsWith('/auth/') || link.target || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    show(href, true);
});
addEventListener('popstate', () => me && show());
onNavigate(path => show(path, true));

try {
    me = await api('/api/me');
    setCsrf(me.csrf);
    if (location.search.includes('erreur')) history.replaceState(null, '', '/');
    // Un seul serveur : inutile de demander lequel
    if (location.pathname === '/' && me.guilds.length === 1) history.replaceState(null, '', `/s/${me.guilds[0].id}`);
    await show();
} catch (err) {
    app.replaceChildren(login());
    if (err.status !== 401) toast(err.message, 'error');
}
