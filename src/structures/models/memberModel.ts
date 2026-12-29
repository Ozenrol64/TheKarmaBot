import { Schema, model } from 'mongoose';
import { DBRPGMember } from '../class';

const memberSchema = new Schema<DBRPGMember>({
    id: String,
})

export const RPGmember = model('members', memberSchema);