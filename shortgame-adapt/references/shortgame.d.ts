/** Serialized data passed between the game, host and authoritative scripts. */
export type JSONValue = null | boolean | number | string | JSONValue[] | {
    [key: string]: JSONValue;
};
/** Player identity in this game or Studio preview. */
export interface Player {
    /** Game-scoped anonymous account ID. */
    account: string;
    /** Alias of account for existing games. */
    id: string;
    /** Public display name. */
    name: string;
    /** Whether the player is using a guest account. */
    guest: boolean;
}
/** A room joined or created through the host. */
export interface Room {
    /** Room identifier for rooms.join(). */
    roomId: string;
    /** Host-relative invite URL. Show it in-game to share this room. The listing Invite friends control creates its own room. */
    invite?: string;
}
export interface SeatEvent extends Room {
    /** Zero-based seat number. */
    seat: number;
}
/** All seat numbers are zero-based. Reserved players may still be connecting. */
export type LobbySlot = {
    seat: number;
    kind: "player" | "bot";
} | {
    seat: number;
    kind: "scheduled-bot";
    joinAt: number;
};
export interface RoomLobby {
    seatLimit: number;
    isHost: boolean;
    slots: LobbySlot[];
}
/** Delay measured from the server's acceptance. Omit for a randomized delay. */
export type BotTiming = {
    delayMs: number;
    randomDelayMs?: never;
} | {
    delayMs?: never;
    randomDelayMs: {
        min: number;
        max: number;
    };
};
export interface ScheduledBot {
    seat: number;
    /** Scheduled arrival, as a Unix timestamp in milliseconds. */
    joinAt: number;
}
export interface RoomState<T extends JSONValue = JSONValue> extends SeatEvent {
    /** Per-seat authoritative view. A room preparing setup can send null while waiting. */
    data: T;
    /** Waiting, active gameplay or final state. */
    phase: "waiting" | "playing" | "ended";
    /** Room processing mode. */
    mode: "turn" | "realtime";
    /** Configured simulation interval in milliseconds. */
    stepMs: 16 | 33 | 50 | 100;
    /** Latest authoritative frame. */
    frame: number;
    /** Last action sequence acknowledged by the room. */
    ack: number;
    /** Currently connected seat numbers. */
    connections: number[];
    /** Private lobby seats and permissions before play starts. */
    lobby?: RoomLobby;
    /** Most recent action rejection, when present. */
    rejected?: string;
}
export interface LiveRoom<T extends JSONValue> {
    /** Replay outstanding controls over the latest authoritative view. */
    predict(): T | undefined;
    /** Return two received frames and the interpolation fraction at the selected delay. */
    sample(delayMs?: number): {
        from: RoomState<T>;
        to: RoomState<T>;
        alpha: number;
    } | undefined;
}
/** Versioned JSON snapshot. */
export interface Save {
    /** Revision used for optimistic save writes. */
    version: number;
    /** The payload returned by the storage or account view. */
    data: JSONValue;
}
/** Leaderboard selection. */
export interface BoardOptions {
    /** Board name, or omit to read the original game leaderboard. */
    board?: string;
    /** Start-of-match season. Defaults to an empty string for named boards. */
    season?: string;
    /** Maximum rows, from 1 to 100. Defaults to 20. */
    limit?: number;
}
/** A player's position on a board. */
export interface BoardPosition {
    /** One-based rank. */
    rank: number;
    /** The player's score. */
    score: number;
}
export interface Score {
    /** Public display name. */
    name: string;
    /** Board score. */
    score: number;
}
/** A matchmaking status transition. */
export interface QueueEvent {
    /** Waiting, matched, cancelled, or timed out. */
    status: "waiting" | "matched" | "cancelled" | "timeout";
    /** Queue name declared in room.json. */
    queue: string;
    /** Elapsed time since entering the queue, in milliseconds. */
    waitedMs: number;
}
interface RoomEvents {
    /** Queue name declared in room.json. */
    queue: QueueEvent;
    join: SeatEvent;
    leave: Room;
    reconnect: SeatEvent;
    state: RoomState;
}
export interface ShortGameSDK {
    /** Signal the start of actual gameplay. */
    start(): void;
    /** Signal completion of the current round. */
    finish(): void;
    /** Identity and sign-in methods. */
    player: {
        /** Return the current player. */
        get(): Promise<Player>;
        /** Issue a five-minute ES256 credential. expiresAt is Unix time in milliseconds. */
        token(): Promise<{
            token: string;
            expiresAt: number;
        }>;
        /** Request the host sign-in popup. Closing it before sign-in rejects with "cancelled". */
        login(): Promise<Player>;
        /** Listen for successful sign-in and return an unsubscribe function. */
        on(event: "change", listener: (player: Player) => void): () => void;
    };
    /** Authoritative ShortGame multiplayer. */
    rooms: {
        /** Enter a named queue and resolve after joining a match. Maximum wait is 120 seconds. */
        queue(name: string): Promise<Room>;
        /** Cancel the pending queue. If matchmaking has completed, queue() resolves to its room. */
        cancel(): Promise<void>;
        /** Enter the first unscored, unrated queue or resume the current room. */
        quick(): Promise<Room>;
        /** Create and join a private room. */
        create(): Promise<Room>;
        /** Join or reconnect to a room by ID. A 409 scored-match error can supply roomId. */
        join(id: string): Promise<Room>;
        /** Leave the current room. */
        leave(): Promise<void>;
        /** Change a private lobby's seat limit before play starts. Host only. */
        setSeatLimit(seats: number): Promise<void>;
        /** Schedule a computer player in an empty private lobby seat. Host only. */
        addBot(seat: number, timing?: BotTiming): Promise<ScheduledBot>;
        /** Remove a player or bot, or cancel a scheduled bot, before play starts. Host only. */
        kick(seat: number): Promise<void>;
        /** Listen for a room or queue event and return an unsubscribe function. */
        on<E extends keyof RoomEvents>(event: E, listener: (value: RoomEvents[E]) => void): () => void;
        /** Send an action during phase "playing". At most 32 actions may remain unacknowledged. */
        send(action: JSONValue): Promise<void>;
        /** Attach to the current room, or quick-match when there is no current room. */
        connect<T extends JSONValue = JSONValue>(options?: {
            /** Pure local prediction for a realtime frame. */
            predict?: (data: T, controls: JSONValue[], 
            /** Configured simulation interval in milliseconds. */
            stepMs: number, 
            /** Latest authoritative frame. */
            frame: number) => T;
        }): Promise<LiveRoom<T>>;
    };
    /** Versioned game progress, up to 16 KB of JSON per save. */
    saves: {
        /** Read the current version and data. */
        get(): Promise<Save>;
        /** Write progress only if the loaded version is still current. */
        set(data: JSONValue, version: number): Promise<Save>;
    };
    /** Transactional game account data. */
    account: {
        /** Read the current version and data. */
        get(): Promise<Save>;
        /** Run a named action at most once per opId for 30 days. The SDK generates a UUID when omitted. */
        call(name: string, args: JSONValue, opId?: string): Promise<JSONValue>;
    };
    /** The original leaderboard and named season boards. */
    leaderboard: {
        /** List up to 100 scores. A numeric argument remains the limit for the original board. */
        top(options?: number | BoardOptions): Promise<Score[]>;
        /** Get the current player’s position, or null when they have no score. */
        me(options?: BoardOptions): Promise<BoardPosition | null>;
        /** Submit a solo replay for server validation. Multiplayer games cannot call this method. */
        submit(replay: JSONValue): Promise<{
            score: number;
        }>;
    };
}
declare global {
    interface Window {
        ShortGame: ShortGameSDK;
    }
}
export {};
