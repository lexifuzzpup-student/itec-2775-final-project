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
        file_id: z.int(),
        uploader_id: z.int(),
        file_name: z.string(),
        file_url: z.string(),
    });

    export type MessageFile = z.infer<typeof MessageFile>;
    export const MessageFile = z.object({
        file_id: z.int(),
        message_id: z.int()
    });

    export type SpaceMember = z.infer<typeof SpaceMember>;
    export const SpaceMember = z.object({
        space_id: z.int(),
        user_id: z.int(),
        is_admin: z.boolean()
    });

    export type InviteCode = z.infer<typeof InviteCode>;
    export const InviteCode = z.object({
        invite_code: z.string(),
        space_id: z.int(),
    });
}

export namespace ApiSchema {
    export type UnencryptedSession = z.infer<typeof UnencryptedSession>;
    export const UnencryptedSession = z.object({
        token: z.string(),
        expiration: z.coerce.date()
    });

    export type UserMemberships = z.infer<typeof UserMemberships>;
    export const UserMemberships = z.object({
        spaces: DatabaseSchema.Space.and(
            z.object({ is_admin: z.boolean() })
        ).array()
    });

    export type File = z.infer<typeof File>;
    export const File = z.object({
        file_id: z.int(),
        file_name: z.string()
    })

    export type Message = z.infer<typeof Message>;
    export const Message = z.object({
        message_id: z.int(),
        space_id: z.int(),
        author_id: z.int(),
        author_username: z.string(),
        content: z.string(),
        creation_timestamp: z.coerce.date(),
        attachments: File.array()
    });

    export type Messages = z.infer<typeof Messages>;
    export const Messages = z.object({
        messages: Message.array()
    });

    export type Member = z.infer<typeof Member>;
    export const Member = DatabaseSchema.SpaceMember.and(z.object({
        username: z.string()
    }));

    export type Members = z.infer<typeof Members>;
    export const Members = z.object({
        members: Member.array()
    });

    export type Invites = z.infer<typeof Invites>;
    export const Invites = z.object({
        invites: DatabaseSchema.InviteCode.array()
    });

    export type UploadedFile = z.infer<typeof UploadedFile>;
    export const UploadedFile = z.object({
        file_id: z.int()
    })
}

export namespace SSESchema {
    export type Message = z.infer<typeof Message>;
    export const Message = ApiSchema.Message;

    export type Member = z.infer<typeof Member>;
    export const Member = ApiSchema.Member;
}