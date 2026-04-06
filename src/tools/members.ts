// Member management: get-member-ids, sync-discord-members, link-discord-user

import type { Client } from "discord.js";
import { supabase } from "../db/supabase.js";
import { resolveGuild, ok } from "./utils.js";

export const memberToolDefinitions = [
  {
    name: "get-member-ids",
    description: "Fetch all guild members and return a table of Discord ID, username, display name, and join date.",
    inputSchema: { type: "object", properties: { server: { type: "string" } }, required: [] },
  },
  {
    name: "sync-discord-members",
    description: "Pull all current guild members and upsert them into member_sequences. Safe to run multiple times.",
    inputSchema: { type: "object", properties: { server: { type: "string" } }, required: [] },
  },
  {
    name: "link-discord-user",
    description: "Link a Discord user to their QS Supabase account by email.",
    inputSchema: {
      type: "object",
      properties: {
        discord_id: { type: "string" },
        email:      { type: "string" },
      },
      required: ["discord_id", "email"],
    },
  },
];

export async function handleMemberTool(name: string, args: any, client: Client): Promise<any | null> {
  if (name === "get-member-ids") {
    const guild = await resolveGuild(client, args?.server);
    const members = await guild.members.fetch();
    const humans = members
      .filter((m) => !m.user.bot)
      .sort((a, b) => a.displayName.toLowerCase() > b.displayName.toLowerCase() ? 1 : -1);

    const lines = [
      `MEMBER IDs — ${guild.name} (${humans.size} members)\n`,
      `${"DISPLAY NAME".padEnd(28)} ${"USERNAME".padEnd(24)} ${"ID".padEnd(20)} JOINED`,
      "─".repeat(90),
    ];
    for (const m of humans.values()) {
      const joined = m.joinedAt?.toISOString().split("T")[0] ?? "unknown";
      lines.push(`${m.displayName.padEnd(28)} ${m.user.username.padEnd(24)} ${m.user.id.padEnd(20)} ${joined}`);
    }
    return ok(lines.join("\n"));
  }

  if (name === "sync-discord-members") {
    const guild = await resolveGuild(client, args?.server);
    const members = await guild.members.fetch();
    const rows = members.filter((m) => !m.user.bot).map((m) => ({
      discord_id: m.user.id,
      username:   m.user.username,
      joined_at:  m.joinedAt?.toISOString() ?? new Date().toISOString(),
    }));
    const { error } = await supabase
      .from("member_sequences")
      .upsert(rows, { onConflict: "discord_id", ignoreDuplicates: true });
    if (error) throw new Error(`Supabase upsert failed: ${error.message}`);
    return ok(`✅ Synced ${rows.length} Discord members into member_sequences.`);
  }

  if (name === "link-discord-user") {
    const discordId = args?.discord_id as string;
    const email = (args?.email as string).toLowerCase().trim();

    const { data: user, error: lookupErr } = await supabase
      .from("users").select("id, name, email, discord_id").eq("email", email).single();
    if (lookupErr || !user) throw new Error(`No QS account found for email: ${email}`);
    if (user.discord_id && user.discord_id !== discordId)
      throw new Error(`This QS account is already linked to Discord ID ${user.discord_id}.`);

    const { data: existing } = await supabase
      .from("users").select("email").eq("discord_id", discordId).single();
    if (existing && existing.email !== email)
      throw new Error(`Discord ID ${discordId} is already linked to ${existing.email}.`);

    let discordUsername = "unknown";
    try { discordUsername = (await client.users.fetch(discordId)).username; } catch {}

    const { error: updateErr } = await supabase
      .from("users").update({ discord_id: discordId, discord_username: discordUsername }).eq("email", email);
    if (updateErr) throw new Error(`Failed to link: ${updateErr.message}`);

    await supabase.from("member_sequences")
      .update({ name_detected: user.name }).eq("discord_id", discordId);

    return ok(`✅ Linked\nDiscord: ${discordUsername} (${discordId})\nQS account: ${user.name ?? "—"} <${email}>`);
  }

  return null;
}
