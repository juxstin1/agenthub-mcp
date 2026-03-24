import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerTools } from "./tools.js";

export const server = new McpServer({
  name: "@mcp-servers/agenthub",
  version: "0.1.0",
});

registerTools(server);
