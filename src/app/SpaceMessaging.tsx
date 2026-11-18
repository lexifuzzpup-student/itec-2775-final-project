import { DatabaseSchema, type ApiSchema } from "@/schema";
import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useNetworkJsonResource } from "react-zod-networking";

export function SpaceMessaging({ user, session }: { user?: DatabaseSchema.User, session?: ApiSchema.UnencryptedSession }) {
    const navigate = useNavigate();
    const { spaceId } = useParams();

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
        </div>
    )
}