import { Link, Route, Routes } from "react-router-dom"
import { Home } from "./Home"
import { Register } from "./Register"
import { Login } from "./Login"
import { useLocalStorageJson } from "react-zod-localstorage"
import { ApiSchema, DatabaseSchema } from "@/schema"
import { useNetworkJsonResource } from "react-zod-networking"
import { CreateSpace } from "./CreateSpace"
import { SpaceMessaging } from "./SpaceMessaging"

export function App() {
    const [ session, setSession ] = useLocalStorageJson("session", ApiSchema.UnencryptedSession);
    const user = useNetworkJsonResource({ url: "/api/user/me", schema: DatabaseSchema.User, authorization: session?.token });

    return <>
        <nav>
            <Link to="/">Home</Link>
            <Link to="/register">Register</Link>
            <Link to="/login">Login</Link>
        </nav>
        <h1 style={{ width: "100%", textAlign: "center" }}>Chatting Platform{user.result && ` (Logged in as ${user.result?.username})`}</h1>
        <Routes>
            <Route path="/" element={<Home user={user.result} session={session} />} />
            <Route path="/register" element={<Register />} />
            <Route path="/login" element={<Login />} />
            <Route path="/create-space" element={<CreateSpace user={user.result} session={session} />} />
            <Route path="/space/:spaceId" element={<SpaceMessaging user={user.result} session={session} />} />
        </Routes>
    </>
}