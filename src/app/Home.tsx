import { ApiSchema, type DatabaseSchema } from "@/schema";
import { Link } from "react-router-dom";
import { useNetworkJsonResource } from "react-zod-networking";

export function Home({ user, session }: { user?: DatabaseSchema.User, session?: ApiSchema.UnencryptedSession }) {
    return <div className="modal">
        { user
        ? <>
            <h2>Hello, {user.username}!</h2>
            <div className="action-list" style={{ width: "min(24rem, 100%)", flexWrap: "wrap" }}>
                <Link to="/create-space" className="action">Create a space</Link>
                <Link to="/join-space" className="action">Join a space</Link>
            </div>
        </>
        : <>
            <h2>You are not logged in!</h2>
            <p><Link to="/login">Log in</Link> or <Link to="/register">register</Link> an account</p>
        </>}
    </div>
}