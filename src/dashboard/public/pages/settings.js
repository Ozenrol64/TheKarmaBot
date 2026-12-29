import { api, button, form, h, toast } from '../lib.js';

export default async function settings({ base, reload }) {
    const data = await api(`${base}/settings`);
    const { tickets } = data;
    const options = (items, none, prefix = '') => [none && h('option', { value: '' }, none), items.map(item => h('option', { value: item.id }, prefix + item.name))];
    const field = (id, label, input, hint) => h('div', { class: 'field' }, h('label', { for: id }, label), input, hint && h('small', null, hint));

    /* Salon de log */
    const log = h('select', { id: 'log', value: data.logChannel ?? '' }, options(data.channels, 'Aucun', '#'));

    /* Tickets */
    const title = h('input', { id: 'panel-title', type: 'text', maxlength: 100, required: true, value: tickets.panelTitle, oninput: () => preview() });
    const text = h('textarea', { id: 'panel-text', rows: 3, maxlength: 1000, required: true, oninput: () => preview() });
    text.value = tickets.panelText;
    const welcome = h('textarea', { id: 'welcome', rows: 3, maxlength: 1000, required: true });
    welcome.value = tickets.welcomeText;
    const parent = h('select', { id: 'parent', value: tickets.parentId ?? '' }, options(data.parents, 'Aucune'));
    const max = h('input', { id: 'max', type: 'number', min: 1, max: 10, required: true, value: tickets.maxOpen });
    const roles = data.roles.map(role => [role.id, h('input', { type: 'checkbox', checked: tickets.staffRoles.includes(role.id) }), role.name]);

    let categories = tickets.categories.map(category => ({ ...category }));
    const categoryList = h('div', { class: 'choices' });
    function drawCategories() {
        categoryList.replaceChildren(...categories.map((category, i) => h('div', { class: 'choice' },
            h('input', { type: 'text', maxlength: 80, required: true, 'aria-label': `Texte du bouton ${i + 1}`, value: category.label, oninput: event => { category.label = event.target.value; preview(); } }),
            categories.length > 1 && h('button', { type: 'button', 'aria-label': `Retirer le bouton ${i + 1}`, onclick: () => { categories.splice(i, 1); drawCategories(); } }, 'Retirer'))),
            categories.length < 5 && h('button', { type: 'button', onclick: () => { categories.push({ label: '' }); drawCategories(); categoryList.querySelector('.choice:last-of-type input').focus(); } }, 'Ajouter un bouton') || '');
        preview();
    }

    const shown = h('div', { class: 'discord', 'aria-label': 'Aperçu du panneau sur Discord' });
    function preview() {
        shown.replaceChildren(h('div', { class: 'embed' }, h('strong', null, title.value), h('p', null, text.value)),
            h('div', { class: 'row' }, categories.map(category => h('span', null, category.label || '…'))));
    }
    drawCategories();

    const save = async () => {
        const result = await api(`${base}/settings/tickets`, {
            method: 'PUT',
            body: {
                panelTitle: title.value, panelText: text.value, welcomeText: welcome.value, parentId: parent.value || null, maxOpen: max.valueAsNumber,
                staffRoles: roles.filter(([, box]) => box.checked).map(([id]) => id), categories
            }
        });
        categories = result.categories;
        return result;
    };
    const place = h('select', { id: 'place', value: tickets.panelChannelId ?? '' }, options(data.channels, 'Choisir un salon', '#'));

    return [
        h('h1', null, 'Réglages'),
        data.missingPermissions.length > 0 && h('p', { class: 'warning' }, `Il manque à Karma : ${data.missingPermissions.join(', ')}.`),
        h('section', null, h('h2', null, 'Salon de log'),
            form({ class: 'inline' }, async () => {
                await api(`${base}/settings/log-channel`, { method: 'PUT', body: { channelId: log.value || null } });
                toast('Le salon de log est enregistré.');
            }, field('log', 'Où annoncer les arrivées, sanctions et tickets', log), h('button', { type: 'submit' }, 'Enregistrer'))),
        h('section', null, h('h2', null, 'Tickets'),
            form({ class: 'columns' }, async () => {
                const result = await save();
                toast(result.panelUpdated ? 'Réglages enregistrés, le panneau est à jour sur Discord.' : 'Réglages enregistrés.');
            },
                h('div', { class: 'stack' },
                    field('panel-title', 'Titre du panneau', title),
                    field('panel-text', 'Texte du panneau', text),
                    h('fieldset', null, h('legend', null, 'Boutons du panneau, un par type de demande'), categoryList),
                    field('welcome', 'Message envoyé à l\'ouverture d\'un ticket', welcome)),
                h('div', { class: 'stack' },
                    h('div', { class: 'field' }, h('span', { class: 'label' }, 'Aperçu'), shown),
                    h('fieldset', null, h('legend', null, 'Rôles de l\'équipe'),
                        roles.length ? h('div', { class: 'checks' }, roles.map(([, box, name]) => h('label', null, box, name))) : h('p', null, 'Ce serveur n\'a pas encore de rôle.'),
                        h('small', null, 'Ils voient et gèrent tous les tickets, sur Discord et ici. Ceux qui gèrent le serveur y ont toujours accès.')),
                    h('div', { class: 'row' },
                        field('parent', 'Catégorie des salons', parent),
                        field('max', 'Tickets ouverts par membre', max)),
                    h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'main' }, 'Enregistrer les tickets'))))),
        h('section', null, h('h2', null, 'Publier le panneau'),
            h('p', { class: 'lead' }, tickets.panelMessageId ? 'Le panneau est déjà publié. Choisir un autre salon le déplace.' : 'Les membres ouvriront leurs tickets depuis ce message.'),
            h('div', { class: 'inline' }, field('place', 'Salon', place), button('Enregistrer et publier', async () => {
                if (!place.value) throw new Error('Choisis un salon.');
                if (!title.form.reportValidity()) return;
                await save();
                const { name } = await api(`${base}/settings/tickets/panel`, { method: 'POST', body: { channelId: place.value } });
                toast(`Le panneau est publié dans #${name}.`);
                reload();
            })))
    ];
}
