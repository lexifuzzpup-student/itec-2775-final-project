import { Link, Route, Routes, useNavigate } from "react-router-dom"
import { Home } from "./Home"
import { Register } from "./Register"
import { Login } from "./Login"
import { useLocalStorageJson } from "react-zod-localstorage"
import { ApiSchema, DatabaseSchema } from "@/schema"
import { useNetworkJsonResource } from "react-zod-networking"
import { CreateSpace } from "./CreateSpace"
import { SpaceMessaging } from "./SpaceMessaging"
import { SSEProvider } from "react-hooks-sse"
import { useMemo, useState } from "react"
import { SSE } from "sse.js"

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
    
    const sseSource = useMemo(() => {
        setSSESourceNonce(sseSourceNonce + 1);
        return new SSE("/sse", {
            headers: { "Authorization": session?.token ?? "" }
        });
    }, [ session ])

    return <>
        <nav>
            <Link to="/">Home</Link>
            <Link to="/register">Register</Link>
            <Link to="/login">Login</Link>
        </nav>
        <h1 style={{ width: "100%", textAlign: "center" }}>Chatting Platform{user.result && ` (Logged in as ${user.result?.username})`}</h1>
        <SSEProvider key={sseSourceNonce} source={() => sseSource}>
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
        </SSEProvider>
    </>
}