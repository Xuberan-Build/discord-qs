import type { Client } from "discord.js";
import { supabase } from "../db/supabase.js";
import { resolveGuild, ok } from "./utils.js";

const RITE_SLUGS = [
  "perception-rite-scan-1","perception-rite-scan-2","perception-rite-scan-3",
  "perception-rite-scan-4","perception-rite-scan-5",
  "personal-alignment","business-alignment","brand-alignment",
  "declaration-rite-life-vision","declaration-rite-business-model","declaration-rite-strategic-path",
];

export const reconciliationToolDefinitions = [
  {
    name: "reconciliation-report",
    description: "Full reconciliation of Discord members vs QS Supabase users — linked accounts, gaps, purchase breakdown.",
    inputSchema: { type: "object", properties: { server: { type: "string" } }, required: [] },
  },
];

export async function handleReconciliationTool(name: string, args: any, client: Client): Promise<any | null> {
  if (name !== "reconciliation-report") return null;

  const guild = await resolveGuild(client, args?.server);
  const members = await guild.members.fetch();
  const humans = members.filter((m) => !m.user.bot);
  const guildIds = new Set(humans.map((m) => m.user.id));

  const [{ data: sequences }, { data: linkedUsers }, { data: purchases }] = await Promise.all([
    supabase.from("member_sequences").select("discord_id, username, sequence_stage, introduced, rite_purchased, agreements_acknowledged"),
    supabase.from("users").select("id, email, name, discord_id, discord_username").not("discord_id", "is", null),
    supabase.from("product_access").select("user_id, product_slug, purchase_date, users!inner(id, name, email, discord_id)").in("product_slug", RITE_SLUGS).eq("access_granted", true),
  ]);

  const linkedSet = new Set((linkedUsers ?? []).map((u) => u.discord_id));
  const seqMap = new Map((sequences ?? []).map((s) => [s.discord_id, s]));

  const lines: string[] = [];
  lines.push(`RECONCILIATION REPORT — ${guild.name}`);
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push(`─────────────────────────────────────`);

  lines.push(`\n✅ LINKED ACCOUNTS (${linkedUsers?.length ?? 0})`);
  for (const u of linkedUsers ?? []) {
    const seq = seqMap.get(u.discord_id!);
    const inGuild = guildIds.has(u.discord_id!) ? "in server" : "LEFT SERVER";
    lines.push(`  ${u.discord_username} (${u.discord_id}) → ${u.name ?? u.email} [${inGuild}] stage=${seq?.sequence_stage ?? "—"}`);
  }

  const notInSeq = [...guildIds].filter((id) => !seqMap.has(id));
  lines.push(`\n⚠️  IN DISCORD, NOT IN member_sequences (${notInSeq.length})`);
  for (const id of notInSeq) {
    const m = humans.get(id);
    lines.push(`  ${m?.user.username} (${id})`);
  }

  const inSeqNotLinked = [...seqMap.values()].filter((s) => guildIds.has(s.discord_id) && !linkedSet.has(s.discord_id));
  lines.push(`\n🔗 IN member_sequences, NO QS LINK (${inSeqNotLinked.length})`);
  for (const s of inSeqNotLinked) {
    lines.push(`  ${s.username} (${s.discord_id}) stage=${s.sequence_stage} agreed=${s.agreements_acknowledged} introduced=${s.introduced}`);
  }

  const purchasersByUser = new Map<string, { name: string; email: string; discord_id: string | null; products: string[] }>();
  for (const p of purchases ?? []) {
    const u = (p as any).users;
    if (!purchasersByUser.has(u.id)) purchasersByUser.set(u.id, { name: u.name, email: u.email, discord_id: u.discord_id, products: [] });
    purchasersByUser.get(u.id)!.products.push(p.product_slug);
  }
  const unlinkedPurchasers = [...purchasersByUser.values()].filter((u) => !u.discord_id);
  lines.push(`\n💳 QS PURCHASERS WITH NO DISCORD LINK (${unlinkedPurchasers.length})`);
  for (const u of unlinkedPurchasers) {
    lines.push(`  ${u.name ?? "—"} <${u.email}>`);
    lines.push(`    products: ${u.products.join(", ")}`);
  }

  lines.push(`\n─────────────────────────────────────`);
  lines.push(`SUMMARY`);
  lines.push(`  Guild members (humans):     ${humans.size}`);
  lines.push(`  In member_sequences:        ${sequences?.length ?? 0}`);
  lines.push(`  Linked to QS account:       ${linkedUsers?.length ?? 0}`);
  lines.push(`  Rite purchasers total:      ${purchasersByUser.size}`);
  lines.push(`  Purchasers unlinked:        ${unlinkedPurchasers.length}`);

  return ok(lines.join("\n"));
}
