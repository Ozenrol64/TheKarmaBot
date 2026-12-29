// Outils partagés par toutes les pages.

/* ---------- Construction de la page ---------- */
// Le texte passe toujours par des nœuds texte : un pseudo ou un message ne peut pas injecter de HTML.

function fill(el, props, children) {
    for (const [key, value] of Object.entries(props ?? {})) {
        if (value === null || value === undefined || value === false) continue;
        if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value);
        else if (key === 'style') for (const [name, v] of Object.entries(value)) el.style.setProperty(name, v);
        else if (key === 'value') el.value = value;
        else el.setAttribute(key, value === true ? '' : value);
    }
    el.append(...children.flat(Infinity).filter(child => child !== null && child !== undefined && child !== false));
    // La valeur d'un <select> ne tient qu'une fois ses options présentes
    if (el.tagName === 'SELECT' && props?.value !== undefined) el.value = props.value ?? '';
    return el;
}

export const h = (tag, props, ...children) => fill(document.createElement(tag), props, children);
export const svg = (tag, props, ...children) => fill(document.createElementNS('http://www.w3.org/2000/svg', tag), props, children);

/* ---------- Appels au serveur ---------- */

let csrf = '';
export const setCsrf = value => csrf = value;

export async function api(path, { method = 'GET', body } = {}) {
    let res;
    try {
        res = await fetch(path, {
            method,
            headers: { ...(body !== undefined && { 'content-type': 'application/json' }), ...(method !== 'GET' && { 'x-csrf-token': csrf }) },
            body: body === undefined ? undefined : JSON.stringify(body)
        });
    } catch {
        throw new Error('Le bot ne répond pas. Vérifie qu\'il est bien lancé.');
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) throw Object.assign(new Error(data?.error ?? 'Une erreur est survenue.'), { status: res.status });
    return data;
}

/* ---------- Navigation ---------- */

let navigate = () => { };
export const onNavigate = fn => navigate = fn;
export const go = path => navigate(path);

/* ---------- Messages ---------- */

export function toast(message, kind = 'ok') {
    const el = h('div', { class: `toast ${kind}` }, message);
    const list = document.getElementById('toasts');
    list.append(el);
    if (list.children.length > 3) list.firstChild.remove();
    setTimeout(() => el.remove(), kind === 'error' ? 7000 : 4000);
}

// Lance une action depuis un bouton : bloqué pendant l'envoi, erreur affichée.
export async function run(button, action) {
    if (button?.disabled) return;
    if (button) button.disabled = true;
    try {
        return await action();
    } catch (err) {
        toast(err.message, 'error');
    } finally {
        if (button) button.disabled = false;
    }
}

export const button = (label, action, props = {}) =>
    h('button', { type: 'button', ...props, onclick: event => run(event.currentTarget, action) }, label);

export function form(props, onSubmit, ...children) {
    return h('form', {
        ...props,
        onsubmit: event => {
            event.preventDefault();
            run(event.currentTarget.querySelector('[type=submit]'), onSubmit);
        }
    }, ...children);
}

// Demande une confirmation. Renvoie null si l'utilisateur annule, sinon la valeur du champ facultatif.
export function confirm({ title, text, action, danger = false, field }) {
    return new Promise(resolve => {
        const input = field && h('input', { id: 'dialog-field', type: 'text', maxlength: field.max, autocomplete: 'off' });
        const dialog = h('dialog', { 'aria-labelledby': 'dialog-title', onclose: () => { dialog.remove(); resolve(dialog.returnValue === 'ok' ? input?.value.trim() ?? '' : null); } },
            h('form', { method: 'dialog' },
                h('h2', { id: 'dialog-title' }, title),
                text && h('p', null, text),
                field && h('label', { for: 'dialog-field' }, field.label, input),
                h('div', { class: 'actions' },
                    h('button', { value: 'ok', class: danger ? 'danger' : 'main' }, action),
                    h('button', { type: 'button', onclick: () => dialog.close('') }, 'Annuler')
                )));
        document.body.append(dialog);
        dialog.showModal();
    });
}

/* ---------- Mise en forme ---------- */

export const number = value => Number(value).toLocaleString('fr-FR');
export const plural = (count, one, many = `${one}s`) => `${number(count)} ${count > 1 ? many : one}`;

const units = [['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60]];
const relative = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });
const absolute = new Intl.DateTimeFormat('fr', { dateStyle: 'long', timeStyle: 'short' });
export const fullDate = value => absolute.format(new Date(value));

