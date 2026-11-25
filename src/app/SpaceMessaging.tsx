import { ApiError } from "@/errors";
import { ApiSchema, DatabaseSchema, SSESchema } from "@/schema";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSSE } from "react-hooks-sse";
import { FormField, FormSubmit, useFormData } from "react-lean-forms";
import { useNavigate, useParams } from "react-router-dom";
import { NetworkResource, useNetworkJsonResource } from "react-zod-networking";

export function SpaceMessaging({ user, session }: { user?: DatabaseSchema.User, session?: ApiSchema.UnencryptedSession }) {
    const navigate = useNavigate();
    const { spaceId } = useParams();

    const [ messages, setMessages ] = useState(new Array<SSESchema.Message>);
    const [ members, setMembers ] = useState(new Array<SSESchema.Member>);
    const [ inviteCodes, setInviteCodes ] = useState(new Array<DatabaseSchema.InviteCode>);

    const addMessage = useCallback((message: SSESchema.Message) => {
        setMessages(messages => {
            const index = messages.findIndex(otherMessage =>
                otherMessage.creation_timestamp.getTime() > message.creation_timestamp.getTime());

            if(index === 0) return [message].concat(messages);
            if(index === -1) return messages.concat(message);
            else return messages.toSpliced(index, 0, message);
        })
    }, []);

    const addMember = useCallback((member: ApiSchema.Member) => {
        setMembers(members => {
            const index = members.findIndex(otherMember => otherMember.username > member.username);

            if(index === 0) return [member].concat(members);
            if(index === -1) return members.concat(member);
            else return members.toSpliced(index, 0, member);
        })
    }, []);

    const removeMember = useCallback((member: ApiSchema.Member) => {
        setMembers(members => {
            const index = members.findIndex(otherMember => otherMember.user_id === member.user_id);
            
            if(index === -1) return members;
            return members.toSpliced(index, 1);
        })
    }, []);

    const message = useSSE<SSESchema.Message | null>("message", null, {
        parser: data => SSESchema.Message.parse(JSON.parse(data))
    });
    useEffect(() => { message && message.space_id === space.result?.space_id && addMessage(message) }, [ message ]);

    const addedMember = useSSE<SSESchema.Member | null>("add-member", null, {
        parser: data => SSESchema.Member.parse(JSON.parse(data))
    });
    useEffect(() => { addedMember && addedMember.space_id === space.result?.space_id && addMember(addedMember) }, [ addedMember ]);

    const removedMember = useSSE<SSESchema.Member | null>("remove-member", null, {
        parser: data => SSESchema.Member.parse(JSON.parse(data))
    });
    useEffect(() => { removedMember && removedMember.space_id === space.result?.space_id && removeMember(removedMember) }, [ removedMember ]);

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

    const remoteMessages = useNetworkJsonResource({
        url: "/api/space/" + spaceId + "/messages",
        authorization: session?.token,
        schema: ApiSchema.Messages,
        autoFetch: space != null
    });

    useEffect(() => {
        if(!remoteMessages.result) return;
        for(const message of remoteMessages.result!.messages) {
            addMessage(message);
        }
    }, [ remoteMessages.result ]);

    const remoteMembers = useNetworkJsonResource({
        url: "/api/space/" + spaceId + "/members",
        authorization: session?.token,
        schema: ApiSchema.Members,
        autoFetch: space != null
    });

    useEffect(() => {
        if(!remoteMembers.result) return;
        for(const member of remoteMembers.result!.members) {
            addMember(member);
        }
    }, [ remoteMembers.result ]);

    const remoteInviteCodes = useNetworkJsonResource({
        url: "/api/space/" + spaceId + "/invites",
        authorization: session?.token,
        schema: ApiSchema.Invites,
        autoFetch: space != null && membership.result?.is_admin
    });

    useEffect(() => {
        if(!remoteInviteCodes.result) return;
        for(const inviteCode of remoteInviteCodes.result!.invites) {
            setInviteCodes(invites => invites.concat(inviteCode));
        }
    }, [ remoteInviteCodes.result ]);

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
                                } else {
                                    removeMember(member);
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