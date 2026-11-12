import z from "zod";

export namespace DatabaseSchema {
    export type Login = z.infer<typeof Login>;
    export const Login = z.object({
        login_id: z.int(),
        user_id: z.int(),
        email: z.string().nullable(),
        password: z.string().nullable()
    });

    export type User = z.infer<typeof User>;
    export const User = z.object({
        user_id: z.int(),
        username: z.string(),
    });

    export type Session = z.infer<typeof Session>;
    export const Session = z.object({
        token: z.string(),
        user_id: z.int(),
        expiration_timestamp: z.date()
    });

    export type Space = z.infer<typeof Space>;
    export const Space = z.object({
        space_id: z.int(),
        name: z.string()
    });

    export type Message = z.infer<typeof Message>;
    export const Message = z.object({
        message_id: z.int(),
        space_id: z.int(),
        author_id: z.int(),
        content: z.string(),
        creation_timestamp: z.date()
    });

    export type File = z.infer<typeof File>;
    export const File = z.object({
        message_id: z.int(),
        space_id: z.int(),
        author_id: z.int(),
        content: z.string(),
        creation_timestamp: z.date()
    });
}

export namespace ApiSchema {
    export type UnencryptedSession = z.infer<typeof UnencryptedSession>;
    export const UnencryptedSession = z.object({
        token: z.string(),
        expiration: z.coerce.date()
    })
}