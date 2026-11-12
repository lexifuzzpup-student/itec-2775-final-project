import { Link, Route, Routes } from "react-router-dom"
import { Home } from "./Home"

export function App() {
    return <>
        <nav>
            <Link to="/">Home</Link>
        </nav>
        <h1 style={{ width: "100%", textAlign: "center" }}>Chatting Platform</h1>
        <Routes>
            <Route path="/" element={<Home />} />
        </Routes>
    </>
}