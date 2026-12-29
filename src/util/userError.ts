import { DiscordAPIError } from "discord.js";

// Erreur dont le message peut être montré tel quel à l'utilisateur (Discord ou dashboard).
export class UserError extends Error {
    constructor(message: string, public status = 400) {
        super(message);
    }
}

// Traduit un refus de Discord en message lisible, laisse passer les autres erreurs.
export function fromDiscord(err: unknown): unknown {
    if (!(err instanceof DiscordAPIError)) return err;
    if (err.code === 50013 || err.code === 50001) return new UserError("Discord refuse : il manque une permission au bot, ou son rôle est trop bas.", 403);
    if (err.code === 10007 || err.code === 10013) return new UserError("Ce membre est introuvable.", 404);
    if (err.code === 10026) return new UserError("Ce membre n'est pas banni.", 404);
    if (err.code === 10003) return new UserError("Ce salon n'existe plus.", 404);
    return err;
}

export function errorMessage(err: unknown): string {
    const translated = fromDiscord(err);
    if (translated instanceof UserError) return translated.message;
    console.error(err);
    return "Une erreur est survenue, réessaie dans un instant.";
}
