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

export function App() {
    const navigate = useNavigate();
    const [ session, setSession ] = useLocalStorageJson("session", ApiSchema.UnencryptedSession);
    const user = useNetworkJsonResource({
        url: "/api/user/me",
        schema: DatabaseSchema.User,
        authorization: session?.token,
        autoFetch: session != null
    });

    // a nonce is used to invalidate the old SSEProvider component, forcing
    // it to remount and call the getter for the sse endpoint again, since it
    // accepts a provider for an sse source, rather than just the sse source
    const [ sseSourceNonce, setSSESourceNonce ] = useState(0);
    const [ sseSource, setSSESource ] = useState<Source>(undefined as unknown as Source);

    useEffect(() => {        
        const sse = new SSE("/sse", {
            headers: { "Authorization": session?.token ?? "" },
            autoReconnect: true,
            reconnectDelay: 2000
        });
        setSSESource(sse);

        return () => {
            sse.close();
            setSSESourceNonce(sseSourceNonce + 1);
        }
    }, [ session ]);

    return <>
        <nav>
            <Link to="/">Home</Link>
            <Link to="/register">Register</Link>
            <Link to="/login">Login</Link>
        </nav>
        <h1 style={{ width: "100%", textAlign: "center" }}>Chatting Platform{user.result && ` (Logged in as ${user.result?.username})`}</h1>
        { sseSource && <SSEProvider key={sseSourceNonce} source={() => sseSource!}>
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
                <Route path="/space/:spaceId" element={<SpaceMessaging user={user.result} session={session} />} />
            </Routes>
        </SSEProvider> }
    </>
}