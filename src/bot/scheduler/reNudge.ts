import type { Client } from "discord.js";
import { supabase } from "../../db/supabase.js";
import { logDMSent } from "../logger.js";
import { reNudge_noAgreement, reNudge_noIntro, reNudge_noPurchase, reNudge_noResults } from "../sequences.js";
import { sendDM, daysSince } from "./utils.js";
import { TIMING } from "../../config.js";

export async function runReNudge(client: Client): Promise<void> {
  const cutoff = new Date(Date.now() - TIMING.RENUDGE_DAYS * TIMING.DAY_MS).toISOString();

  const { data: members } = await supabase
    .from("member_sequences")
    .select("*")
    .eq("sequence_complete", false)
    .or(`last_message_sent.lt.${cutoff},last_message_sent.is.null`);

  if (!members?.length) return;

  for (const m of members) {
    const name = m.name_detected ?? m.username;
    let message: string | null = null;

    if (!m.agreements_acknowledged && daysSince(m.joined_at) >= 1) {
      message = reNudge_noAgreement(m.username);
    } else if (m.agreements_acknowledged && !m.introduced) {
      message = reNudge_noIntro(m.username);
    } else if (m.introduced && !m.rite_purchased && daysSince(m.intro_timestamp ?? m.joined_at) >= TIMING.STAGE3_TRIGGER) {
      message = reNudge_noPurchase(name);
    } else if (m.rite_purchased && !m.rite_results_posted) {
      message = reNudge_noResults(name);
    }

    if (!message) continue;

    console.error(`[reNudge] → ${m.username}`);
    const sent = await sendDM(client, m.discord_id, message);
    if (sent) await logDMSent(client, m.username, "re-nudge");
  }
}
