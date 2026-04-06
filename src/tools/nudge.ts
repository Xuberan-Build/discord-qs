import type { Client } from "discord.js";
import { supabase } from "../db/supabase.js";
import { msg2_noIntro } from "../bot/sequences.js";
import { resolveGuild, ok } from "./utils.js";

export const nudgeToolDefinitions = [
  {
    name: "send-direct-message",
    description: "Send a DM to a specific Discord user by ID",
    inputSchema: {
      type: "object",
      properties: {
        discord_id: { type: "string" },
        message:    { type: "string" },
      },
      required: ["discord_id", "message"],
    },
  },
  {
    name: "nudge-unactivated",
    description: "Send the intro nudge DM to all members who haven't introduced themselves. Optionally target specific Discord IDs.",
    inputSchema: {
      type: "object",
      properties: {
        discord_ids: { type: "array", items: { type: "string" }, description: "Optional target list. Omit to hit all unintroduced members." },
        dry_run:     { type: "boolean", description: "List targets without sending." },
      },
      required: [],
    },
  },
];

export async function handleNudgeTool(name: string, args: any, client: Client): Promise<any | null> {
  if (name === "send-direct-message") {
    const user = await client.users.fetch(args?.discord_id as string);
    await user.send(args?.message as string);
    return ok(`✅ DM sent to ${user.username} (${args?.discord_id})`);
  }

  if (name === "nudge-unactivated") {
    const targetIds = args?.discord_ids as string[] | undefined;
    const dryRun = args?.dry_run as boolean | undefined;

    // Ensure targets are in member_sequences
    if (targetIds?.length) {
      const guild = await resolveGuild(client);
      const guildMembers = await guild.members.fetch();
      const rows = targetIds
        .map((id) => guildMembers.get(id))
        .filter(Boolean)
        .map((m) => ({
          discord_id: m!.user.id,
          username:   m!.user.username,
          joined_at:  m!.joinedAt?.toISOString() ?? new Date().toISOString(),
        }));
      if (rows.length) {
        await supabase.from("member_sequences").upsert(rows, { onConflict: "discord_id", ignoreDuplicates: true });
      }
    }

    let query = supabase
      .from("member_sequences")
      .select("discord_id, username, sequence_stage, introduced")
      .eq("introduced", false)
      .eq("sequence_complete", false);

    if (targetIds?.length) query = query.in("discord_id", targetIds);

    const { data: targets, error } = await query;
    if (error) throw new Error(error.message);
    if (!targets?.length) return ok("No unintroduced members found.");

    if (dryRun) {
      const list = targets.map((m) => `  ${m.username} (${m.discord_id}) stage=${m.sequence_stage}`).join("\n");
      return ok(`Dry run — would message ${targets.length} members:\n${list}`);
    }

    const results: string[] = [];
    for (const m of targets) {
      try {
        const user = await client.users.fetch(m.discord_id);
        await user.send(msg2_noIntro(m.username));
        await supabase.from("member_sequences").update({
          sequence_stage:    Math.max(m.sequence_stage ?? 1, 2),
          last_message_sent: new Date().toISOString(),
        }).eq("discord_id", m.discord_id);
        results.push(`  ✅ ${m.username}`);
      } catch (err) {
        results.push(`  ❌ ${m.username} — ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    return ok(`Nudge sent to ${results.filter((r) => r.includes("✅")).length}/${targets.length} members:\n${results.join("\n")}`);
  }

  return null;
}
