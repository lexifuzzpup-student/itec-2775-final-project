import { DatabaseSchema, SSESchema, type ApiSchema } from "@/schema";
import { useEffect, useRef, useState } from "react";
import { useSSE } from "react-hooks-sse";
import { useNavigate, useParams } from "react-router-dom";
import { useNetworkJsonResource } from "react-zod-networking";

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

    return (
        <div className="modal" style={{ margin: "0.5rem", padding: "0.5rem" }}>
            <h2>{ space.result?.name }</h2>

            <ul>
                { messages.map(message => (
                    <li key={message.message_id}>&lt;{message.author_username}&gt; {message.content}</li>
                )) }
            </ul>
        </div>
    )
}