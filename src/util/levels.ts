// Niveau 1 = 100 XP, puis chaque niveau demande le double du précédent.
export const MAX_LEVEL = 99;

export function xpForLevel(level: number): number {
    return level <= 0 ? 0 : 100 * 2 ** (level - 1);
}

export function levelForXp(xp: number): number {
    let level = 0;
    while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level++;
    return level;
}

export function levelProgress(level: number, xp: number) {
    const from = xpForLevel(level);
    const next = xpForLevel(level + 1);
    return { next, percent: Math.max(0, Math.min(100, Math.floor((xp - from) / (next - from) * 100))) };
}
