import type { Client } from "discord.js";
import { supabase } from "../../db/supabase.js";
import { logDMSent } from "../logger.js";
import { msg_purchaseDetected } from "../sequences.js";
import { sendDM } from "./utils.js";

export async function runPurchaseDetection(client: Client): Promise<void> {
  const { data: undetected } = await supabase
    .from("member_sequences")
    .select("discord_id, username, name_detected")
    .eq("rite_purchased", false)
    .eq("sequence_complete", false);

  if (!undetected?.length) return;

  for (const m of undetected) {
    const { data: linked } = await supabase
      .from("users")
      .select("id")
      .eq("discord_id", m.discord_id)
      .single();

    if (!linked) continue;

    const { data: access } = await supabase
      .from("product_access")
      .select("id")
      .eq("user_id", linked.id)
      .eq("access_granted", true)
      .limit(1);

    if (!access?.length) continue;

    const name = m.name_detected ?? m.username;
    console.error(`[purchaseDetection] Purchase detected → ${m.username}`);

    await supabase
      .from("member_sequences")
      .update({ rite_purchased: true, sequence_stage: 3 })
      .eq("discord_id", m.discord_id);

    await sendDM(client, m.discord_id, msg_purchaseDetected(name));
    await logDMSent(client, m.username, "purchase detected — immediate DM");
  }
}
