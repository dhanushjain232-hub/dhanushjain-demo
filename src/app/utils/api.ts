const API_BASE = `https://nsqnilbivohwpzgmhwty.supabase.co/functions/v1/server/make-server-b300220a`;

export interface UserRecord {
  id: string;
  username: string;
  institutionName: string;
  createdAt: string;
  lastLogin?: string;
  isLocalFallback?: boolean;
}

export interface LoginResponse {
  isNew: boolean;
  user: UserRecord;
  state?: any;
  isLocalFallback?: boolean;
}

const LOCAL_USERS_KEY = "timetable-local-users-v2";

interface StoredUser {
  id: string;
  username: string;
  institutionName: string;
  createdAt: string;
  lastLogin?: string;
  password: string;
}

function getLocalUsers(): Record<string, StoredUser> {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, StoredUser>) : {};
  } catch {
    return {};
  }
}

function localLoginFallback(
  username: string,
  password: string,
  institutionName: string
): LoginResponse {
  const users = getLocalUsers();
  const key = username.toLowerCase().trim();
  const existing = users[key];

  if (!existing) {
    // Brand-new local user — fresh slate
    const user: UserRecord = {
      id: `local-${Date.now()}`,
      username: username.trim(),
      institutionName: institutionName.trim(),
      createdAt: new Date().toISOString(),
      isLocalFallback: true,
    };
    users[key] = {
      id: user.id,
      username: user.username,
      institutionName: user.institutionName,
      createdAt: user.createdAt,
      password,
    };
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
    return { isNew: true, user, isLocalFallback: true };
  }

  // Existing user — verify password
  if (existing.password !== password) {
    throw new Error("Incorrect password");
  }

  const user: UserRecord = {
    id: existing.id,
    username: existing.username,
    institutionName: institutionName.trim(), // allow updating institution name
    createdAt: existing.createdAt,
    lastLogin: new Date().toISOString(),
    isLocalFallback: true,
  };

  // Restore any previously saved state from localStorage
  const savedState = (() => {
    try {
      const raw = localStorage.getItem(`timetable-state-${user.id}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();

  return { isNew: false, user, state: savedState, isLocalFallback: true };
}

// ─────────────────────────────────────────────────────────────────────────────
// PUBLIC API
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Authenticate or register a user.
 * Tries Supabase first (10 s timeout), falls back to localStorage on any
 * network / timeout failure.
 */
export const loginUser = async (
  username: string,
  password: string,
  institutionName: string
): Promise<LoginResponse> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, institutionName }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      const err = await response.json().catch(() => ({ error: "Login failed" }));
      throw new Error((err as { error?: string }).error || "Login failed");
    }

    return response.json() as Promise<LoginResponse>;
  } catch (err: unknown) {
    clearTimeout(timeoutId);

    const message =
      err instanceof Error ? err.message.toLowerCase() : "";
    const name = err instanceof Error ? err.name : "";

    const isNetworkError =
      name === "AbortError" ||
      message.includes("fetch") ||
      message.includes("network") ||
      message.includes("failed to fetch") ||
      message.includes("load failed");

    if (isNetworkError) {
      console.warn("[Auth] Server unreachable — using localStorage fallback");
      return localLoginFallback(username, password, institutionName);
    }

    // Re-throw auth errors (wrong password, etc.)
    throw err;
  }
};

/** Persist the user's full app state to Supabase (fire-and-forget). */
export const saveUserState = async (userId: string, state: unknown): Promise<void> => {
  if (userId.startsWith("local-")) return; // local-only users skip cloud sync

  try {
    await fetch(`${API_BASE}/user/state`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, state }),
    });
  } catch {
    // Silently fail — localStorage already has the data
  }
};
