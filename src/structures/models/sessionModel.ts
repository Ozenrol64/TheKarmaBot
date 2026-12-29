import { Schema, model } from 'mongoose';
import { DBSession } from '../class';

// _id est l'empreinte du cookie : une copie de la base ne permet pas de se connecter.
const sessionSchema = new Schema<DBSession>({
    _id: String,
    userId: String,
    username: String,
    avatar: String,
    csrf: String,
    expiresAt: Date
})

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Session = model('sessions', sessionSchema);
