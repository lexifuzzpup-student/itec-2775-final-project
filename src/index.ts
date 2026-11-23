import Elysia from "elysia";
import api from "./api.ts";
import app from "./app/index.html";
import { connectToDatabase } from "./database.ts";
import sse from "./sse.ts";

await connectToDatabase();
console.log("Connected to PostgreSQL database");

new Elysia()
    .get("/*", app)
    .group("/api", app => app.use(api))
    .use(sse)
    .listen(3000, server => console.log(`Server running at ${server.url}`))