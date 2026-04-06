// CRM tools — full member profiles and filterable member lists

import type { Client } from "discord.js";
import { supabase, getLinkedQSUser, getRiteCompletion, getBetaStatus } from "../db/supabase.js";
import { resolveGuild, ok } from "./utils.js";

export const crmToolDefinitions = [
  {
    name: "member-profile",
    description: "Full 360° CRM profile for a Discord member: Discord journey, QS account, Rites progress, beta status, purchases, activity log.",
    inputSchema: {
      type: "object",
      properties: {
        discord_id:  { type: "string", description: "Discord user ID" },
        username:    { type: "string", description: "Discord username (alternative lookup)" },
      },
      required: [],
    },
  },
  {
    name: "member-list",
    description: "Filterable CRM list of all members with status summary. Filter by segment: all | hot | atl | high_agency | stalled | beta | no_intro | no_purchase | escalated",
    inputSchema: {
      type: "object",
      properties: {
        filter: {
          type: "string",
          description: "Segment filter: all | hot | atl | high_agency | stalled | beta | no_intro | no_purchase | escalated",
          default: "all",
        },
      },
      required: [],
    },
  },
];

export async function handleCrmTool(name: string, args: any, client: Client): Promise<any | null> {
  if (name === "member-profile") {
    return memberProfile(args, client);
  }
  if (name === "member-list") {
    return memberList(args);
  }
  return null;
}

async function memberProfile(args: any, client: Client): Promise<any> {
  let discordId = args?.discord_id as string | undefined;

  // Resolve by username if no ID
  if (!discordId && args?.username) {
    const { data } = await supabase
      .from("member_sequences")
      .select("discord_id")
      .ilike("username", args.username)
      .single();
    discordId = data?.discord_id;
  }

  if (!discordId) throw new Error("Provide discord_id or username");

  const [seq, qsUser, riteCompletion, betaStatus, activity] = await Promise.all([
    supabase.from("member_sequences").select("*").eq("discord_id", discordId).single().then((r) => r.data),
    getLinkedQSUser(discordId),
    getRiteCompletion(discordId),
    getBetaStatus(discordId),
    supabase.from("discord_activity").select("event_type, event_data, sequence_stage, created_at")
      .eq("discord_id", discordId).order("created_at", { ascending: false }).limit(20).then((r) => r.data ?? []),
  ]);

  let access: any[] = [];
  if (qsUser) {
    const { data } = await supabase
      .from("product_access")
      .select("product_slug, access_granted, purchase_source, purchase_date")
      .eq("user_id", qsUser.id)
      .eq("access_granted", true);
    access = data ?? [];
  }

  const lines: string[] = [];
  const name = seq?.name_detected ?? seq?.username ?? discordId;

  lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  lines.push(`MEMBER PROFILE — ${name}`);
  lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);

  // Discord identity
  lines.push(`\n● DISCORD`);
  lines.push(`  ID:       ${discordId}`);
  lines.push(`  Username: ${seq?.username ?? "—"}`);
  lines.push(`  Joined:   ${seq?.joined_at?.split("T")[0] ?? "—"}`);
  lines.push(`  ATL:      ${seq?.atl_member ? "yes" : "no"}`);

  // QS account
  lines.push(`\n● QS ACCOUNT`);
  if (qsUser) {
    lines.push(`  Name:     ${qsUser.name ?? "—"}`);
    lines.push(`  Email:    ${(qsUser as any).email ?? "—"}`);
    lines.push(`  ID:       ${(qsUser as any).id}`);
  } else {
    lines.push(`  Not linked to a QS account`);
  }

  // Sequence state
  lines.push(`\n● DISCORD JOURNEY`);
  lines.push(`  Stage:          ${seq?.sequence_stage ?? "—"}`);
  lines.push(`  Complete:       ${seq?.sequence_complete ? "yes" : "no"}`);
  lines.push(`  Agreed:         ${seq?.agreements_acknowledged ? `yes (${seq?.agreements_timestamp?.split("T")[0]})` : "no"}`);
  lines.push(`  Introduced:     ${seq?.introduced ? `yes (${seq?.intro_timestamp?.split("T")[0]})` : "no"}`);
  lines.push(`  Doctrine:       ${seq?.doctrine_engaged ? "read" : "not read"}`);
  lines.push(`  Purchased:      ${seq?.rite_purchased ? "yes" : "no"}`);
  lines.push(`  Results posted: ${seq?.rite_results_posted ? "yes" : "no"}`);
  lines.push(`  Last DM:        ${seq?.last_message_sent?.split("T")[0] ?? "never"}`);
  if (seq?.hesitation_type) lines.push(`  Hesitation:     ${seq.hesitation_type}`);
  if (seq?.escalate_to_austin) lines.push(`  ⚡ ESCALATED:  ${seq.escalation_reason ?? "yes"}`);

  // Rites progress (from product_sessions — ground truth)
  lines.push(`\n● RITES PROGRESS`);
  if (riteCompletion.length) {
    for (const r of riteCompletion) {
      const status = r.completedAt ? `✅ done (${r.completedAt.split("T")[0]})` : `${r.pct}% complete`;
      lines.push(`  ${r.slug}: ${status}`);
    }
  } else {
    lines.push(`  No sessions started`);
  }

  // Beta status
  if (betaStatus) {
    lines.push(`\n● BETA PROGRAM`);
    lines.push(`  Status:      ${betaStatus.status}`);
    lines.push(`  Current rite: ${betaStatus.current_rite}`);
    lines.push(`  Completion:  ${betaStatus.total_completion_percentage}%`);
    lines.push(`  Perception:  ${betaStatus.perception_completed_count} completed`);
    lines.push(`  Orientation: ${betaStatus.orientation_completed_count} completed`);
    lines.push(`  Declaration: ${betaStatus.declaration_completed_count} completed`);
    if (betaStatus.conversion_decision) lines.push(`  Conversion:  ${betaStatus.conversion_decision}`);
  }

  // Product access
  if (access.length) {
    lines.push(`\n● PRODUCT ACCESS`);
    for (const a of access) {
      lines.push(`  ${a.product_slug} (${a.purchase_source ?? "purchased"} — ${a.purchase_date?.split("T")[0] ?? "—"})`);
    }
  }

  // Intro content
  if (seq?.intro_content) {
    lines.push(`\n● INTRO (verbatim)`);
    lines.push(`  "${seq.intro_content.slice(0, 300)}${seq.intro_content.length > 300 ? "..." : ""}"`);
  }

  // Recent activity log
  if (activity.length) {
    lines.push(`\n● ACTIVITY LOG (recent 20)`);
    for (const a of activity) {
      const date = new Date(a.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" });
      const extra = a.event_data && Object.keys(a.event_data).length ? ` — ${JSON.stringify(a.event_data).slice(0, 60)}` : "";
      lines.push(`  ${date}  ${a.event_type}${extra}`);
    }
  }

  lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  return ok(lines.join("\n"));
}

