import type { Client, Message } from "discord.js";
import { getMemberState, updateMemberState, logActivity } from "../../db/supabase.js";
import { analyzeIntro } from "../detection.js";
import { notifyModerator } from "../escalation.js";
import { msg1b_intro, msg_ritesPosted, ATL_APPEND } from "../sequences.js";
import { logDMSent } from "../logger.js";
import { CHANNELS, ROLES } from "../../config.js";

export function registerChannelWatchers(client: Client): void {
  client.on("messageCreate", async (message: Message) => {
    if (message.author.bot) return;
    if (!message.guild) return;

    const channelName = (message.channel as any).name as string;

    if (channelName === CHANNELS.AGREEMENTS) { await handleAgreementPost(client, message); return; }
    if (channelName === CHANNELS.INTRODUCTIONS) { await handleIntroPost(client, message); return; }
    if (channelName === CHANNELS.RITES) { await handleRitesPost(message); return; }
  });
}

async function handleAgreementPost(client: Client, message: Message): Promise<void> {
  const lower = message.content.toLowerCase();
  if (!lower.includes("agree")) return;

  const state = await getMemberState(message.author.id);
  if (state?.agreements_acknowledged) return;

  const nameMatch = message.content.match(/I\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+agree/i);
  const detectedName = nameMatch ? nameMatch[1] : null;

  await updateMemberState(message.author.id, {
    agreements_acknowledged: true,
    agreements_timestamp: new Date().toISOString(),
    role: ROLES.INITIATE,
    name_detected: detectedName ?? state?.name_detected ?? null,
    sequence_stage: Math.max(state?.sequence_stage ?? 0, 1),
  });

  try {
    const guild = message.guild!;
    await guild.roles.fetch();
    const role = guild.roles.cache.find((r) => r.name === ROLES.INITIATE);
    if (role) await message.member?.roles.add(role);
  } catch (err) {
    console.error("[channelWatcher] Failed to assign Initiate role:", err);
  }

  const name = detectedName ?? message.author.username;
  const dm = `${name} — confirmed. You're an Initiate.

Next: go to #doctrine.
Read Law 1 and Law 10. React ✅ when done.

Then introduce yourself in #introductions.
Who you are, what you're building, where you're headed.

— Austin`;

  try {
    await message.author.send(dm);
    await updateMemberState(message.author.id, { last_message_sent: new Date().toISOString() });
    await logActivity(message.author.id, "agreed", { method: "text" }, 1);
    await logDMSent(client, message.author.username, "agreements text — Initiate confirmed");
  } catch (err) {
    console.error("[channelWatcher] Failed to DM after agreement:", err);
  }
}

async function handleIntroPost(client: Client, message: Message): Promise<void> {
  const state = await getMemberState(message.author.id);
  if (state?.introduced) return;

  const analysis = analyzeIntro(message.content);

  await updateMemberState(message.author.id, {
    introduced: true,
    intro_content: message.content.slice(0, 2000),
    intro_timestamp: new Date().toISOString(),
    keywords_detected: analysis.keywords,
    atl_member: analysis.atl || (state?.atl_member ?? false),
    engaged: true,
    name_detected: state?.name_detected ?? null,
  });

  const name = state?.name_detected ?? message.author.username;
  let response = msg1b_intro(name, {
    project: analysis.projectHint ?? undefined,
    domain: analysis.domainHint ?? undefined,
    vague: analysis.keywords.length === 0,
  });

  if (analysis.atl) response += ATL_APPEND;

  try {
    await message.author.send(response);
    await updateMemberState(message.author.id, { last_message_sent: new Date().toISOString() });
    await logActivity(message.author.id, "introduced", { atl: analysis.atl, high_agency: analysis.highAgency, keywords: analysis.keywords }, 1);
    await logDMSent(client, message.author.username, "Stage 1B — intro ack");
  } catch (err) {
    console.error("[channelWatcher] Failed to DM intro ack:", err);
  }

  if (analysis.highAgency) {
    const updatedState = await getMemberState(message.author.id);
    if (updatedState) {
      await notifyModerator(client, message.guild!.id, updatedState, message.content, {
        shouldEscalate: true,
        priority: "high",
        reason: "high_agency signals in intro post",
      });
      await updateMemberState(message.author.id, {
        escalate_to_austin: true,
        escalation_reason: "high_agency signals in intro",
      });
    }
  }
}

async function handleRitesPost(message: Message): Promise<void> {
  const state = await getMemberState(message.author.id);
  if (!state || state.rite_results_posted) return;

  await updateMemberState(message.author.id, {
    rite_results_posted: true,
    last_message_sent: new Date().toISOString(),
  });

  console.error(`[channelWatcher] ${message.author.username} posted in #rites-of-passage`);

  const name = state.name_detected ?? message.author.username;
  try {
    await message.author.send(msg_ritesPosted(name));
  } catch (err) {
    console.error("[channelWatcher] Failed to DM rites acknowledgment:", err);
  }
}
