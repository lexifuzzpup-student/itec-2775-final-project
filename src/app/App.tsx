import { ApiSchema, DatabaseSchema } from "@/schema"
import { useEffect, useState } from "react"
import { SSEProvider, type Source } from "react-hooks-sse"
import { Link, Route, Routes, useNavigate } from "react-router-dom"
import { useLocalStorageJson } from "react-zod-localstorage"
import { useNetworkJsonResource } from "react-zod-networking"
import { SSE } from "sse.js"
import { CreateSpace } from "./CreateSpace"
import { Home } from "./Home"
import { Login } from "./Login"
import { Register } from "./Register"
import { SpaceMessaging } from "./SpaceMessaging"
import { JoinSpace } from "./JoinSpace"

export function App() {
    const navigate = useNavigate();
    const [ session, setSession ] = useLocalStorageJson("session", ApiSchema.UnencryptedSession);
    
    const user = useNetworkJsonResource({
        url: "/api/user/me",
        schema: DatabaseSchema.User,
        authorization: session?.token,
        autoFetch: session != null
    });

    const memberships = useNetworkJsonResource({
        url: "/api/user/me/memberships",
        schema: ApiSchema.UserMemberships,
        authorization: session?.token,
        autoFetch: user.result != null
    });

    // a nonce is used to invalidate the old SSEProvider component, forcing
    // it to remount and call the getter for the sse endpoint again, since it
    // accepts a provider for an sse source, rather than just the sse source
    const [ sseSourceNonce, setSSESourceNonce ] = useState(0);
    useEffect(() => () => setSSESourceNonce(sseSourceNonce + 1), [ session ]);

    return <>
        <nav>
            <Link to="/">Home</Link>

            { memberships.result && <>
                <div className="space-list">
                    <h3>Spaces</h3>
                    { memberships.result.spaces.map(
                        space => <Link key={space.space_id} className="space" to={"/space/" + space.space_id}>{space.name}</Link>
                    ) }
                </div>
            </> }

            <div className="spacer"></div>
            { !user.loading && <div className="account-status">
                {
                    user.result
                    ? <>
                        <button onClick={() => {
                            setSession(undefined);
                            user.fetch();
                            memberships.fetch();
                        }}>Log out</button>
                        {" "}
                        <span>Logged in as {user.result.username}</span>
                    </>
                    : <>
                        <span>You are not logged in</span>
                        {" "}
                        <Link to="/login">Log in</Link>
                    </>
                }
            </div> }
        </nav>
        <SSEProvider key={sseSourceNonce} source={() => {
            return new SSE("/sse", {
                headers: { "Authorization": session?.token ?? "" },
                autoReconnect: true,
                reconnectDelay: 2000
            });
        }}>
            <Routes>
                <Route path="/" element={<Home user={user.result} session={session} />} />
                <Route path="/register" element={
                    <Register onRegistered={session => {
                        setSession(session);
                        navigate("/");
                    }} />
                } />
                <Route path="/login" element={
                    <Login onLoggedIn={session => {
                        setSession(session);
                        navigate("/");
                    }} />
                } />
                <Route path="/create-space" element={<CreateSpace user={user.result} session={session} />} />
                <Route path="/join-space" element={<JoinSpace user={user.result} session={session} />} />
                <Route path="/space/:spaceId" element={<SpaceMessaging user={user.result} session={session} />} />
            </Routes>
        </SSEProvider>
    </>
}