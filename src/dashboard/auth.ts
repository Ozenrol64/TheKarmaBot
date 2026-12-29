import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { APIUser, Client, OAuth2Routes, RESTPostOAuth2AccessTokenResult, Routes } from "discord.js";
import { CookieOptions, NextFunction, Request, Response, Router } from "express";
import { DBSession } from "../structures/class";
import { Session } from "../structures/models/sessionModel";
import { UserError } from "../util/userError";

const SESSION_COOKIE = "karma_session";
const STATE_COOKIE = "karma_state";
const SESSION_DAYS = 7;

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const same = (a: string, b: string) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));

function readCookie(req: Request, name: string): string | undefined {
    const part = req.headers.cookie?.split(';').map(c => c.trim()).find(c => c.startsWith(`${name}=`));
    return part?.slice(name.length + 1);
}

export function authRoutes(client: Client, baseUrl: string, clientSecret: string): Router {
    const router = Router();
    const redirectUri = `${baseUrl}/auth/callback`;
    const cookie: CookieOptions = { httpOnly: true, sameSite: "lax", secure: baseUrl.startsWith("https:"), path: "/" };

    router.get("/login", (req, res) => {
        const state = randomBytes(24).toString("base64url");
        res.cookie(STATE_COOKIE, state, { ...cookie, maxAge: 10 * 60 * 1000 });
        const query = new URLSearchParams({
            client_id: client.application.id, response_type: "code", scope: "identify", redirect_uri: redirectUri, state, prompt: "none"
        });
        res.redirect(`${OAuth2Routes.authorizationURL}?${query}`);
    });

    router.get("/callback", async (req, res) => {
        const expected = readCookie(req, STATE_COOKIE);
        res.clearCookie(STATE_COOKIE, cookie);
        const { code, state } = req.query;
        if (typeof code !== "string" || typeof state !== "string" || !expected || !same(state, expected)) {
            return res.redirect("/?erreur=connexion");
        }

        let user: APIUser;
        try {
            const token = await client.rest.post(Routes.oauth2TokenExchange(), {
                auth: false,
                passThroughBody: true,
                headers: { "content-type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams({
                    client_id: client.application.id, client_secret: clientSecret, grant_type: "authorization_code", code, redirect_uri: redirectUri
                }).toString()
            }) as RESTPostOAuth2AccessTokenResult;
            // Le jeton sert une fois, pour savoir qui se connecte : il n'est pas conservé
            user = await client.rest.get(Routes.user(), { auth: false, headers: { authorization: `Bearer ${token.access_token}` } }) as APIUser;
        } catch (err) {
            console.error("Connexion au dashboard refusée par Discord :", (err as Error).message);
            return res.redirect("/?erreur=connexion");
        }

        const id = randomBytes(32).toString("base64url");
        const maxAge = SESSION_DAYS * 24 * 60 * 60 * 1000;
        await Session.create({
            _id: hash(id),
            userId: user.id,
            username: user.global_name ?? user.username,
            avatar: user.avatar ? client.rest.cdn.avatar(user.id, user.avatar, { size: 64 }) : client.rest.cdn.defaultAvatar(Number((BigInt(user.id) >> 22n) % 6n)),
            csrf: randomBytes(24).toString("base64url"),
            expiresAt: new Date(Date.now() + maxAge)
        });
        res.cookie(SESSION_COOKIE, id, { ...cookie, maxAge });
        res.redirect("/");
    });

    router.post("/logout", requireSession, async (req, res) => {
        await Session.deleteOne({ _id: res.locals.session._id });
        res.clearCookie(SESSION_COOKIE, cookie);
        res.json({ ok: true });
    });

    return router;
}

export async function requireSession(req: Request, res: Response, next: NextFunction) {
    const id = readCookie(req, SESSION_COOKIE);
    const session: DBSession = id && await Session.findOne({ _id: hash(id), expiresAt: { $gt: new Date() } }).lean();
    if (!session) throw new UserError("Connecte-toi pour continuer.", 401);

    // Une autre page web ne peut pas connaître ce jeton, donc pas agir à la place de l'utilisateur
    if (req.method !== "GET" && !same(String(req.headers["x-csrf-token"] ?? ""), session.csrf)) {
        throw new UserError("Session expirée, recharge la page.", 403);
    }
    res.locals.session = session;
    next();
}
