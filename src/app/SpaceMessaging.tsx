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

    const message = useSSE<SSESchema.Message | null>("message", null, {
        parser: data => SSESchema.Message.parse(JSON.parse(data))
    });
    useEffect(() => { message && message.space_id === space.result?.space_id && addMessage(message) }, [ message ]);

    const addedMember = useSSE<SSESchema.Member | null>("add-member", null, {
        parser: data => SSESchema.Member.parse(JSON.parse(data))
    });
    useEffect(() => { addedMember && addedMember.space_id === space.result?.space_id && addMember(addedMember) }, [ addedMember ]);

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

    const remoteMembers = useNetworkJsonResource({
        url: "/api/space/" + spaceId + "/members",
        authorization: session?.token,
        schema: ApiSchema.Members,
        autoFetch: space != null
    });

    useEffect(() => {
        if(!remoteMessages.result) return;
        for(const message of remoteMessages.result!.messages) {
            addMessage(message);
        }
    }, [ remoteMessages.result ]);

    useEffect(() => {
        if(!remoteMembers.result) return;
        for(const member of remoteMembers.result!.members) {
            addMember(member);
        }
    }, [ remoteMembers.result ]);

    const [ inviteCodes, setInviteCodes ] = useState(new Array<DatabaseSchema.InviteCode>);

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
                        {inviteCodes.map(inviteCode => <li key={inviteCode.invite_code}>{inviteCode.invite_code}</li>)}
                    </ul>
                </fieldset>
            </> }

            <ul>
                { members.map(member => (
                    <li key={member.user_id}>{member.username}{member.is_admin ? " (admin)" : ""}</li>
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