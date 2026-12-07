import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import * as schema from "./schema"

const connectionString = process.env.DATABASE_URL
if (!connectionString) throw new Error("DATABASE_URL is not configured")

const globalForDb = globalThis as typeof globalThis & { youberPool?: Pool }
const pool = globalForDb.youberPool ?? new Pool({ connectionString, max: 5 })
if (process.env.NODE_ENV !== "production") globalForDb.youberPool = pool

export const db = drizzle(pool, { schema })