async function memberList(args: any): Promise<any> {
  const filter = (args?.filter as string) ?? "all";

  let query = supabase.from("member_sequences").select("*");

  switch (filter) {
    case "hot":         query = query.eq("introduced", true).eq("rite_purchased", false).eq("sequence_complete", false); break;
    case "atl":         query = query.eq("atl_member", true); break;
    case "high_agency": query = query.eq("hesitation_type", "high_agency"); break;
    case "stalled":     query = query.eq("sequence_complete", false).eq("introduced", false); break;
    case "beta":        query = query.eq("rite_purchased", true).eq("rite_results_posted", false); break;
    case "no_intro":    query = query.eq("introduced", false).eq("sequence_complete", false); break;
    case "no_purchase": query = query.eq("rite_purchased", false).eq("introduced", true); break;
    case "escalated":   query = query.eq("escalate_to_austin", true); break;
  }

  const { data: members, error } = await query.order("joined_at", { ascending: false });
  if (error) throw new Error(error.message);
  if (!members?.length) return ok(`No members match filter: ${filter}`);

  const lines: string[] = [];
  lines.push(`MEMBER LIST — ${filter.toUpperCase()} (${members.length})`);
  lines.push(`${"NAME".padEnd(20)} ${"USERNAME".padEnd(22)} ${"STAGE".padEnd(7)} ${"AGRD".padEnd(6)} ${"INTRO".padEnd(6)} ${"PURCH".padEnd(6)} ${"RSLT".padEnd(6)} ${"ESC".padEnd(5)} ATL`);
  lines.push("─".repeat(100));

  for (const m of members) {
    const name = (m.name_detected ?? m.username ?? "").slice(0, 19).padEnd(20);
    const user = (m.username ?? "").slice(0, 21).padEnd(22);
    const stage  = String(m.sequence_stage ?? "?").padEnd(7);
    const agrd   = (m.agreements_acknowledged ? "✓" : "·").padEnd(6);
    const intro  = (m.introduced ? "✓" : "·").padEnd(6);
    const purch  = (m.rite_purchased ? "✓" : "·").padEnd(6);
    const rslt   = (m.rite_results_posted ? "✓" : "·").padEnd(6);
    const esc    = (m.escalate_to_austin ? "🔴" : "·").padEnd(5);
    const atl    = m.atl_member ? "ATL" : "";
    lines.push(`${name} ${user} ${stage} ${agrd} ${intro} ${purch} ${rslt} ${esc} ${atl}`);
  }

  const summary = [
    `\nSUMMARY`,
    `  Agreed:    ${members.filter((m) => m.agreements_acknowledged).length}/${members.length}`,
    `  Introduced: ${members.filter((m) => m.introduced).length}/${members.length}`,
    `  Purchased: ${members.filter((m) => m.rite_purchased).length}/${members.length}`,
    `  Results:   ${members.filter((m) => m.rite_results_posted).length}/${members.length}`,
    `  Escalated: ${members.filter((m) => m.escalate_to_austin).length}/${members.length}`,
    `  ATL:       ${members.filter((m) => m.atl_member).length}/${members.length}`,
  ];
  lines.push(...summary);

  return ok(lines.join("\n"));
}
