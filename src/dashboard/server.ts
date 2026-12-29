import path from "node:path";
import type { Client } from "discord.js";
import express, { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { Journal } from "../structures/models/journalModel";
import { Session } from "../structures/models/sessionModel";
import { Ticket } from "../structures/models/ticketModel";
import { fromDiscord, UserError } from "../util/userError";
import { apiRoutes } from "./api";
import { authRoutes, requireSession } from "./auth";

const PUBLIC = path.join(__dirname, "public");
const FONTS = path.join(__dirname, "../../node_modules/@fontsource");

const securityHeaders = {
    "Content-Security-Policy": "default-src 'self'; img-src 'self' https://cdn.discordapp.com; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer"
};

export async function startDashboard(client: Client, options: { url: string, port: number, clientSecret: string }) {
    await Promise.all([Ticket.createIndexes(), Journal.createIndexes(), Session.createIndexes()]);

    const url = new URL(options.url);
    const app = express();
    app.disable("x-powered-by");
    app.use((req, res, next) => {
        res.set(securityHeaders);
        next();
    });

    app.use("/fonts", express.static(FONTS, { maxAge: "30d", index: false }));
    app.use(express.static(PUBLIC, { index: false }));
    app.use(express.json({ limit: "32kb" }));
    app.use("/auth", authRoutes(client, url.origin, options.clientSecret));
    app.use("/api", (req, res, next) => {
        res.set("Cache-Control", "no-store");
        next();
    }, requireSession, apiRoutes(client));

    // Toutes les pages sont dessinées par public/app.js
    app.get("/{*page}", (req, res) => res.set("Cache-Control", "no-cache").sendFile(path.join(PUBLIC, "index.html")));

    app.use((err: Error & { status?: number }, req: Request, res: Response, next: NextFunction) => {
        if (res.headersSent) return next(err);
        const error = fromDiscord(err);
        if (error instanceof UserError) return res.status(error.status).json({ error: error.message });
        if (error instanceof ZodError) return res.status(400).json({ error: error.issues[0].message });
        if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: "Requête invalide." });
        console.error(err);
        res.status(500).json({ error: "Une erreur est survenue, réessaie dans un instant." });
    });

    // En local, le dashboard n'est joignable que depuis cette machine
    const host = ["localhost", "127.0.0.1"].includes(url.hostname) ? "127.0.0.1" : "0.0.0.0";
    app.listen(options.port, host, err => {
        if (err) console.error(`Le dashboard n'a pas pu démarrer sur le port ${options.port} :`, err.message);
        else console.log(`Dashboard disponible sur ${url.origin}`);
    });
}
