import { ShewenyClient } from "sheweny";
import { ActivityType, Partials } from "discord.js";
import mongoose from 'mongoose'
import { TOKEN, MONGOSTRING } from "../util/config";

export class client extends ShewenyClient {
  start: () => void;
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
      },
    });

    this.start = async () => {
      try {
        await mongoose.connect(MONGOSTRING, {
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
      return this.login(TOKEN);
    }
  }
};