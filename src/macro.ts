import Elysia from "elysia";
import { sql } from "./database";
import { ApiError } from "./errors";
import { SHA512 } from "bun";
import type { DatabaseSchema } from "./schema";

export const authenticateMacro = new Elysia({ name: "authenticate" })
    .macro("authenticate", {
        async resolve({ headers, status }) {
            const token = headers.authorization;

            if(!token) return status(401, { type: ApiError.UNAUTHORIZED });

            const [ session ] = await sql<DatabaseSchema.Session[]>`
                SELECT *
                FROM sessions
                WHERE session_token = ${SHA512.hash(token, "base64")}`;

            if(!session) {
                return status(401, { type: ApiError.INVALID_SESSION });
            }

            if(session.expiration_timestamp.getTime() < Date.now()) {
                await sql`DELETE FROM sessions WHERE session_token = ${session.token}`;
                return status(401, { type: ApiError.INVALID_SESSION });
            }

            const [ userRecord ] = await sql<[ DatabaseSchema.User ]>`
                SELECT *
                FROM users
                WHERE user_id = ${session.user_id}`;

            return { user: userRecord };
        }
    })