export function ago(value) {
    const seconds = (new Date(value) - Date.now()) / 1000;
    const [unit, size] = units.find(([, size]) => Math.abs(seconds) >= size) ?? [];
    return unit ? relative.format(Math.trunc(seconds / size), unit) : 'à l\'instant';
}
export const time = value => h('time', { datetime: value, title: fullDate(value) }, ago(value));

/* ---------- Morceaux d'interface ---------- */

export const avatar = (url, size = 32) => url
    ? h('img', { class: 'avatar', src: url, alt: '', width: size, height: size, loading: 'lazy' })
    : h('span', { class: 'avatar', style: { width: `${size}px`, height: `${size}px` } });

export const person = (user, href) => h(href ? 'a' : 'span', { class: 'person', href }, avatar(user.avatar), h('span', null, user.name));

export function xpBar(percent) {
    const on = Math.round(percent / 10);
    return h('div', { class: 'xp', role: 'img', 'aria-label': `${percent} % vers le niveau suivant` },
        Array.from({ length: 10 }, (_, i) => h('i', { class: i < on ? 'on' : null })));
}

export const empty = (title, text, action) => h('div', { class: 'empty' }, h('strong', null, title), text && h('p', null, text), action);

export function pager(page, total, size, onPage) {
    const pages = Math.ceil(total / size);
    if (pages <= 1) return null;
    return h('nav', { class: 'pager', 'aria-label': 'Pages' },
        h('button', { type: 'button', disabled: page <= 1, onclick: () => onPage(page - 1) }, 'Précédent'),
        h('span', null, `Page ${page} sur ${pages}`),
        h('button', { type: 'button', disabled: page >= pages, onclick: () => onPage(page + 1) }, 'Suivant'));
}

export function tabs(label, items, current, onPick) {
    return h('div', { class: 'tabs', role: 'group', 'aria-label': label }, items.map(([id, text]) =>
        h('button', { type: 'button', 'aria-pressed': String(id === current), onclick: () => onPick(id) }, text)));
}

export function debounce(fn, delay = 250) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}

// Une zone qui se recharge. Ignore les réponses arrivées dans le désordre.
export function live(load) {
    const el = h('div', { class: 'live' });
    let turn = 0;
    el.refresh = async () => {
        const mine = ++turn;
        el.setAttribute('aria-busy', 'true');
        try {
            const content = await load();
            if (mine === turn) el.replaceChildren(...[content].flat().filter(Boolean));
        } catch (err) {
            if (mine === turn) el.replaceChildren(empty('Impossible de charger cette partie', err.message, button('Réessayer', el.refresh)));
        } finally {
            if (mine === turn) el.removeAttribute('aria-busy');
        }
    };
    return el;
}

// Champ qui cherche un membre du serveur. Accepte aussi un identifiant Discord, pour quelqu'un qui est parti.
export function memberPicker(guildId, id, label, { hint, onPick } = {}) {
    let picked = null;
    const results = h('div', { class: 'results', hidden: true });
    const input = h('input', { id, type: 'search', autocomplete: 'off', placeholder: 'Pseudo ou identifiant Discord' });
    const choose = member => {
        picked = member;
        input.value = member?.name ?? '';
        results.hidden = true;
        onPick?.(member);
    };
    const look = debounce(async () => {
        const q = input.value.trim();
        if (!q) return results.hidden = true;
        const { members } = await api(`/api/guilds/${guildId}/members?q=${encodeURIComponent(q)}`).catch(() => ({ members: [] }));
        if (q !== input.value.trim() || picked) return;
        results.replaceChildren(...members.slice(0, 6).map(member =>
            h('button', { type: 'button', onclick: () => choose(member) }, avatar(member.avatar, 28), h('span', null, member.name, h('small', null, member.tag)))));
        if (!members.length) results.append(h('p', null, /^\d{17,20}$/.test(q) ? 'Absent du serveur, l\'identifiant sera utilisé.' : 'Aucun membre trouvé.'));
        results.hidden = false;
    });
    input.addEventListener('input', () => { picked = null; look(); });
    input.addEventListener('keydown', event => { if (event.key === 'Escape') results.hidden = true; });

    const el = h('div', { class: 'field picker' }, h('label', { for: id }, label), input, results, hint && h('small', null, hint));
    el.set = choose;
    el.get = () => {
        const typed = input.value.trim();
        if (picked) return picked;
        if (/^\d{17,20}$/.test(typed)) return { id: typed, name: typed };
        throw new Error('Choisis un membre dans la liste.');
    };
    return el;
}
