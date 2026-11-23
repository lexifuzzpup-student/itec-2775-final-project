import { ApiError } from "@/errors";
import { DatabaseSchema, SSESchema, type ApiSchema } from "@/schema";
import { useEffect, useRef, useState } from "react";
import { useSSE } from "react-hooks-sse";
import { FormField, FormSubmit, useFormData } from "react-lean-forms";
import { useNavigate, useParams } from "react-router-dom";
import { NetworkResource, useNetworkJsonResource } from "react-zod-networking";

export function SpaceMessaging({ user, session }: { user?: DatabaseSchema.User, session?: ApiSchema.UnencryptedSession }) {
    const navigate = useNavigate();
    const { spaceId } = useParams();

    const message = useSSE<SSESchema.Message | null>("message", null, {
        parser: data => SSESchema.Message.parse(JSON.parse(data))
    });
    const [ messages, setMessages ] = useState(new Array<SSESchema.Message>);

    useEffect(() => {
        if(message) setMessages(messages => messages.concat(message));
    }, [ message ]);

    const space = useNetworkJsonResource({
        url: "/api/space/" + spaceId,
        authorization: session?.token,
        schema: DatabaseSchema.Space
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

            <ul>
                { messages.map(message => (
                    <li key={message.message_id}>&lt;{message.author_username}&gt; {message.content}</li>
                )) }
            </ul>

            <form onSubmit={async event => {
                event.preventDefault();
                if(!space.result) return;

                const response = await NetworkResource.post("/api/message/create", {
                    data: {
                        content: messageForm.fields.content.value,
                        space_id: space.result.space_id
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