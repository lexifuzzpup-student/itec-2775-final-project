import { Link, Route, Routes } from "react-router-dom"
import { Home } from "./Home"
import { Register } from "./Register"
import { Login } from "./Login"

export function App() {
    return <>
        <nav>
            <Link to="/">Home</Link>
            <Link to="/register">Register</Link>
            <Link to="/login">Login</Link>
        </nav>
        <h1 style={{ width: "100%", textAlign: "center" }}>Chatting Platform</h1>
        <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/register" element={<Register />} />
            <Route path="/login" element={<Login />} />
        </Routes>
    </>
}