import Elysia, { type SSEPayload } from "elysia";
import { authenticateMacro } from "./macro";

type SSEClient = ReadableStream<SSEPayload>;

type UserID = number | [never];

// automatically remove clients when the sse closes
const sseClients = new Map<UserID, Set<SSEClient>>;

async function closeClient(userId: UserID, client: SSEClient) {
    const clientList = sseClients.get(userId);
    if(!clientList) return;

    clientList.delete(client);
    if(clientList.size === 0) sseClients.delete(userId);

    await client.cancel();
}

export function getSSEClients(userIds: Iterable<UserID>) {
    const clients = new Set;

    for(const userId of userIds) {
        const clientList = sseClients.get(userId);
        if(!clientList) continue;

        for(const client of clientList) {
            clients.add(client);
        }
    }

    return clients;
}

export default new Elysia({ name: "chat" })
    .use(authenticateMacro)
    .get("/sse", async function*({ user, request }) {
        const client: SSEClient = new ReadableStream<SSEPayload>();

        const clientList = sseClients.getOrInsertComputed(user.user_id, () => new Set);
        clientList.add(client);

        request.signal.addEventListener("abort", () => closeClient(user.user_id, client));

        const reader = client.getReader();
        while(true) yield await reader.read();
    }, {
        authenticate: true
    })