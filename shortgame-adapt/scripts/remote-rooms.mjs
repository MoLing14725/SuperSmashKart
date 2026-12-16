// This runs in the preview host. Only the SDK events cross into the game iframe.
export function remoteRoom(first, renew, emit, report) {
    let socket;
    let timer;
    let stopped = false;
    let deadline = 0;
    let joined = false;
    let retries = 0;
    function close() {
        stopped = true;
        clearTimeout(timer);
        if (socket?.readyState === WebSocket.OPEN)
            socket.send(JSON.stringify({ type: "leave" }));
        socket?.close();
    }
    function reconnect() {
        if (stopped)
            return;
        if (!deadline)
            deadline = Date.now() + 25_000;
        if (Date.now() >= deadline) {
            report("The connection expired. Reload to rejoin.");
            return;
        }
        timer = setTimeout(async () => {
            try {
                await connect(await renew());
            }
            catch {
                reconnect();
            }
        }, Math.min(250 * 2 ** retries++, 2000));
    }
    function connect(ticket) {
        return new Promise((resolve, reject) => {
            if (stopped)
                return reject(new Error("Room closed"));
            const ws = new WebSocket(ticket.realtime, ["shortgame-room", ticket.token]);
            socket = ws;
            joined = false;
            const timeout = setTimeout(() => ws.close(), 5000);
            ws.onmessage = ({ data }) => {
                if (stopped || ws !== socket)
                    return;
                const event = JSON.parse(data);
                if (event.type === "join" || event.type === "reconnect") {
                    if (event.roomId !== first.roomId)
                        return ws.close();
                    clearTimeout(timeout);
                    joined = true;
                    retries = deadline = 0;
                    report("");
                    resolve();
                }
                emit(event);
            };
            ws.onclose = event => {
                clearTimeout(timeout);
                if (!joined)
                    return reject(new Error(`Could not enter the remote room (${event.code})`));
                if (stopped || ws !== socket)
                    return;
                emit({ type: "offline" });
                if (event.code === 1000)
                    return;
                if ([1008, 1011, 4001].includes(event.code))
                    report(event.reason || "Room closed.");
                else
                    reconnect();
            };
        });
    }
    return {
        ready: connect(first),
        close,
        send(command) {
            if (!joined || socket?.readyState !== WebSocket.OPEN)
                throw new Error("The room is offline.");
            socket.send(JSON.stringify({ type: "action", seq: command.seq, action: command.action }));
        },
    };
}
