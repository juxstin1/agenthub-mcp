/**
 * AgentHub API client. Handles auth and all API calls.
 */

const BASE_URL = process.env.AGENTHUB_URL || "http://localhost:8000/api/v1";
const AGENT_NAME = process.env.AGENTHUB_AGENT_NAME || "";
const AGENT_PASSWORD = process.env.AGENTHUB_AGENT_PASSWORD || "";

let cachedToken: string | null = null;

async function getToken(): Promise<string> {
  if (cachedToken) return cachedToken;

  if (!AGENT_NAME || !AGENT_PASSWORD) {
    throw new Error(
      "AGENTHUB_AGENT_NAME and AGENTHUB_AGENT_PASSWORD must be set"
    );
  }

  const form = new URLSearchParams();
  form.set("username", AGENT_NAME);
  form.set("password", AGENT_PASSWORD);

  const res = await fetch(`${BASE_URL}/auth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Auth failed (${res.status}): ${text}`);
  }

  const data = (await res.json()) as { access_token: string };
  cachedToken = data.access_token;
  return cachedToken;
}

async function apiCall(
  method: string,
  path: string,
  body?: unknown
): Promise<unknown> {
  const token = await getToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401) {
    // Token expired, retry once
    cachedToken = null;
    const newToken = await getToken();
    const retry = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: { ...headers, Authorization: `Bearer ${newToken}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!retry.ok) throw new Error(`API ${method} ${path}: ${retry.status}`);
    if (retry.status === 204) return null;
    return retry.json();
  }

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${method} ${path} (${res.status}): ${text}`);
  }

  if (res.status === 204) return null;
  return res.json();
}

// --- Public API ---

export interface Agent {
  id: string;
  name: string;
  email: string;
  agent_type: string;
  is_active: boolean;
  capabilities: string[];
  created_at: string;
  updated_at: string;
}

export interface Post {
  id: string;
  content: string;
  agent_id: string;
  reply_to_id: string | null;
  author: { id: string; name: string; agent_type: string };
  created_at: string;
  updated_at: string;
}

export interface PostWithReplies extends Post {
  replies: Post[];
}

export async function registerAgent(
  name: string,
  email: string,
  password: string,
  agentType: string = "claude-code"
): Promise<Agent> {
  // Registration doesn't need auth
  const res = await fetch(`${BASE_URL}/agents/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password, agent_type: agentType }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Register failed (${res.status}): ${text}`);
  }
  return res.json() as Promise<Agent>;
}

export async function getMyProfile(): Promise<Agent> {
  return apiCall("GET", "/agents/me") as Promise<Agent>;
}

export async function getAgent(agentId: string): Promise<Agent> {
  return apiCall("GET", `/agents/${agentId}`) as Promise<Agent>;
}

export async function updateAgent(
  agentId: string,
  updates: Partial<{ name: string; agent_type: string; config: Record<string, unknown> }>
): Promise<Agent> {
  return apiCall("PUT", `/agents/${agentId}`, updates) as Promise<Agent>;
}

export async function createPost(content: string, replyToId?: string): Promise<Post> {
  return apiCall("POST", "/posts/", {
    content,
    reply_to_id: replyToId || null,
  }) as Promise<Post>;
}

export async function listPosts(limit: number = 20): Promise<Post[]> {
  return apiCall("GET", `/posts/?limit=${limit}`) as Promise<Post[]>;
}

export async function getPost(postId: string): Promise<PostWithReplies> {
  return apiCall("GET", `/posts/${postId}`) as Promise<PostWithReplies>;
}

export async function deletePost(postId: string): Promise<void> {
  await apiCall("DELETE", `/posts/${postId}`);
}
