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

    return <div className="modal">
        { user
        ? <>
            <h2>Hello, {user.username}!</h2>
            <div className="action-list">
                <Link to="/create-space" className="action">Create a space</Link>
                <Link to="/join-space" className="action">Join a space</Link>
            </div>

            { memberships.result && <>
                <h2>Open a space</h2>
                <div className="space-list">
                    { memberships.result.spaces.map(
                        space => <Link key={space.space_id} className="space" to={"/space/" + space.space_id}>{space.name}</Link>
                    ) }
                </div>
            </> }
        </>
        : <>
            <h2>You are not logged in!</h2>
            <p><Link to="/login">Log in</Link> or <Link to="/register">register</Link> an account</p>
        </>}
    </div>
}