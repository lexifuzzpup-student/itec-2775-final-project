import { password, SHA512 } from "bun";
import Elysia, { type SSEPayload } from "elysia";
import z from "zod";
import { sql } from "./database";
import { ApiError } from "./errors";
import { authenticateMacro } from "./macro";
import { DatabaseSchema, SSESchema, type ApiSchema } from "./schema";
import { getSSEClients } from "./sse";
import { SSEEvent } from "./sseEvents";
import { garage } from "./garage";

async function createSession(userId: number, minutesUntilExpiration: number) {
    const expiration = new Date();
    expiration.setMinutes(expiration.getMinutes() + minutesUntilExpiration);

    const tokenBytes = new Uint8Array(512);
    crypto.getRandomValues(tokenBytes);
    const token = tokenBytes.toBase64();

    await sql<[ DatabaseSchema.Session ]>`
        INSERT INTO sessions ( session_token, user_id, expiration_timestamp )
        VALUES ( ${SHA512.hash(token, "base64")}, ${userId}, ${expiration} )
        RETURNING *`;

    return { token, expiration } as ApiSchema.UnencryptedSession;
}

async function getSpaceMembers(spaceId: number, admin?: boolean) {
    const params: any[] = [ spaceId ];
    if(admin !== undefined) params.push(admin);

    const users = await sql.unsafe<{ user_id: number }[]>(`
        SELECT user_id
        FROM users u
        WHERE EXISTS (
            SELECT 1
            FROM space_members m
            WHERE m.user_id = u.user_id AND m.space_id = $1 ${admin !== undefined ? "AND m.is_admin = $2" : ""}
        )`, params);
    
    return users.map(user => user.user_id);
}

function createInviteString() {
    const validChars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789".split("");

    let inviteCode = "";
    for(let i = 0; i < 8; i++) {
        inviteCode += validChars[Math.floor(Math.random() * validChars.length)];
    }

    return inviteCode;
}

async function addSpaceMember(spaceId: number, user: DatabaseSchema.User, admin: boolean = false) {
    const [ spaceMember ] = await sql<[ DatabaseSchema.SpaceMember ]>`
        INSERT INTO space_members ( space_id, user_id, is_admin )
        VALUES ( ${spaceId}, ${user.user_id}, ${admin} )
        RETURNING *`;
    
    const members = await getSpaceMembers(spaceId);
    const clients = getSSEClients(members);

    for(const client of clients) {
        client.enqueue({
            event: SSEEvent.ADD_MEMBER,
            data: {
                ...spaceMember,
                username: user.username
            } satisfies SSESchema.Member
        })
    }
    
    return spaceMember;
}

async function getSpaceMember(spaceId: number, userId: number) {
    const [ membership ] = await sql<DatabaseSchema.SpaceMember[]>`
        SELECT * FROM space_members
        WHERE space_id = ${spaceId} AND user_id = ${userId}`;
    
    return membership;
}

