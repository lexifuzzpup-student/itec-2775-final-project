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
    .post("/login", async ({ body }) => {
        let [ loginRecord ] = await sql<DatabaseSchema.Login[]>`
            SELECT *
            FROM logins
            WHERE email = ${body.username}`;
        
        if(!loginRecord) {
            [ loginRecord ] = await sql<DatabaseSchema.Login[]>`
                SELECT l.*
                FROM users u
                JOIN logins l ON l.user_id = u.user_id
                WHERE u.username = ${body.username}`;
        }

        if(!loginRecord) {
            return Response.json({ type: ApiError.USER_NOT_FOUND }, { status: 404 });
        }

        if(loginRecord.password == null) {
            return Response.json({ type: ApiError.NO_PASSWORD_SET }, { status: 409 });
        }
        
        const success = await password.verify(body.password, loginRecord.password);

        if(!success) {
            return Response.json({ type: ApiError.INCORRECT_PASSWORD }, { status: 403 });
        }
        
        return Response.json(loginRecord);
    }, {
        body: z.object({
            username: z.string().trim(),
            password: z.string().trim()
        })
    })