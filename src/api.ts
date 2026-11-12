import Elysia from "elysia";
import z from "zod";
import { ApiError } from "./errors";
import { sql } from "./database";
import { password } from "bun";
import type { DatabaseSchema } from "./schema";

export default new Elysia({ name: "api" })
    .onError(({ code, error }) => {
        if(code == "VALIDATION") {
            return Response.json({ type: ApiError.VALIDATION, error: error.messageValue }, { status: 422 })
        }
    })
    .post("/register", async ({ body }) => {
        const [ userRecord ] = await sql<[DatabaseSchema.User]>`
            INSERT INTO users ( username )
            VALUES ( ${body.username} )
            RETURNING *`;
        
        const hashedPassword = await password.hash(body.password);

        await sql`
            INSERT INTO logins ( user_id, email, password )
            VALUES ( ${userRecord.user_id}, ${body.email ?? null}, ${hashedPassword} )`;

        return Response.json(userRecord);
    }, {
        body: z.object({
            username: z.string().trim().min(4, "Must be at least 4 characters").max(50, "Cannot be over 50 characters"),
            email: z.email("Must be a valid email").or(z.literal("")).optional(),
            password: z.string().trim().min(4, "Must be at least 4 characters"),
            passwordConfirm: z.string().trim().min(4, "Must be at least 4 characters"),
        })
    })