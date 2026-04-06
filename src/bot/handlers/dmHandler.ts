import type { Client, Message } from "discord.js";
import { getMemberState, updateMemberState } from "../../db/supabase.js";
import { detectHesitation, assessEscalation } from "../detection.js";
import { notifyModerator } from "../escalation.js";
import { hesitationResponses } from "../sequences.js";
import { logDMSent, logDMReceived, logEscalation, logBetaOptIn } from "../logger.js";

export function registerDMHandler(client: Client): void {
  client.on("messageCreate", async (message: Message) => {
    if (message.author.bot) return;
    if (message.guild) return;

    const userId = message.author.id;
    const state = await getMemberState(userId);
    if (!state) return;

    console.error(`[dmHandler] DM from ${message.author.username}: ${message.content.slice(0, 80)}`);

    const hesitation = detectHesitation(message.content);
    const escalation = assessEscalation(hesitation, message.content, state);

    if (hesitation) {
      await updateMemberState(userId, { hesitation_type: hesitation });
    }

    if (state.sequence_stage === 2 && !state.doctrine_engaged) {
      await updateMemberState(userId, {
        doctrine_engaged: true,
        doctrine_response: message.content.slice(0, 1000),
        doctrine_timestamp: new Date().toISOString(),
      });
    }

    if (state.sequence_stage >= 4 && !state.day10_replied) {
      await updateMemberState(userId, {
        day10_replied: true,
        day10_response: message.content.slice(0, 1000),
        day10_timestamp: new Date().toISOString(),
      });
    }

    if (/atlanta|atl\b/i.test(message.content) && !state.atl_member) {
      await updateMemberState(userId, { atl_member: true });
    }

    // Beta opt-in
    if (/^(yes|i'm in|in|let's go|let me in|sign me up)/i.test(message.content.trim()) && state.sequence_stage === 3 && !state.rite_purchased) {
      await handleBetaOptIn(client, message, state);
      return;
    }

    await logDMReceived(client, message.author.username, message.content, hesitation);

    if (hesitation && hesitationResponses[hesitation]) {
      try {
        await message.author.send(hesitationResponses[hesitation]);
        await updateMemberState(userId, { last_message_sent: new Date().toISOString() });
        await logDMSent(client, message.author.username, `hesitation response — ${hesitation}`);
      } catch (err) {
        console.error("[dmHandler] Failed to send hesitation response:", err);
      }
    }

    if (escalation.shouldEscalate) {
      const guild = client.guilds.cache.first();
      if (guild) {
        await logEscalation(client, message.author.username, escalation.priority ?? "low", escalation.reason ?? "");
        const updatedState = await getMemberState(userId);
        if (updatedState) {
          await notifyModerator(client, guild.id, updatedState, message.content, escalation);
          await updateMemberState(userId, {
            escalate_to_austin: true,
            escalation_reason: escalation.reason ?? undefined,
          });
        }
      }
    }
  });
}

async function handleBetaOptIn(client: Client, message: Message, state: any): Promise<void> {
  const name = state.name_detected ?? message.author.username;

  const confirmation = `${name} — confirmed.

I'll get you set up in the beta program.

You'll receive an email with login credentials and access to all three Rites.

Complete them and give feedback. That's the condition.

— Austin`;

  try {
    await message.author.send(confirmation);
  } catch (err) {
    console.error("[dmHandler] Failed to send beta opt-in confirmation:", err);
  }

  await updateMemberState(message.author.id, {
    escalate_to_austin: true,
    escalation_reason: "Beta opt-in — needs account creation and enrollment",
    engaged: true,
  });

  const guild = client.guilds.cache.first();
  if (guild) {
    const updatedState = await getMemberState(message.author.id);
    if (updatedState) {
      await notifyModerator(client, guild.id, updatedState, message.content, {
        shouldEscalate: true,
        priority: "high",
        reason: `Beta opt-in from ${state.username} — create QS account and enroll`,
      });
    }
    await logBetaOptIn(client, state.username);
  }
}
