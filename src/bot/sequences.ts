// All message templates — voice: diagnostic, not persuasive
// Every message ends with a question OR directive. Never both.
// Max 4-6 lines. Sign: — Austin

export const RITE_URL = "https://www.quantumstrategies.online/the-rite-system?utm_source=discord&utm_medium=dm&utm_campaign=onboarding&utm_content=day5";
export const ORIENTATION_URL = "https://www.quantumstrategies.online/products/orientation";

// ─── Stage 1 — Day 0 Join ────────────────────────────────────────────────────

export function msg1_welcome(): string {
  return `Hey — welcome to Quantum Strategies Activation.

You're getting this from my AI assistant.
It operates on my behalf — same signal, available at scale.
If something needs direct contact, it routes to me.

This network exists to coordinate builders.
Everything here is designed around that.

Three things to do in the next 24 hours:

1. Go to #community-agreements.
Read the post and react ✅ to confirm.
That unlocks your Initiate access.

2. Go to #doctrine.
Read Law 1 and Law 10. React ✅ when done.
Those two define how this system operates.

3. Introduce yourself in #introductions.
Who you are, what you're building, what you're moving toward.

Start there.

— Austin`;
}

// ─── Stage 1B — Intro Acknowledgment ────────────────────────────────────────

export function msg1b_intro(name: string, blocks: { project?: string; domain?: string; vague: boolean }): string {
  const greeting = `${name} — I saw your intro.`;

  let body = "";
  if (blocks.project) {
    body = `What you're building with ${blocks.project} fits the type of work this network is designed to support.\nYou don't need to operate in isolation here.`;
  } else if (blocks.domain) {
    body = `Your background in ${blocks.domain} has clear utility here.\nThere are existing gaps where that applies.`;
  } else {
    body = `There's not enough signal yet to understand what you're building.\nAdd detail when you can.`;
  }

  return `${greeting}

${body}

Next step: #doctrine — Law 1 and Law 10.
Read them and react ✅ to the post when done.
Those two define how people operate inside this system.

— Austin`;
}

// ─── Stage 2 — Day 2 ────────────────────────────────────────────────────────

export function msg2_noIntro(username: string): string {
  return `${username} — you haven't introduced yourself yet.

That step isn't social. It's functional.

If the network can't see you, it can't route opportunities toward you.

Post in #introductions. Keep it simple.

— Austin`;
}

export function msg2_doctrine(name: string): string {
  return `${name} — two days in.

You should have context on the doctrine by now.

These are not values. Values are optional.
These are behavioral constraints.

Law 6 is the one most people ignore:
Spectatorship disqualifies you.

Which of the 15 Laws created the most friction for you?

Reply with one sentence.

— Austin`;
}

// ─── Stage 3 — Day 5 ────────────────────────────────────────────────────────

export function msg3_riteCTA(name: string): string {
  return `${name} — there's a gap most people sit in when they arrive here.

They can feel misalignment, but they can't locate it.

That's what the Three Rites are for.

Rite I: Perception — what you're not seeing
Rite II: Orientation — where you actually are
Rite III: Declaration — what you commit to building

Rite II is live. Three orientations — personal, business, brand.

It's not a course. It's a diagnostic.

Start here:
${RITE_URL}

— Austin`;
}

export function msg3_ritePurchased(name: string): string {
  return `${name} — you started the Rites.

That already separates you from most people here.

Complete them and post your results in #rites-of-passage.

That creates signal for the rest of the network.

If anything in the process needs clarification, reply here.

— Austin`;
}

// Beta members — they have access, haven't moved
export function msg3_betaHasAccess(name: string): string {
  return `${name} — you have full access to the Rites.

You've had it for a while.

The gap isn't access. It's movement.

Run one orientation this week and post your results in #rites-of-passage.

That's the next step.

— Austin`;
}

// Day 5 ATL append
export const ATL_APPEND = `
One more thing —

We host monthly dinner parties in Atlanta for network members.

If you're local and want in, reply here.

— Austin`;

// ─── Stage 3 — Rite Purchase Immediate DM ────────────────────────────────────

export function msg_purchaseImmediate(name: string): string {
  return `${name} — you moved.

Most people read about the Rites and think about it.

You purchased. That's already a different profile.

Complete the orientations and post your results in #rites-of-passage.

— Austin`;
}

// ─── Beta Offer — Fallback if no purchase by Day 7 ──────────────────────────

