// MCP server entry point — spawned by Claude Desktop for tool access
// Bot layer runs alongside so tools can interact with live Discord state

import "dotenv/config";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createDiscordClient } from "./client.js";
import { registerMemberAdd, registerChannelWatchers, registerDMHandler, registerReactionWatcher } from "./bot/handlers/index.js";
import { startScheduler } from "./bot/scheduler/index.js";
import { registerAllTools } from "./tools/index.js";

const token = process.env.DISCORD_TOKEN;
if (!token) throw new Error("DISCORD_TOKEN is required");
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)
  throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");

const client = createDiscordClient();
const server = new Server(
  { name: "discord-mcp-server", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

async function main() {
  // MCP transport first so Claude Desktop can attach immediately
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Discord MCP server running");

  // Register tools and bot layer
  registerAllTools(server, client);
  registerMemberAdd(client);
  registerChannelWatchers(client);
  registerDMHandler(client);
  registerReactionWatcher(client);
  startScheduler(client);

  client.login(token!)
    .then(() => console.error("[mcp] Discord bot logged in as", client.user?.tag))
    .catch((err) => console.error("[mcp] Discord login failed:", err));
}

main().catch((err) => { console.error("Fatal:", err); process.exit(1); });
