// Les dessins en pixels : la tour, ses habitants et les icônes.
import { number, svg } from './lib.js';

const stone = '#472a36', edge = '#5d3846', brick = '#523240', torch = '#ff8a3d', bone = '#f6e9d8';
const clothes = ['#7fe0b0', '#ff8a3d', '#6fb7e8', '#e2607a', '#f6e9d8'];

const px = (x, y, width, height, fill, props) => svg('rect', { x, y, width, height, fill, ...props });

const body = ['..hh..', '.hhhh.', '.ffff.', 'cccccc', '.cccc.', '.c..c.'];
function hero(x, y, color, size = 4) {
    const colors = { h: color === bone ? torch : bone, f: '#e9b48a', c: color };
    return svg('g', null, body.flatMap((row, j) => [...row].flatMap((c, i) => c === '.' ? [] : [px(x + i * size, y + j * size, size, size, colors[c])])));
}

function flame(x, y) {
    return svg('g', null,
        px(x, y + 8, 4, 12, '#8a5a3c'),
        svg('g', { class: 'flame' }, px(x - 2, y, 8, 8, torch), px(x, y - 4, 4, 8, '#ffd34d')));
}

// Suite de nombres fixe : les briques ne bougent pas d'un affichage à l'autre
function dice(seed) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

const MAX_FLOORS = 12;

// levels[n] = nombre de membres au niveau n
export function tower(levels, { width = 720, href, labels = true } = {}) {
    const small = width < 560;
    const floors = levels.slice(0, MAX_FLOORS - 1);
    while (floors.length < 8) floors.push(0);
    if (levels.length >= MAX_FLOORS) floors.push(levels.slice(MAX_FLOORS - 1).reduce((a, b) => a + b, 0));

    const W = small ? 420 : 720, tall = small ? 60 : 72, top = 80;
    const H = top + floors.length * tall + 8;
    const shrink = (small ? 180 : 400) / Math.max(7, floors.length - 1) / 2 * 2;
    const wide = level => Math.round((W - 20 - level * shrink) / 4) * 4;
    const from = small ? 128 : 190, step = small ? 26 : 30;
    const room = level => Math.max(1, Math.floor((wide(level) - from - 34) / step));
    const each = Math.max(1, ...floors.map((count, level) => Math.ceil(count / room(level))));
    const random = dice(42);

    const parts = floors.map((count, level) => {
        const w = wide(level), x = (W - w) / 2, y = top + (floors.length - 1 - level) * tall;
        const g = [px(x, y, w, tall, stone, { class: 'wall' })];
        for (let row = 0; row < 4; row++) for (let bx = x + (row % 2) * 24; bx < x + w - 32; bx += 48) {
            if (random() < .34) g.push(px(bx, y + 8 + row * 13, 28, 6, brick));
        }
        g.push(px(x, y + tall - 8, w, 8, edge), flame(x + 12, y + 20), flame(x + w - 18, y + 20));
        for (let i = 0; i < Math.ceil(count / each); i++) g.push(hero(x + from + i * step, y + tall - 32, clothes[(i * 3 + level) % 5]));

        const last = level === MAX_FLOORS - 1;
        const name = `Niveau ${level}${last ? ' et plus' : ''} : ${count} membre${count > 1 ? 's' : ''}`;
        if (labels) g.push(
            svg('text', { x: x + 28, y: y + tall / 2 + 6, class: 'floor' }, `Niv. ${level}${last ? '+' : ''}`),
            svg('text', { x: x + (small ? 90 : 116), y: y + tall / 2 + 6, class: 'count' }, number(count)));
        return href && count && !last
            ? svg('a', { href: href(level), 'aria-label': name }, svg('title', null, name), g)
            : svg('g', { 'aria-label': name }, g);
    });

    const roof = wide(floors.length - 1), left = (W - roof) / 2;
    for (let x = left; x <= left + roof - 28; x += (roof - 28) / Math.max(1, Math.round((roof - 28) / 44))) parts.push(px(Math.round(x), top - 20, 28, 20, stone));
    parts.push(px(W / 2 - 2, 8, 4, 54, bone), px(W / 2 + 2, 8, 48, 12, torch), px(W / 2 + 2, 20, 36, 10, torch));

    const el = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'tower', 'shape-rendering': 'crispEdges', role: href ? 'group' : 'img', 'aria-label': 'La tour des niveaux' }, parts);
    el.each = each;
    return el;
}

// Redessine la tour quand on passe du téléphone à l'écran large
export function responsive(el, draw) {
    let small = null;
    const observer = new ResizeObserver(([entry]) => {
        const now = entry.contentRect.width < 560;
        if (now === small) return;
        small = now;
        el.replaceChildren(...[draw(entry.contentRect.width)].flat());
    });
    observer.observe(el);
    return el;
}

const icons = {
    ticket: ['XXXXXXXX', 'X......X', '..XXXX..', '..XXXX..', 'X......X', 'XXXXXXXX'],
    shield: ['XXXXXXXX', 'XX.XX.XX', 'XXXXXXXX', '.XX..XX.', '.XXXXXX.', '...XX...'],
    scroll: ['XXXXXXX.', 'X.....XX', 'X.XXX.X.', 'X.....X.', 'X.XX..X.', 'XXXXXXX.'],
    alert: ['...XX...', '..XXXX..', '..X..X..', '.XX..XX.', '.XXXXXX.', 'XXX..XXX']
};
export const icon = name => svg('svg', { viewBox: '0 0 8 6', class: 'icon', 'shape-rendering': 'crispEdges', 'aria-hidden': 'true' },
    icons[name].flatMap((row, y) => [...row].flatMap((c, x) => c === 'X' ? [px(x, y, 1, 1, 'currentColor')] : [])));
