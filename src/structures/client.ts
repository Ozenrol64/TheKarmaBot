import { ShewenyClient } from "sheweny";
import { ActivityType, APIApplication, ApplicationFlags, IntentsBitField, Partials, Routes } from "discord.js";
import mongoose from 'mongoose'
import { startDashboard } from "../dashboard/server";
import * as config from "../util/config";
import { Journal } from "./models/journalModel";
import { Session } from "./models/sessionModel";
import { Ticket } from "./models/ticketModel";

export class client extends ShewenyClient {
  start: () => Promise<void>;
  constructor() {
    super({
      admins: ['708015637645099049'],
      allowedMentions: {
        parse: ['roles', 'everyone', 'users'],
        repliedUser: false,
      },
      partials: [Partials.Channel, Partials.GuildMember, Partials.GuildScheduledEvent, Partials.Message, Partials.Reaction, Partials.User],
      presence: {
        status: 'online',
        activities: [
          {
            name: 'se faire développer',
            type: ActivityType.Playing,
          },
        ],
      },
      intents: 32767,
      managers: {
        commands: {
          directory: './commands',
          autoRegisterApplicationCommands: true,
          guildId: ["882179773017755678"]
        },
        events: {
          directory: './events',
        },
        inhibitors: {
          directory: './inhibitors',
        },
        buttons: {
          directory: './interactions/buttons',
        },
        modals: {
          directory: './interactions/modals',
        },
      },
    });

    this.start = async () => {
      try {
        await mongoose.connect(config.MONGOSTRING, {
          autoIndex: false,
          maxPoolSize: 10,
          serverSelectionTimeoutMS: 5000,
          socketTimeoutMS: 45000,
          family: 4
        });
        console.log('DB connectée');
      } catch (e) {
        console.log("DB pas connectée!\n\n", e)
        return process.exit();
      }
      await Promise.all([Ticket, Journal, Session].map(model => model.createIndexes()
        .catch((err: Error) => console.error(`Index de ${model.modelName} non créés :`, err.message))));
      await this.requestMessageContent();
      await this.login(config.TOKEN);

      if (!config.CLIENT_SECRET) return console.log("Dashboard désactivé : CLIENT_SECRET est vide dans config.ts");
      const run = () => startDashboard(this, { url: config.DASHBOARD_URL || "http://localhost:3000", port: config.DASHBOARD_PORT || 3000, clientSecret: config.CLIENT_SECRET });
      if (this.isReady()) run();
      else this.once("clientReady", run);
    }
  }

  // Lire le texte des messages (pour les tickets) demande une option du portail développeur.
  // Sans elle Discord refuserait la connexion, donc on vérifie avant de la réclamer.
  private async requestMessageContent() {
    const app = await this.rest.setToken(config.TOKEN).get(Routes.currentApplication()) as APIApplication;
    if (app.flags & (ApplicationFlags.GatewayMessageContent | ApplicationFlags.GatewayMessageContentLimited)) {
      this.options.intents = new IntentsBitField(this.options.intents).add("MessageContent").freeze();
    } else {
      console.log("Message Content Intent désactivé : le texte des messages des tickets ne sera pas visible sur le dashboard");
    }
  }
};