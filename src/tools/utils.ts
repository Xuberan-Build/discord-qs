import type { Client } from "discord.js";
import type { Guild } from "discord.js";

export async function resolveGuild(client: Client, serverName?: string): Promise<Guild> {
  await client.guilds.fetch();
  const guilds = client.guilds.cache;
  if (guilds.size === 0) throw new Error("Bot is not in any servers");
  if (guilds.size === 1) return guilds.first()!;
  if (!serverName) throw new Error("Multiple servers found — provide a server name");
  const guild = guilds.find(
    (g) => g.name.toLowerCase() === serverName.toLowerCase() || g.id === serverName
  );
  if (!guild) throw new Error(`Server "${serverName}" not found`);
  return guild;
}

export function ok(text: string) {
  return { content: [{ type: "text" as const, text }] };
}

export function err(text: string) {
  return { content: [{ type: "text" as const, text: `❌ Error: ${text}` }], isError: true as const };
}
