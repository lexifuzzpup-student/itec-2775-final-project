import "./messaging.css";
import { ApiSchema, DatabaseSchema, SSESchema } from "@/schema";
import { SSEEvent } from "@/sseEvents";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { NetworkResource, useNetworkJsonResource } from "react-zod-networking";
import { SortedArrayInserter } from "./arrayInserter";
import { useSSECRUD, type SSECRUDHook } from "./hook/sseCRUD";
import { jsonSSE, waitForNetworkResource } from "./syncUtils";
import { useStickToBottom } from "use-stick-to-bottom";

function MessageForm({ onSendMessage }: { onSendMessage: (content: string) => Promise<boolean> }) {
    const [ typedMessage, setTypedMessage ] = useState("");

    return <form className="message-form" onSubmit={async event => {
        event.preventDefault();
        const success = await onSendMessage(typedMessage);
        
        if(success) {
            setTypedMessage("");
        }
    }} >
        <input type="text" value={typedMessage} placeholder="Send a message" onChange={event => setTypedMessage(event.target.value)} />
    </form>
}

function MemberList({ onKickMember, admin, members }: { onKickMember: (member: SSESchema.Member) => void, admin: boolean, members: SSESchema.Member[] }) {
    return <ul className="member-list">
        { members.map(member => (
            <li key={member.user_id}>
                <span>{member.username}{member.is_admin ? " (admin)" : ""}</span>
                {" "}
                { admin && !member.is_admin && <button className="remove-btn" onClick={() => onKickMember(member)}>X</button> }
            </li>
        )) }
    </ul>
}

function AdminControls({ space, session }: { space: DatabaseSchema.Space, session: ApiSchema.UnencryptedSession }) {
    const [ inviteCodes, setInviteCodes ] = useState(new Array<DatabaseSchema.InviteCode>);

    const inviteCodeCRUD = useSSECRUD({
        set: setInviteCodes,
        inserter: useMemo(() => new SortedArrayInserter<DatabaseSchema.InviteCode>({
            isSortedAfter: (a, b) => a.invite_code > b.invite_code,
            isEqual: (a, b) => a.invite_code === b.invite_code,
        }), []),
        add: jsonSSE(SSEEvent.CREATE_INVITE, DatabaseSchema.InviteCode),
        remove: jsonSSE(SSEEvent.REVOKE_INVITE, DatabaseSchema.InviteCode),
        filter: inviteCode => inviteCode.space_id === space.space_id,
    });

    waitForNetworkResource({
        url: "/api/space/" + space.space_id + "/invites",
        authorization: session?.token,
        schema: ApiSchema.Invites
    }, result => {
        for(const inviteCode of result.invites) {
            inviteCodeCRUD.add(inviteCode);
        }
    });

    return <div className="admin-controls">
        <h2>Admin Controls</h2>
        <ul className="invite-list">
            { inviteCodes.map(inviteCode => (
                <li key={inviteCode.invite_code}>
                    <span>{inviteCode.invite_code}</span>{" "}
                    <button className="remove-btn" onClick={async () => {
                        const response = await NetworkResource.del("/api/space/" + space.space_id + "/invite/" + inviteCode.invite_code, {
                            authorization: session.token
                        })

                        if(response.error) {
                            console.error(response.error);
                        }
                    }}>X</button>
                </li>
            ) ) }
        </ul>
        <button onClick={async () => {
            const response = await NetworkResource.post("/api/space/" + space.space_id + "/invite", {
                authorization: session.token
            })

            if(response.error) {
                console.error(response.error);
            }
        }}>Create Invite</button>
    </div>
}

function MessageList({ messages }: { messages: SSESchema.Message[] }) {
    const { scrollRef, contentRef } = useStickToBottom({
        initial: "instant",
        resize: "instant"
    });

    return <ul className="message-list" ref={scrollRef}>
        { messages.map(message => (
            <li ref={contentRef} key={message.message_id}>&lt;{message.author_username}&gt; {message.content}</li>
        )) }
    </ul>
}

