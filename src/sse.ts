import Elysia, { sse } from "elysia";
import { authenticateMacro } from "./macro";
import type { DatabaseSchema } from "./schema";

export default new Elysia({ name: "chat" })
    .use(authenticateMacro)
    .get("/sse", async function*() {
        let i = 0;
        while(true) {
            yield sse({
                event: "message",
                data: {
                    author_id: 0,
                    content: "hello!",
                    creation_timestamp: new Date(),
                    message_id: i++,
                    space_id: 0
                } satisfies DatabaseSchema.Message
            })

            await new Promise(res => setTimeout(res, 3000));
        }
    })