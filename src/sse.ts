import Elysia, { sse } from "elysia";
import { authenticateMacro } from "./macro";
import type { SSESchema } from "./schema";

export default new Elysia({ name: "chat" })
    .use(authenticateMacro)
    .get("/sse", async function*({ user }) {
        let i = 0;
        while(true) {
            yield sse({
                event: "message",
                data: {
                    author_id: user.user_id,
                    author_username: user.username,
                    content: "hello!",
                    creation_timestamp: new Date(),
                    message_id: i++,
                    space_id: 0
                } satisfies SSESchema.Message
            })

            await new Promise(res => setTimeout(res, 3000));
        }
    }, {
        authenticate: true
    })