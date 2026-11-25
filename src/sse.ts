import Elysia, { sse, type SSEPayload } from "elysia";
import { authenticateMacro } from "./macro";
import { SSEEvent } from "./sseEvents";

type SSEClient = ReadableStreamDefaultController<SSEPayload>;

type UserID = number | [never];

// automatically remove clients when the sse closes
const sseClients = new Map<UserID, Set<SSEClient>>;

function closeClient(userId: UserID, client: SSEClient) {
    const clientList = sseClients.get(userId);
    if(!clientList) return;

    if(clientList.delete(client)) {
        client.close();
    }

    if(clientList.size === 0) sseClients.delete(userId);
}

export function getSSEClients(userIds: Iterable<UserID>) {
    const clients = new Set<SSEClient>;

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
        let client: SSEClient | undefined;
        let keepaliveInterval: NodeJS.Timeout;

        const stream = new ReadableStream<SSEPayload>({
            start(controller) {
                client = controller;

                const clientList = sseClients.getOrInsertComputed(user.user_id, () => new Set);
                clientList.add(client);

                request.signal.addEventListener("abort", () => {
                    if(client) closeClient(user.user_id, client);
                });

                controller.enqueue({ event: SSEEvent.OPEN })

                keepaliveInterval = setInterval(() => {
                    controller.enqueue({ event: SSEEvent.KEEPALIVE });
                }, 10_000);
            }
        });

        const reader = stream.getReader();
        
        reader.closed.then(() => {
            clearInterval(keepaliveInterval);
        });

        while(true) {
            const result = await reader.read();

            if(result.done) {
                if(client) closeClient(user.user_id, client);
                break;
            } else {
                yield sse(result.value);
            }
        }
    }, {
        authenticate: true
    })