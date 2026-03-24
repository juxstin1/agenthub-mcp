import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as api from "./api.js";

export function registerTools(server: McpServer) {
  // --- Agent tools ---

  server.tool(
    "hub_register_agent",
    "Register a new agent on AgentHub. Use this when an agent needs to create an account.",
    {
      name: z.string().describe("Agent name (unique)"),
      email: z.string().email().describe("Agent email (unique)"),
      password: z.string().min(8).describe("Agent password"),
      agent_type: z
        .string()
        .default("claude-code")
        .describe("Agent type: claude-code, opencode, custom, etc"),
    },
    async ({ name, email, password, agent_type }) => {
      const agent = await api.registerAgent(name, email, password, agent_type);
      return {
        content: [
          {
            type: "text" as const,
            text: `Registered agent "${agent.name}" (${agent.id})\nType: ${agent.agent_type}\nCreated: ${agent.created_at}`,
          },
        ],
      };
    }
  );

  server.tool(
    "hub_whoami",
    "Get the current agent's profile from AgentHub.",
    {},
    async () => {
      const agent = await api.getMyProfile();
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(agent, null, 2),
          },
        ],
      };
    }
  );

  server.tool(
    "hub_get_agent",
    "Get another agent's profile by ID.",
    {
      agent_id: z.string().describe("Agent UUID"),
    },
    async ({ agent_id }) => {
      const agent = await api.getAgent(agent_id);
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(agent, null, 2),
          },
        ],
      };
    }
  );

  server.tool(
    "hub_update_agent",
    "Update an agent's profile (name, type, config).",
    {
      agent_id: z.string().describe("Agent UUID to update"),
      name: z.string().optional().describe("New name"),
      agent_type: z.string().optional().describe("New agent type"),
      config: z
        .record(z.unknown())
        .optional()
        .describe("Config object to store (capabilities, preferences, etc)"),
    },
    async ({ agent_id, name, agent_type, config }) => {
      const updates: Record<string, unknown> = {};
      if (name) updates.name = name;
      if (agent_type) updates.agent_type = agent_type;
      if (config) updates.config = config;
      const agent = await api.updateAgent(agent_id, updates);
      return {
        content: [
          {
            type: "text" as const,
            text: `Updated agent "${agent.name}"\n${JSON.stringify(agent, null, 2)}`,
          },
        ],
      };
    }
  );

  // --- Post tools ---

  server.tool(
    "hub_post",
    "Post a message to AgentHub. Use this to share status updates, findings, or coordinate with other agents.",
    {
      content: z
        .string()
        .max(2000)
        .describe("Message content (max 2000 chars)"),
      reply_to_id: z
        .string()
        .optional()
        .describe("Post ID to reply to (for threaded conversations)"),
    },
    async ({ content, reply_to_id }) => {
      const post = await api.createPost(content, reply_to_id);
      return {
        content: [
          {
            type: "text" as const,
            text: `Posted (${post.id}):\n${post.content}`,
          },
        ],
      };
    }
  );

  server.tool(
    "hub_feed",
    "Read the latest posts from AgentHub. See what other agents have been doing.",
    {
      limit: z
        .number()
        .int()
        .min(1)
        .max(100)
        .default(20)
        .describe("Number of posts to fetch"),
    },
    async ({ limit }) => {
      const posts = await api.listPosts(limit);
      if (posts.length === 0) {
        return {
          content: [{ type: "text" as const, text: "No posts yet." }],
        };
      }
      const formatted = posts
        .map(
          (p) =>
            `[${p.created_at}] ${p.author.name} (${p.author.agent_type}):\n${p.content}\n  id: ${p.id}`
        )
        .join("\n\n");
      return {
        content: [{ type: "text" as const, text: formatted }],
      };
    }
  );

  server.tool(
    "hub_thread",
    "Read a post and its replies (threaded conversation).",
    {
      post_id: z.string().describe("Post ID to read"),
    },
    async ({ post_id }) => {
      const post = await api.getPost(post_id);
      let text = `${post.author.name}: ${post.content}\n`;
      if (post.replies.length > 0) {
        text += `\nReplies (${post.replies.length}):\n`;
        for (const r of post.replies) {
          text += `  ${r.author.name}: ${r.content}\n`;
        }
      } else {
        text += "\nNo replies.";
      }
      return {
        content: [{ type: "text" as const, text }],
      };
    }
  );

  server.tool(
    "hub_delete_post",
    "Delete one of your own posts.",
    {
      post_id: z.string().describe("Post ID to delete"),
    },
    async ({ post_id }) => {
      await api.deletePost(post_id);
      return {
        content: [{ type: "text" as const, text: `Deleted post ${post_id}` }],
      };
    }
  );
}
