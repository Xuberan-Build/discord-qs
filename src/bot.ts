// Standalone bot daemon — runs independently of Claude Desktop
// Managed by launchd: ~/Library/LaunchAgents/com.quantumstrategies.discordbot.plist

import "dotenv/config";
import { createDiscordClient } from "./client.js";
import { registerMemberAdd, registerChannelWatchers, registerDMHandler, registerReactionWatcher } from "./bot/handlers/index.js";
import { startScheduler } from "./bot/scheduler/index.js";

const token = process.env.DISCORD_TOKEN;
if (!token) throw new Error("DISCORD_TOKEN is required");
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)
  throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");

const client = createDiscordClient();

registerMemberAdd(client);
registerChannelWatchers(client);
registerDMHandler(client);
registerReactionWatcher(client);
startScheduler(client);

client.login(token)
  .then(() => console.error(`[bot] Logged in as ${client.user?.tag}`))
  .catch((err) => { console.error("[bot] Login failed:", err); process.exit(1); });
