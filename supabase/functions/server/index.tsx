import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.tsx";

const app = new Hono();

// Enable logger
app.use("*", logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Health check endpoint
app.get("/make-server-b300220a/health", (c) => {
  return c.json({ status: "ok" });
});

/**
 * POST /make-server-b300220a/auth/login
 * Body: { username, password, institutionName }
 *
 * - If username not found → creates a new user account, returns { isNew: true, user }
 * - If username found + password matches → returns { isNew: false, user, state }
 * - If username found + password wrong → 401
 */
app.post("/make-server-b300220a/auth/login", async (c) => {
  try {
    const body = await c.req.json();
    const { username, password, institutionName } = body;

    if (!username || !password || !institutionName) {
      return c.json({ error: "username, password and institutionName are required" }, 400);
    }

    const userKey = `user:creds:${username.toLowerCase().trim()}`;
    const existingUser = await kv.get(userKey);

    if (!existingUser) {
      // ── NEW USER ──────────────────────────────────────────────────────────
      const user: Record<string, string> = {
        id: crypto.randomUUID(),
        username: username.trim(),
        password, // NOTE: plain-text for this prototype — hash in production
        institutionName: institutionName.trim(),
        createdAt: new Date().toISOString(),
      };
      await kv.set(userKey, user);
      return c.json({ isNew: true, user });
    }

    // ── EXISTING USER ──────────────────────────────────────────────────────
    if (existingUser.password !== password) {
      return c.json({ error: "Incorrect password" }, 401);
    }

    // Update metadata on every login
    const updatedUser = {
      ...existingUser,
      institutionName: institutionName.trim(),
      lastLogin: new Date().toISOString(),
    };
    await kv.set(userKey, updatedUser);

    // Load their saved app state (may be null for very first session)
    const savedState = await kv.get(`user:state:${existingUser.id}`);

    return c.json({ isNew: false, user: updatedUser, state: savedState ?? null });
  } catch (err) {
    console.error("Login error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

/**
 * POST /make-server-b300220a/user/state
 * Body: { userId, state }
 * Persists the full AppState for a user.
 */
app.post("/make-server-b300220a/user/state", async (c) => {
  try {
    const { userId, state } = await c.req.json();
    if (!userId || state === undefined) {
      return c.json({ error: "userId and state are required" }, 400);
    }
    await kv.set(`user:state:${userId}`, state);
    return c.json({ success: true });
  } catch (err) {
    console.error("Save state error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

/**
 * GET /make-server-b300220a/user/:userId/state
 * Returns the saved AppState for a user.
 */
app.get("/make-server-b300220a/user/:userId/state", async (c) => {
  try {
    const userId = c.req.param("userId");
    const state = await kv.get(`user:state:${userId}`);
    return c.json({ state: state ?? null });
  } catch (err) {
    console.error("Get state error:", err);
    return c.json({ error: "Internal server error" }, 500);
  }
});

Deno.serve(app.fetch);