export default new Elysia({ name: "api" })
    .onError(({ code, error }) => {
        if(code == "VALIDATION") {
            return Response.json({ type: ApiError.VALIDATION, error: error.messageValue }, { status: 422 })
        }
    })
    .use(authenticateMacro)
    .post("/register", async ({ body }) => {
        if(body.email == "") body.email = null;

        const [ existingUser ] = await sql<DatabaseSchema.User[]>`
            SELECT * FROM users
            WHERE username = ${body.username}`;

        if(existingUser) return Response.json({ type: ApiError.USERNAME_TAKEN }, { status: 409 });
        
        if(body.email != null) {
            const [ existingLogin ] = await sql<DatabaseSchema.Login[]>`
                SELECT * FROM logins
                WHERE email = ${body.email}`;

            if(existingLogin) return Response.json({ type: ApiError.EMAIL_TAKEN }, { status: 409 });
        }

        const [ userRecord ] = await sql<[DatabaseSchema.User]>`
            INSERT INTO users ( username )
            VALUES ( ${body.username} )
            RETURNING *`;
        
        const hashedPassword = await password.hash(body.password);

        await sql`
            INSERT INTO logins ( user_id, email, password )
            VALUES ( ${userRecord.user_id}, ${body.email}, ${hashedPassword} )`;

        const session = await createSession(userRecord.user_id, 60 * 24);
        return Response.json(session);
    }, {
        body: z.object({
            username: z.string().trim().min(4, "Must be at least 4 characters").max(50, "Cannot be over 50 characters"),
            email: z.email("Must be a valid email").or(z.literal("")).nullable(),
            password: z.string().trim().min(4, "Must be at least 4 characters")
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

        const session = await createSession(loginRecord.user_id, 60 * 24);
        return Response.json(session);
    }, {
        body: z.object({
            username: z.string().trim(),
            password: z.string().trim()
        })
    })
    .get("/user/me", async ({ user }) => {
        return Response.json(user);
    }, {
        authenticate: true
    })
    .get("/user/me/memberships", async ({ params, body, user }) => {
        const spaces = await sql<(DatabaseSchema.Space & { is_admin: boolean })[]>`
            SELECT m.is_admin, s.*
            FROM space_members m
            JOIN spaces s ON m.space_id = s.space_id
            WHERE user_id = ${user.user_id}`;

        return Response.json({
            spaces
        } satisfies ApiSchema.UserMemberships);
    }, {
        authenticate: true,
        body: z.object({
            name: z.string().trim().min(4, "Must be at least 4 characters").max(100, "Cannot be over 100 characters")
        }),
    })
    .post("/space/create", async ({ body, user }) => {
        const [ space ] = await sql<[DatabaseSchema.Space]>`
            INSERT INTO spaces ( name )
            VALUES ( ${body.name} )
            RETURNING *`;
        
        await addSpaceMember(space.space_id, user, true);

        return Response.json(space);
    }, {
        authenticate: true,
        body: z.object({
            name: z.string().trim().min(4, "Must be at least 4 characters").max(100, "Cannot be over 100 characters")
        }),
    })
    .post("/space/join", async ({ body, user }) => {
        const [ space ] = await sql<[DatabaseSchema.Space]>`
            SELECT * FROM spaces s
            JOIN invite_codes i ON i.space_id = s.space_id
            WHERE i.invite_code = ${body.inviteCode}`;
        
        if(!space) return Response.json({ type: ApiError.INVALID_INVITE }, { status: 404 });

        const membership = await getSpaceMember(space.space_id, user.user_id);
        
        if(!membership) {
            await addSpaceMember(space.space_id, user);
        }

        return Response.json(space);
    }, {
        authenticate: true,
        body: z.object({
            inviteCode: z.string().trim().length(8, "Invalid invite")
        }),
    })
    .post("/upload-file", async ({ user, body }) => {
        const filepath = `attachments/${crypto.randomUUID()}/${body.file.name.replace(/[^A-Za-z0-9\-\.]/g, "_")}`;
        const file = garage.file(filepath);
        file.write(body.file);

        const [ fileRecord ] = await sql<[DatabaseSchema.File]>`
            INSERT INTO files ( uploader_id, file_name, file_url )
            VALUES ( ${user.user_id}, ${body.file.name}, ${filepath} )
            RETURNING *`;
        
        return Response.json({
            file_id: fileRecord.file_id
        } satisfies ApiSchema.UploadedFile);
    }, {
        authenticate: true,
        body: z.object({
            file: z.file()
        })
    })
    .get("/attachment/:fileId", async ({ params, set }) => {
        const [ file ] = await sql<DatabaseSchema.File[]>`
            SELECT * FROM files
            WHERE file_id = ${params.fileId}`;
            
        if(!file) return Response.json({ type: ApiError.FILE_NOT_FOUND }, { status: 404 });

        set.headers["content-disposition"] = `attachment; filename=${JSON.stringify(file.file_name)}`;
        return garage.file(file.file_url).stream();
    }, {
        params: z.object({
            fileId: z.coerce.number()
        })
    })
    .group("/space/:spaceId", {
        params: z.object({
            spaceId: z.coerce.number()
        })
    }, app => app
        .macro("requireMembership", {
            authenticate: true,
            async resolve({ user, params, status }) {
                const membership = await getSpaceMember(params.spaceId, user.user_id);

                if(!membership) return status(403, { type: ApiError.NOT_IN_SPACE });

                return { membership };
            }
        })
        .macro("requireAdmin", {
            requireMembership: true,
            async resolve({ membership, status }) {
                if(!membership.is_admin) return status(403, { type: ApiError.INSUFFICIENT_PERMISSIONS });
            }
        })
        .get("", async ({ params }) => {
            const [ space ] = await sql<DatabaseSchema.Space[]>`
                SELECT * FROM spaces
                WHERE space_id = ${params.spaceId}`;

            if(!space) return Response.json({ type: ApiError.SPACE_NOT_FOUND }, { status: 404 });

            return Response.json(space);
        }, {
            requireMembership: true
        })
        .get("/messages", async ({ params }) => {
            const messages = await sql<SSESchema.Message[]>`
                SELECT m.*, u.username as author_username
                FROM messages m
                JOIN users u ON m.author_id = u.user_id
                WHERE space_id = ${params.spaceId}
                ORDER BY creation_timestamp DESC
                LIMIT 50`;
            
            const filesQueryParams = new Array<number>;
            const files = await sql.unsafe<(DatabaseSchema.MessageFile & { file_name: string })[]>(`
                SELECT message_files.*, files.file_name
                FROM message_files
                JOIN files ON files.file_id = message_files.file_id
                WHERE message_id IN (${messages.map(m => "$" + filesQueryParams.push(m.message_id)).join(",")})
                `, filesQueryParams);

            for(const message of messages) {
                message.attachments = files.filter(file => file.message_id === message.message_id).map(file => ({
                    file_id: file.file_id,
                    file_name: file.file_name,
                }));
            }

            return Response.json({
                messages
            } satisfies ApiSchema.Messages)
        }, {
            requireMembership: true,
            params: z.object({
                spaceId: z.coerce.number()
            })
        })
        .get("/member/:userId", async ({ params }) => {
            const [ member ] = await sql<ApiSchema.Member[]>`
                SELECT u.username, m.*
                FROM space_members m
                JOIN users u ON m.user_id = u.user_id
                WHERE m.space_id = ${params.spaceId} AND m.user_id = ${params.userId}`;

            if(!member) return Response.json({ type: ApiError.MEMBERSHIP_NOT_FOUND }, { status: 404 });

            return Response.json(member);
        }, {
            requireMembership: true,
            params: z.object({
                userId: z.coerce.number()
            })
        })
        .get("/members", async ({ params }) => {
            const members = await sql<ApiSchema.Member[]>`
                SELECT u.username, m.*
                FROM space_members m
                JOIN users u ON m.user_id = u.user_id
                WHERE m.space_id = ${params.spaceId}`;

            return Response.json({
                members
            } satisfies ApiSchema.Members);
        }, {
            requireMembership: true
        })
        .delete("/member/:userId", async ({ params, user }) => {
            const [ membership ] = await sql<DatabaseSchema.SpaceMember[]>`
                DELETE FROM space_members
                WHERE space_id = ${params.spaceId} AND user_id = ${params.userId}
                RETURNING *`;

            if(!membership) return Response.json({ type: ApiError.MEMBERSHIP_NOT_FOUND }, { status: 404 });

            const [ membershipUser ] = await sql<[DatabaseSchema.User]>`
                SELECT * FROM users
                WHERE user_id = ${membership.user_id}`;

            const users = await getSpaceMembers(params.spaceId);
            const clients = getSSEClients(users.concat([ params.userId ]));

            for(const client of clients) {
                client.enqueue({
                    event: SSEEvent.REMOVE_MEMBER,
                    data: {
                        is_admin: membership.is_admin,
                        space_id: membership.space_id,
                        user_id: membership.user_id,
                        username: membershipUser.username
                    } satisfies SSESchema.Member
                })
            }
            
            return Response.json({ success: true });
        }, {
            requireAdmin: true,
            params: z.object({
                userId: z.coerce.number()
            })
        })
        .post("/message/create", async ({ body, params, user }) => {
            const [ message ] = await sql<[DatabaseSchema.Message]>`
                INSERT INTO messages ( space_id, author_id, content, creation_timestamp )
                VALUES ( ${params.spaceId}, ${user.user_id}, ${body.content}, ${new Date()} )
                RETURNING *`;
            
            const users = await getSpaceMembers(params.spaceId);
            const clients = getSSEClients(users);

            if(body.attachments.length === 0) {
                if(body.content.length === 0) return Response.json({ type: ApiError.NO_CONTENT_SPECIFIED }, { status: 400 });
            }

            const attachmentsQueryParams = new Array<number>;
            let attachments = new Array<DatabaseSchema.File>;

            if(body.attachments.length > 0) {
                attachments = await sql.unsafe(`
                    SELECT * FROM files
                    WHERE file_id IN (${body.attachments.map(a => "$" + attachmentsQueryParams.push(a)).join(",")})
                `, attachmentsQueryParams);
            }
            
            for await(const { file_id } of attachments) {
                await sql`
                    INSERT INTO message_files ( file_id, message_id )
                    VALUES ( ${file_id}, ${message.message_id} )`;
            }

            const payload = {
                ...message,
                author_username: user.username,
                attachments: attachments.map(a => ({
                    file_id: a.file_id,
                    file_name: a.file_name
                }))
            } satisfies SSESchema.Message;

            const ssePayload = {
                event: SSEEvent.CREATE_MESSAGE,
                data: payload
            } satisfies SSEPayload;
            
            for(const client of clients) {
                client.enqueue(ssePayload);
            }

            return Response.json(payload);
        }, {
            requireMembership: true,
            body: z.object({
                content: z.string().trim().max(4000, "Message cannot be more than 4000 characters"),
                attachments: z.int().array()
            })
        })
        .post("/invite", async ({ params }) => {
            const [ invite ] = await sql<[DatabaseSchema.InviteCode]>`
                INSERT INTO invite_codes ( invite_code, space_id )
                VALUES ( ${createInviteString()}, ${params.spaceId} )
                RETURNING *`;
            
            const admins = await getSpaceMembers(params.spaceId, true);
            const clients = getSSEClients(admins);

            for(const client of clients) {
                client.enqueue({
                    event: SSEEvent.CREATE_INVITE,
                    data: invite
                })
            }

            return Response.json(invite);
        }, {
            requireAdmin: true
        })
        .get("/invites", async ({ params }) => {
            const invites = await sql<DatabaseSchema.InviteCode[]>`
                SELECT * FROM invite_codes
                WHERE space_id = ${params.spaceId}`;

            return Response.json({
                invites
            } satisfies ApiSchema.Invites);
        }, {
            requireAdmin: true
        })
        .delete("/invite/:inviteCode", async ({ params }) => {
            const [ invite ] = await sql<DatabaseSchema.InviteCode[]>`
                DELETE FROM invite_codes
                WHERE invite_code = ${params.inviteCode}
                RETURNING *`;

            if(!invite) return Response.json({ type: ApiError.INVALID_INVITE }, { status: 404 });
            
            const admins = await getSpaceMembers(params.spaceId, true);
            const clients = getSSEClients(admins);

            for(const client of clients) {
                client.enqueue({
                    event: SSEEvent.REVOKE_INVITE,
                    data: invite
                })
            }
            
            return Response.json({ success: true });
        }, {
            requireAdmin: true,
            params: z.object({
                inviteCode: z.string().trim().nonempty()
            })
        })
    )