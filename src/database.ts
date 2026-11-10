import { runner } from "node-pg-migrate";
import path from "node:path";
import postgres from "postgres";
import { env } from "lightweight-bun-env";

function makeURL() {
    const user = env.orFile.string("POSTGRES_USER");
    const password = env.orFile.stringOptional("POSTGRES_PASSWORD");
    const host = env.orFile.string("POSTGRES_HOST");
    const port = env.orFile.number("POSTGRES_PORT", 5432);
    const db = env.orFile.stringOptional("POSTGRES_DB");

    let url = "postgres://";

    url += encodeURIComponent(user);
    if(password != null) url += ":" + encodeURIComponent(password);
    url += "@" + encodeURIComponent(host);
    url += ":" + encodeURIComponent(port);
    if(db != null) url += "/" + encodeURIComponent(db);

    return url;
}

export const databaseURL = env.orFile.stringOptional("POSTGRES_URL") ?? makeURL();

// create database connection (lazily-executed; connection occurs on first query)
export const sql = postgres(databaseURL);

export async function connectToDatabase() {
    // perform migrations listed in ./migrations/
    await runner({
        databaseUrl: databaseURL,
        dir: path.join(import.meta.dirname, "migrations"),
        migrationsTable: "pgmigrations",
        direction: "up",
        verbose: true
    })

    // Force a connection to the database
    await sql`SELECT 1`;
}