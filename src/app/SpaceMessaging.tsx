import { ApiError } from "@/errors";
import { ApiSchema, DatabaseSchema, SSESchema } from "@/schema";
import { SSEEvent } from "@/sseEvents";
import { useEffect, useMemo, useState } from "react";
import { FormField, FormSubmit, useFormData } from "react-lean-forms";
import { useNavigate, useParams } from "react-router-dom";
import { NetworkResource, useNetworkJsonResource } from "react-zod-networking";
import { SortedArrayInserter } from "./arrayInserter";
import { useSSECRUD } from "./hook/sseCRUD";
import { jsonSSE, waitForNetworkResource } from "./syncUtils";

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

    const [ inviteCodes, setInviteCodes ] = useState(new Array<DatabaseSchema.InviteCode>);

    const inviteCodeCRUD = useSSECRUD({
        set: setInviteCodes,
        inserter: useMemo(() => new SortedArrayInserter<DatabaseSchema.InviteCode>({
            isSortedAfter: (a, b) => a.invite_code > b.invite_code,
            isEqual: (a, b) => a.invite_code === b.invite_code,
        }), []),
        add: jsonSSE(SSEEvent.CREATE_INVITE, DatabaseSchema.InviteCode),
        remove: jsonSSE(SSEEvent.REVOKE_INVITE, DatabaseSchema.InviteCode),
        filter: inviteCode => inviteCode.space_id === space.result?.space_id,
    });

    waitForNetworkResource({
        url: "/api/space/" + spaceId + "/invites",
        authorization: session?.token,
        schema: ApiSchema.Invites,
        autoFetch: space != null && membership.result?.is_admin
    }, result => {
        for(const inviteCode of result.invites) {
            inviteCodeCRUD.add(inviteCode);
        }
    });

    useEffect(() => {
        if(space.error) navigate("/");
    })

    const messageForm = useFormData({
        content: ""
    })

    return (
        <div className="modal" style={{ margin: "0.5rem", padding: "0.5rem" }}>
            <h2>{ space.result?.name }</h2>
            { membership.result?.is_admin && <>
                <fieldset>
                    <legend>Admin Controls</legend>
                    <button onClick={async () => {
                        const response = await NetworkResource.post("/api/space/" + spaceId + "/invite", {
                            authorization: session?.token
                        })

                        if(response.error) {
                            console.error(response.error);
                        } else {
                            const invite = DatabaseSchema.InviteCode.parse(response.content);
                            
                            setInviteCodes(inviteCodes => inviteCodes.concat(invite));
                        }
                    }}>Create Invite</button>
                    <ul>
                        { inviteCodes.map(inviteCode => (
                            <li key={inviteCode.invite_code}>
                                <span>{inviteCode.invite_code}</span>{" "}
                                <button onClick={async () => {
                                    const response = await NetworkResource.del("/api/space/" + spaceId + "/invite/" + inviteCode.invite_code, {
                                        authorization: session?.token
                                    })

                                    if(response.error) {
                                        console.error(response.error);
                                    } else {                                
                                        setInviteCodes(inviteCodes => {
                                            const index = inviteCodes.findIndex(invite => invite.invite_code == inviteCode.invite_code);
                                            if(index === -1) return inviteCodes;

                                            return inviteCodes.toSpliced(index, 1);
                                        });
                                    }
                                }}>X</button>
                            </li>
                        ) ) }
                    </ul>
                </fieldset>
            </> }

            <ul>
                { members.map(member => (
                    <li key={member.user_id}>
                        <span>{member.username}{member.is_admin ? " (admin)" : ""}</span>
                        { membership.result?.is_admin && !member.is_admin && (
                            <button onClick={async () => {
                                const response = await NetworkResource.del("/api/space/" + spaceId + "/member/" + member.user_id, {
                                    authorization: session?.token
                                })

                                if(response.error) {
                                    console.error(response.error);
                                }
                            }}>X</button>
                        )}
                    </li>
                )) }
            </ul>

            <ul>
                { messages.map(message => (
                    <li key={message.message_id}>&lt;{message.author_username}&gt; {message.content}</li>
                )) }
            </ul>

            <form onSubmit={async event => {
                event.preventDefault();
                if(!space.result) return;

                const response = await NetworkResource.post("/api/space/" + space.result.space_id + "/message/create", {
                    data: {
                        content: messageForm.fields.content.value
                    },
                    authorization: session?.token
                });

                if(response.error) {
                    const { type, error } = response.error;

                    if(type === ApiError.VALIDATION) {
                        messageForm.getField(error.path[0])?.setError(error.message ?? "Error");
                    } else {
                        console.error(error);
                    }
                } else {
                    messageForm.resetFields();
                }
            }} >
                <FormField displayName="Message" type="text" field={messageForm.fields.content} />
                <FormSubmit />
            </form>
        </div>
    )
}