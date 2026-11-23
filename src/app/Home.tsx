import { ApiSchema, type DatabaseSchema } from "@/schema";
import { Link } from "react-router-dom";
import { useNetworkJsonResource } from "react-zod-networking";

export function Home({ user, session }: { user?: DatabaseSchema.User, session?: ApiSchema.UnencryptedSession }) {
    const memberships = useNetworkJsonResource({
        url: "/api/user/me/memberships",
        schema: ApiSchema.UserMemberships,
        authorization: session?.token,
        autoFetch: session != null
    });

    return (
        <div className="modal" style={{ margin: "0.5rem", padding: "0.5rem" }}>
            <p>Home page</p>
            { user && <>
                <p>Hello, {user.username}!</p>
                <ul>
                    <li><Link to="/create-space">Create a space</Link></li>
                    <li><Link to="/join-space">Join a space</Link></li>
                </ul>

                { memberships.result && <>
                    <p>Open a space</p>
                    <ul>
                        { memberships.result.spaces.map(
                            space => <li key={space.space_id}> <Link to={"/space/" + space.space_id}>{space.name}</Link> </li>
                        ) }
                    </ul>
                </> }
            </> }
        </div>
    )
}