export class DBGuild {
    id: string
    logChannel: string
    members: DBguildMember[]
    blacklist: {
        channels: string[]
        users: string[]
    }
    tickets: DBTicketSettings
}

export class DBguildMember {
    id: string
    exp: number
    level: number
}

export class DBTicketSettings {
    // Compteur des numéros de tickets
    counter: number
    // Catégorie Discord où créer les salons
    parentId: string | null
    panelChannelId: string | null
    panelMessageId: string | null
    panelTitle: string
    panelText: string
    welcomeText: string
    staffRoles: string[]
    maxOpen: number
    // Une par bouton sur le panneau, 5 au maximum
    categories: { id: string, label: string }[]
}

export class DBModeration {
    id: number
    blacklist: {
        guild: string[]
        users: string[]
    }
}

export class DBRPGMember {
    id: string
}

export class DBTranscriptMessage {
    id: string
    authorId: string
    authorName: string
    avatar: string
    bot: boolean
    content: string
    attachments: { name: string, url: string }[]
    at: Date
}

export class DBTicket {
    guildId: string
    number: number
    channelId: string
    channelDeleted: boolean
    authorId: string
    authorName: string
    category: string
    subject: string
    details: string
    status: "open" | "closed"
    claimedById: string | null
    claimedByName: string | null
    openedAt: Date
    closedAt: Date | null
    closedById: string | null
    closedByName: string | null
    closeReason: string | null
    transcript: DBTranscriptMessage[]
}

export type JournalType = "ban" | "unban" | "kick" | "mute" | "unmute" | "xp" | "blacklist_add" | "blacklist_remove"
    | "log_channel" | "ticket_open" | "ticket_claim" | "ticket_close" | "ticket_reopen" | "ticket_delete" | "ticket_settings";

export class DBJournalEntry {
    guildId: string
    type: JournalType
    actorId: string
    actorName: string
    targetId: string | null
    targetName: string | null
    detail: string | null
    source: "discord" | "dashboard"
    at: Date
}

export class DBSession {
    _id: string
    userId: string
    username: string
    avatar: string
    csrf: string
    expiresAt: Date
}
