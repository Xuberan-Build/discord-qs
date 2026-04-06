// Moderator notification engine

import type { Client, TextChannel } from "discord.js";
import type { MemberState } from "../db/types.js";
import type { EscalationSignal } from "./detection.js";
import { CHANNELS } from "../config.js";

export async function notifyModerator(
  client: Client,
  guildId: string,
  member: MemberState,
  replyText: string,
  signal: EscalationSignal
): Promise<void> {
  if (!signal.shouldEscalate) return;

  try {
    const guild = await client.guilds.fetch(guildId);
    await guild.channels.fetch();
    const channel = guild.channels.cache.find(
      (c) => c.name === CHANNELS.MODERATOR
    ) as TextChannel | undefined;

    if (!channel) {
      console.error(`[escalation] #${CHANNELS.MODERATOR} not found`);
      return;
    }

    const name = member.name_detected ?? member.username;
    const priorityTag = signal.priority === 'high' ? '🔴 HIGH' : signal.priority === 'medium' ? '🟡 MEDIUM' : '⚪ LOW';

    const message = `**MEMBER SIGNAL ${priorityTag} — ${member.username}**

**Stage:** ${member.sequence_stage}
**Pattern:** ${member.hesitation_type ?? "undetected"}
**Message:**
> ${replyText.slice(0, 500)}${replyText.length > 500 ? "..." : ""}

**Profile:**
- Introduced: ${member.introduced ? "yes" : "no"}
- Doctrine engaged: ${member.doctrine_engaged ? "yes" : "no"}
- Rite purchased: ${member.rite_purchased ? "yes" : "no"}
- Results posted: ${member.rite_results_posted ? "yes" : "no"}
- ATL member: ${member.atl_member ? "yes" : "no"}

**Reason:** ${signal.reason}

**Recommended action:** ${getRecommendedAction(member, signal)}`;

    await channel.send(message);
  } catch (err) {
    console.error("[escalation] Failed to notify moderator:", err);
  }
}

function getRecommendedAction(member: MemberState, signal: EscalationSignal): string {
  if (signal.reason?.includes("partnership") || signal.reason?.includes("cohort")) {
    return "Personal reply from Austin — cohort conversation";
  }
  if (signal.reason?.includes("revenue") || member.hesitation_type === "high_agency") {
    return "Personal reply from Austin — fast-track to Rites → cohort";
  }
  if (member.atl_member) {
    return "Dinner party invite flow";
  }
  if (member.hesitation_type === "skepticism") {
    return "Personal reply — direct challenge, don't soften";
  }
  if (member.hesitation_type === "overwhelm") {
    return "Rites CTA — one product, one outcome";
  }
  return "Monitor — no action required yet";
}
