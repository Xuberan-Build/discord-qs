import type { Client } from "discord.js";
import { supabase, updateMemberState, getRitePurchases } from "../../db/supabase.js";
import { logDMSent, logStageChange } from "../logger.js";
import {
  msg2_noIntro, msg2_doctrine,
  msg3_riteCTA, msg3_ritePurchased, msg3_betaHasAccess, msg_betaOffer,
  msg4_noEngagement, msg4_introducedNoPurchase, msg4_purchasedNoResults,
  msg4_purchasedAndPosted, msg4_betaNoMovement, msg4_betaPartialMovement,
  ATL_APPEND,
} from "../sequences.js";
import { sendDM, daysSince } from "./utils.js";
import { TIMING } from "../../config.js";

export async function runDay2(client: Client): Promise<void> {
  const { data: members } = await supabase
    .from("member_sequences")
    .select("*")
    .eq("sequence_stage", 1)
    .eq("sequence_complete", false);

  if (!members?.length) return;

  for (const m of members) {
    if (daysSince(m.intro_timestamp ?? m.joined_at) < TIMING.STAGE2_TRIGGER) continue;

    const name = m.name_detected ?? m.username;
    const message = m.introduced ? msg2_doctrine(name) : msg2_noIntro(m.username);

    console.error(`[stages] Day 2 → ${m.username}`);
    const sent = await sendDM(client, m.discord_id, message);
    if (sent) {
      await updateMemberState(m.discord_id, { sequence_stage: 2 });
      await logDMSent(client, m.username, "Stage 2 — Day 2 doctrine");
      await logStageChange(client, m.username, 1, 2);
    }
  }
}

export async function runDay5(client: Client): Promise<void> {
  const { data: members } = await supabase
    .from("member_sequences")
    .select("*")
    .eq("sequence_stage", 2)
    .eq("sequence_complete", false);

  if (!members?.length) return;

  for (const m of members) {
    const days = daysSince(m.intro_timestamp ?? m.joined_at);
    if (days < TIMING.STAGE3_TRIGGER) continue;

    const name = m.name_detected ?? m.username;
    let message = m.rite_purchased ? msg3_ritePurchased(name) : msg3_riteCTA(name);
    if (m.atl_member) message += ATL_APPEND;

    console.error(`[stages] Day 5 → ${m.username}`);
    const sent = await sendDM(client, m.discord_id, message);
    if (sent) {
      await updateMemberState(m.discord_id, { sequence_stage: 3 });
      await logDMSent(client, m.username, "Stage 3 — Day 5 Rites CTA");
      await logStageChange(client, m.username, 2, 3);
    }
  }

  // Beta offer window: Day 7–9
  const { data: stage3 } = await supabase
    .from("member_sequences")
    .select("*")
    .eq("sequence_stage", 3)
    .eq("sequence_complete", false)
    .eq("rite_purchased", false);

  if (!stage3?.length) return;

  for (const m of stage3) {
    const days = daysSince(m.intro_timestamp ?? m.joined_at);
    if (days < TIMING.BETA_OFFER_START || days >= TIMING.BETA_OFFER_END) continue;

    const name = m.name_detected ?? m.username;
    console.error(`[stages] Beta offer (Day 7) → ${m.username}`);
    await sendDM(client, m.discord_id, msg_betaOffer(name));
  }
}

export async function runDay10(client: Client): Promise<void> {
  const { data: members } = await supabase
    .from("member_sequences")
    .select("*")
    .in("sequence_stage", [2, 3])
    .eq("sequence_complete", false);

  if (!members?.length) return;

  for (const m of members) {
    if (daysSince(m.intro_timestamp ?? m.joined_at) < TIMING.STAGE4_TRIGGER) continue;

    const name = m.name_detected ?? m.username;
    let message: string;

    if (m.rite_purchased) {
      const purchases = await getRitePurchases(m.discord_id);
      const completedCount = purchases.filter((p) => p.completed_at).length;
      message = completedCount === 0
        ? msg4_betaNoMovement(name)
        : msg4_betaPartialMovement(name, completedCount);
    } else if (!m.introduced) {
      message = msg4_noEngagement(m.username);
    } else if (!m.rite_purchased && !m.rite_results_posted) {
      message = msg4_introducedNoPurchase(name);
    } else if (m.rite_purchased && !m.rite_results_posted) {
      message = msg4_purchasedNoResults(name);
    } else {
      message = msg4_purchasedAndPosted(name);
    }

    console.error(`[stages] Day 10 → ${m.username}`);
    const sent = await sendDM(client, m.discord_id, message);
    if (sent) {
      await updateMemberState(m.discord_id, { sequence_stage: 4, sequence_complete: true });
      await logDMSent(client, m.username, "Stage 4 — Day 10 constraint question");
      await logStageChange(client, m.username, m.sequence_stage, 4);
    }
  }
}

export async function runBetaReengagement(client: Client): Promise<void> {
  const { data: members } = await supabase
    .from("member_sequences")
    .select("*")
    .eq("sequence_stage", 3)
    .eq("rite_purchased", true)
    .eq("sequence_complete", false)
    .is("last_message_sent", null);

  if (!members?.length) return;

  for (const m of members) {
    const name = m.name_detected ?? m.username;
    const purchases = await getRitePurchases(m.discord_id);
    const completedCount = purchases.filter((p) => p.completed_at).length;

    const message = completedCount > 0
      ? msg4_betaPartialMovement(name, completedCount)
      : msg3_betaHasAccess(name);

    console.error(`[stages] Beta re-engagement → ${m.username}`);
    const sent = await sendDM(client, m.discord_id, message);
    if (sent) await logDMSent(client, m.username, "Beta re-engagement");
  }
}
