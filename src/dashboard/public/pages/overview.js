import { icon, responsive, tower } from '../art.js';
import { api, empty, h, number, person, plural, ago, xpBar } from '../lib.js';
import { journalList } from './journal.js';

function headline(levels, total) {
    const ground = levels[0] ?? 0;
    if (!total) return 'La tour est vide';
    if (!ground) return 'Plus personne au pied de la tour';
    if (ground === total) return 'La tour attend ses premiers grimpeurs';
    return ground > 1 ? `${number(ground)} membres campent encore au pied de la tour` : 'Un seul membre campe encore au pied de la tour';
}

export function rankingTable(members, home) {
    return h('table', { class: 'ranking' },
        h('thead', null, h('tr', null, ['Membre', 'Niveau', 'XP', 'Vers le niveau suivant'].map(name => h('th', { scope: 'col' }, name)))),
        h('tbody', null, members.map(member => h('tr', null,
            h('th', { scope: 'row' }, h('span', { class: 'rank' }, member.rank), person(member, `${home}/niveaux/${member.id}`)),
            h('td', { class: 'level' }, h('span', { class: 'only-small' }, 'Niv. '), member.level),
            h('td', null, number(member.exp), h('span', { class: 'only-small' }, ' XP')),
            h('td', null, h('div', { class: 'progress' }, xpBar(member.percent), h('span', null, `${member.percent} %`)))))));
}

export default async function overview({ base, home, guild }) {
    const data = await api(`${base}/overview`);
    const can = guild.permissions;
    const fact = (name, href, title, text) => h(href ? 'a' : 'div', { class: 'fact', href }, icon(name), h('span', null, h('strong', null, title), text));

    const scene = responsive(h('div', { class: 'scene' }), width => {
        const el = tower(data.levels, { width, href: level => `${home}/niveaux?niveau=${level}` });
        return [el, el.each > 1 && h('p', { class: 'legend' }, `Un personnage représente jusqu'à ${number(el.each)} membres`)].filter(Boolean);
    });

    return [
        h('div', { class: 'keep' },
            scene,
            h('div', { class: 'side' },
                h('h1', null, headline(data.levels, data.memberCount)),
                h('div', { class: 'facts' },
                    fact('ticket', can.tickets && `${home}/tickets`,
                        data.tickets.open ? plural(data.tickets.open, 'ticket ouvert', 'tickets ouverts') : 'Aucun ticket ouvert',
                        data.tickets.open ? `${data.tickets.unclaimed ? `${number(data.tickets.unclaimed)} à prendre en charge` : 'Tous pris en charge'}, le plus ancien ouvert ${ago(data.tickets.oldest)}` : 'Tout est calme'),
                    fact('shield', can.ban && `${home}/liste-noire`,
                        `${plural(data.blacklist.users, 'membre')}, ${plural(data.blacklist.channels, 'salon')}`, 'Sur la liste noire'),
                    fact('scroll', can.admin && `${home}/reglages`,
                        data.logChannel ? `#${data.logChannel}` : 'Pas de salon de log', data.logChannel ? 'Reçoit les arrivées, sanctions et tickets' : 'Choisis-en un dans les réglages')),
                data.missingPermissions.length > 0 && h('div', { class: 'bubble' },
                    h('strong', null, 'Il manque des permissions à Karma'),
                    h('p', null, `${data.missingPermissions.join(', ')}. Ajoute-les à son rôle sur Discord, sinon certaines actions échoueront.`)))),
        h('section', null,
            h('div', { class: 'heading' }, h('h2', null, 'En tête de l\'ascension'), h('a', { href: `${home}/niveaux` }, 'Tout le classement')),
            data.top.length ? rankingTable(data.top, home) : empty('Personne n\'a encore d\'XP', 'Écrire sur le serveur rapporte entre 1 et 12 XP, une fois par minute au maximum.')),
        can.manage && h('section', null,
            h('div', { class: 'heading' }, h('h2', null, 'Dernières actions'), h('a', { href: `${home}/journal` }, 'Tout le journal')),
            data.journal.length ? journalList(data.journal) : empty('Rien pour l\'instant', 'Les sanctions, tickets et réglages apparaîtront ici.'))
    ];
}
