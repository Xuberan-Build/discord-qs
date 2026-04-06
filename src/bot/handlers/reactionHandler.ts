import type { Client, MessageReaction, PartialMessageReaction, User, PartialUser } from "discord.js";
import { getMemberState, updateMemberState, logActivity } from "../../db/supabase.js";
import { logDMSent } from "../logger.js";
import { CHANNELS, ROLES, EMOJI } from "../../config.js";

type ReactionTrigger = "agreements" | "doctrine";

const REACTION_CHANNELS: Record<string, ReactionTrigger> = {
  [CHANNELS.AGREEMENTS]: "agreements",
  [CHANNELS.DOCTRINE]:   "doctrine",
};

export function registerReactionWatcher(client: Client): void {
  client.on("messageReactionAdd", async (
    reaction: MessageReaction | PartialMessageReaction,
    user: User | PartialUser
  ) => {
    if (user.bot) return;
    if (reaction.emoji.name !== EMOJI.CONFIRM) return;

    if (reaction.partial) {
      try { await reaction.fetch(); } catch { return; }
    }
    if (reaction.message.partial) {
      try { await reaction.message.fetch(); } catch { return; }
    }

    const channelName = (reaction.message.channel as any).name as string;
    const trigger = REACTION_CHANNELS[channelName];
    if (!trigger) return;

    const state = await getMemberState(user.id);

    if (trigger === "agreements" && !state?.agreements_acknowledged) {
      await handleAgreementsReaction(client, reaction, user, state);
    }

    if (trigger === "doctrine" && !state?.doctrine_engaged) {
      await handleDoctrineReaction(client, user, state);
    }
  });
}

async function handleAgreementsReaction(
  client: Client,
  reaction: MessageReaction | PartialMessageReaction,
  user: User | PartialUser,
  state: any
): Promise<void> {
  const name = state?.name_detected ?? user.username;

  await updateMemberState(user.id, {
    agreements_acknowledged: true,
    agreements_timestamp: new Date().toISOString(),
    role: ROLES.INITIATE,
    sequence_stage: Math.max(state?.sequence_stage ?? 0, 1),
  });

  try {
    const guild = reaction.message.guild!;
    const role = guild.roles.cache.find((r) => r.name === ROLES.INITIATE);
    if (role) {
      const member = await guild.members.fetch(user.id);
      await member.roles.add(role);
    }
  } catch (err) {
    console.error("[reactionHandler] Failed to assign Initiate role:", err);
  }

  const dm = `${name} — confirmed. You're an Initiate.

Next: go to #doctrine.
Read Law 1 and Law 10. React ✅ when done.

Then introduce yourself in #introductions.
Who you are, what you're building, where you're headed.

— Austin`;

  try {
    await user.send(dm);
    await updateMemberState(user.id, { last_message_sent: new Date().toISOString() });
    await logActivity(user.id, "agreed", { method: "reaction" }, 1);
    await logDMSent(client, user.username ?? user.id, "agreements reaction — Initiate confirmed");
  } catch (err) {
    console.error("[reactionHandler] Failed to DM after agreements reaction:", err);
  }
}

async function handleDoctrineReaction(
  client: Client,
  user: User | PartialUser,
  state: any
): Promise<void> {
  const name = state?.name_detected ?? user.username;

  await updateMemberState(user.id, {
    doctrine_engaged: true,
    doctrine_timestamp: new Date().toISOString(),
  });

  const dm = `${name} — doctrine read confirmed.

Law 6 is the one most people try to negotiate around:
Spectatorship disqualifies you.

Which of the 15 Laws created the most friction?

Reply with one sentence.

— Austin`;

  try {
    await user.send(dm);
    await updateMemberState(user.id, { last_message_sent: new Date().toISOString() });
    await logActivity(user.id, "doctrine_read", {}, state?.sequence_stage);
    await logDMSent(client, user.username ?? user.id, "doctrine reaction — Law friction question");
  } catch (err) {
    console.error("[reactionHandler] Failed to DM after doctrine reaction:", err);
  }
}