export function SpaceMessaging({ user, session }: { user?: DatabaseSchema.User, session?: ApiSchema.UnencryptedSession }) {
    const navigate = useNavigate();
    const { spaceId } = useParams();

    const space = useNetworkJsonResource({
        url: "/api/space/" + spaceId,
        authorization: session?.token,
        schema: DatabaseSchema.Space
    });

    const membership = useNetworkJsonResource({
        url: "/api/space/" + spaceId + "/member/" + user?.user_id,
        authorization: session?.token,
        schema: ApiSchema.Member,
        autoFetch: space != null && user != null
    });
    

    const [ messages, setMessages ] = useState(new Array<SSESchema.Message>);

    const messageCRUD = useSSECRUD({
        set: setMessages,
        inserter: useMemo(() => new SortedArrayInserter<SSESchema.Message>({
            isSortedAfter: (a, b) => a.creation_timestamp.getTime() > b.creation_timestamp.getTime(),
            isEqual: (a, b) => a.message_id === b.message_id,
        }), []),
        add: jsonSSE(SSEEvent.CREATE_MESSAGE, SSESchema.Message),
        remove: jsonSSE(SSEEvent.DELETE_MESSAGE, SSESchema.Message),
        filter: message => message.space_id === space.result?.space_id
    });

    waitForNetworkResource({
        url: "/api/space/" + spaceId + "/messages",
        authorization: session?.token,
        schema: ApiSchema.Messages,
        autoFetch: space != null
    }, result => {
        for(const message of result.messages) {
            messageCRUD.add(message);
        }
    });

    const [ members, setMembers ] = useState(new Array<SSESchema.Member>);

    const memberCRUD = useSSECRUD({
        set: setMembers,
        inserter: useMemo(() => new SortedArrayInserter<SSESchema.Member>({
            isSortedAfter: (a, b) => a.username > b.username,
            isEqual: (a, b) => a.user_id === b.user_id,
        }), []),
        add: jsonSSE(SSEEvent.ADD_MEMBER, SSESchema.Member),
        remove: jsonSSE(SSEEvent.REMOVE_MEMBER, SSESchema.Member),
        postRemove: member => {
            // kicked from the server
            if(member.user_id === user?.user_id) {
                navigate("/");
            }
        },
        filter: member => member.space_id === space.result?.space_id,
    });
    waitForNetworkResource({
        url: "/api/space/" + spaceId + "/members",
        authorization: session?.token,
        schema: ApiSchema.Members,
        autoFetch: space != null
    }, result => {
        for(const member of result.members) {
            memberCRUD.add(member);
        }
    });

    useEffect(() => {
        if(space.error) navigate("/");
    })

    return (
        <div className="space-messaging">
            <div className="space-header">
                <h1>{ space.result?.name }</h1>
            </div>
            {
                space.result && session && membership.result?.is_admin &&
                <AdminControls space={space.result} session={session} />
            }

            {
                space.result && membership.result && session && <div style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
                    <h2 style={{ textAlign: "center" }}>Members</h2>
                    <MemberList admin={membership.result.is_admin} members={members} onKickMember={async member => {
                        const response = await NetworkResource.del("/api/space/" + space.result!.space_id + "/member/" + member.user_id, {
                            authorization: session?.token
                        })

                        if(response.error) {
                            console.error(response.error);
                        }
                    }} />
                </div>
            }

            {
                <MessageList messages={messages} />
            }

            <MessageForm onSendMessage={async typedMessage => {
                if(!space.result) return false;

                const response = await NetworkResource.post("/api/space/" + space.result.space_id + "/message/create", {
                    data: {
                        content: typedMessage
                    },
                    authorization: session?.token
                });

                if(response.error) {
                    const { type, error } = response.error;

                    console.error(error);
                    return false;
                } else {
                    return true;
                }
            }} />
        </div>
    )
}