export function msg_betaOffer(name: string): string {
  return `${name} — there's another position available here.

The beta program gives you full access to all three Rites at no cost.

The condition: complete them and give structured feedback.

That feedback shapes the next version of the system.

If that's the right move for you right now, reply here and I'll get you in.

— Austin`;
}

// ─── Stage 4 — Day 10 ────────────────────────────────────────────────────────

export const DAY10_QUESTION = `One question:

What is the single constraint blocking your next move right now?

Reply here.`;

export function msg4_noEngagement(username: string): string {
  return `${username} — ten days in.

No introduction, no movement.

That usually means one of two things:

Uncertainty that hasn't been resolved.
Or avoidance that hasn't been acknowledged.

Either way, it's visible.

${DAY10_QUESTION}

— Austin`;
}

export function msg4_introducedNoPurchase(name: string): string {
  return `${name} — checking your position.

You've introduced yourself, but you haven't run Orientation yet.

That means you're operating without a clear map of where you stand.

${ORIENTATION_URL}

${DAY10_QUESTION}

— Austin`;
}

export function msg4_purchasedNoResults(name: string): string {
  return `${name} — you purchased, but haven't posted results.

That step matters.

It closes the loop for you, and it creates visibility for others who haven't moved yet.

Post in #rites-of-passage. One insight is enough.

— Austin`;
}

export function msg4_purchasedAndPosted(name: string): string {
  return `${name} — you've been moving.

You entered, completed the Rites, posted results.

That's the baseline for deeper work here.

If you want to explore next steps — VCAP, cohort, or partnership — reply and we'll look at it directly.

— Austin`;
}

// Beta members — day 10 push
export function msg4_betaNoMovement(name: string): string {
  return `${name} — you have access to the full Rite system.

Nothing has been completed.

That's a position, not a plan.

${DAY10_QUESTION}

— Austin`;
}

export function msg4_betaPartialMovement(name: string, completed: number): string {
  return `${name} — you've completed ${completed} of the Rites.

Don't stop there.

Post what you've run in #rites-of-passage and keep moving.

${DAY10_QUESTION}

— Austin`;
}

// ─── Psychological Detection Responses ───────────────────────────────────────

// ─── Rites Post Acknowledgment ───────────────────────────────────────────────

export function msg_ritesPosted(name: string): string {
  return `${name} — results posted.

That's the move most people don't make.

Now complete all three orientations if you haven't.
Personal, business, brand — each one surfaces a different gap.

If anything in the process isn't clear, reply here.

— Austin`;
}

// ─── Re-nudge messages — for members who stall between stages ─────────────────

export function reNudge_noIntro(username: string): string {
  return `${username} — still no introduction.

The network can't route anything toward you without signal.

One post. Three sentences minimum:
Who you are, what you're building, where you're headed.

#introductions.

— Austin`;
}

export function reNudge_noAgreement(username: string): string {
  return `${username} — one step still open.

Go to #community-agreements.
Read the pinned post and react ✅ to it.

That's the gate. Takes 60 seconds.

— Austin`;
}

export function reNudge_noPurchase(name: string): string {
  return `${name} — you've been in the network for a while without running Orientation.

That means you're operating without a map.

The Rites aren't a course. They're a diagnostic.
They show you where you actually are, not where you think you are.

${RITE_URL}

— Austin`;
}

export function reNudge_noResults(name: string): string {
  return `${name} — you purchased but haven't posted results.

That loop needs to close.

One insight from the orientation is enough.
Post it in #rites-of-passage.

That step makes your position visible to the rest of the network.

— Austin`;
}

// ─── Purchase detected — immediate DM ────────────────────────────────────────

export function msg_purchaseDetected(name: string): string {
  return `${name} — your purchase came through.

You have access to the Rites now.

Start with Rite II — Orientation.
Three tracks: personal, business, brand.

Run one this week and post your results in #rites-of-passage.

${RITE_URL}

— Austin`;
}

export const hesitationResponses = {
  confusion: `You don't need full clarity to move.

You need one defined step.

You're holding this at too high a level.

What is one specific thing you can complete in the next 48 hours?

— Austin`,

  overwhelm: `You don't have a time problem.

You have too many active variables.

Pick one outcome for the next 7 days.

Everything else is secondary.

— Austin`,

  avoidance: `You already know what the next step is.

You're delaying it.

That's useful to notice.

Start anyway. Imperfect execution is enough.

— Austin`,

  skepticism: `You don't need to agree with it.

Test it against your current results.

If your current system is working, keep it.

If not, something needs to change.

— Austin`,

  high_agency: `Good — you're already operating.

Run the Rites and post results.

That will show where scaling is constrained.

— Austin`,
};
