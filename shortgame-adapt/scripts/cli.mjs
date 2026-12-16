import { isIPv4 } from "node:net";
import { parseArgs } from "node:util";
export function previewOptions(args) {
    if (args[0] !== "dev") {
        return { directory: args[0] ?? ".", portArg: args[1], bind: "127.0.0.1", remote: undefined };
    }
    const { positionals, values } = parseArgs({
        args: args.slice(1), allowPositionals: true,
        options: { region: { type: "string" }, rt: { type: "string" }, host: { type: "string" }, port: { type: "string" } },
    });
    if (positionals.length > 1 || (values.rt && values.region) || (!values.rt && values.region !== "beijing"))
        throw new Error("Use sg dev [build] --region beijing or sg dev [build] --rt https://your-rt-host");
    const bind = values.host ?? "127.0.0.1";
    if (!isIPv4(bind) || !/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(bind))
        throw new Error("Use a loopback or private LAN IPv4 address for --host");
    const target = new URL(values.rt ?? "https://shortgame-realtime.wenuts.top");
    if (target.href !== `${target.origin}/` || !(target.protocol === "https:" ||
        (target.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(target.hostname))))
        throw new Error("Use the HTTPS origin of a trusted RT server. HTTP is limited to loopback.");
    if (target.protocol === "http:" && !bind.startsWith("127."))
        throw new Error("LAN clients need a reachable HTTPS RT server.");
    const key = process.env.SG_RT_DEV_KEY;
    if (!key)
        throw new Error("Set SG_RT_DEV_KEY in the developer shell");
    return { directory: positionals[0] ?? ".", portArg: values.port, bind, remote: new RemotePreview(target, key) };
}
class RemotePreview {
    target;
    key;
    build;
    registration;
    socket;
    constructor(target, key) {
        this.target = target;
        this.key = key;
        const url = new URL("/rt", target);
        url.protocol = target.protocol === "https:" ? "wss:" : "ws:";
        this.socket = url.href;
    }
    async post(path, data) {
        const response = await fetch(new URL(path, this.target), {
            method: "POST", redirect: "error", signal: AbortSignal.timeout(10_000),
            headers: { Authorization: `Bearer ${this.key}`, "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });
        if (!response.headers.get("content-type")?.includes("application/json"))
            throw new Error(`RT development endpoint unavailable (HTTP ${response.status})`);
        const result = await response.json();
        if (!response.ok)
            throw Object.assign(new Error(result.error ?? `RT returned HTTP ${response.status}`), { status: response.status });
        return result;
    }
    async upload(origin, manifest, source) {
        this.build = { origin, config: JSON.parse(manifest), source };
        this.registration = this.register(this.build);
        await this.registration;
    }
    async register(build) {
        const result = await this.post("/dev/games", build);
        if (typeof result.gameId !== "string")
            throw new Error("Invalid RT response");
        return result.gameId;
    }
    async ticket(player, operation, roomId) {
        if (!this.registration || !this.build)
            throw new Error("Build is not ready");
        if (!["rooms.create", "rooms.join", "rooms.quick"].includes(operation))
            throw new Error("Remote previews support guest rooms, invitations and quick play.");
        const request = (gameId) => this.post("/dev/tickets", {
            gameId, player, operation, roomId: operation === "rooms.join" ? roomId : undefined,
        });
        // A restarted node loses builds and rooms. Re-register for new games only.
        const current = this.registration;
        let result;
        try {
            result = await request(await current);
        }
        catch (error) {
            if (operation === "rooms.join" || !(error instanceof Error) || !("status" in error) || error.status !== 410)
                throw error;
            if (current === this.registration) {
                this.registration = this.register(this.build).catch(reason => {
                    this.registration = current;
                    throw reason;
                });
            }
            result = await request(await this.registration);
        }
        return { roomId: result.roomId, token: result.token, realtime: this.socket, invite: `/?invite=${result.roomId}` };
    }
}
