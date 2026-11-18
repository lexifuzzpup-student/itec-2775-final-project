import type { ApiSchema, DatabaseSchema } from "@/schema";
import { Link } from "react-router-dom";

export function Home({ user, session }: { user?: DatabaseSchema.User, session?: ApiSchema.UnencryptedSession }) {
    return (
        <div className="modal" style={{ margin: "0.5rem", padding: "0.5rem" }}>
            <p>Home page</p>
            { user && <>
                <p>Hello, {user.username}!</p>
                <ul>
                    <li><Link to="/create-space">Create a space</Link></li>
                </ul>
            </> }
        </div>
    )
}