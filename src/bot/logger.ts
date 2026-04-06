import type { Client, TextChannel } from "discord.js";
import { CHANNELS } from "../config.js";

async function getLogChannel(client: Client): Promise<TextChannel | null> {
  const guild = client.guilds.cache.first();
  if (!guild) return null;
  await guild.channels.fetch();
  return (guild.channels.cache.find((c) => c.name === CHANNELS.LOG) as TextChannel) ?? null;
}

function ts(): string {
  return new Date().toLocaleString("en-US", {
    month: "short", day: "numeric",
    hour: "numeric", minute: "2-digit",
    hour12: true, timeZone: "America/New_York",
  });
}

export async function logDMSent(client: Client, username: string, stage: string): Promise<void> {
  const ch = await getLogChannel(client);
  await ch?.send(`📤 **DM sent** → \`${username}\` | ${stage} | ${ts()}`).catch(() => {});
}

export async function logDMReceived(client: Client, username: string, preview: string, hesitation: string | null): Promise<void> {
  const ch = await getLogChannel(client);
  const tag = hesitation ? ` | hesitation: \`${hesitation}\`` : "";
  const safe = preview.replace(/`/g, "'").slice(0, 120);
  await ch?.send(`📥 **Reply** → \`${username}\`${tag}\n> ${safe}`).catch(() => {});
}

export async function logEscalation(client: Client, username: string, priority: string, reason: string): Promise<void> {
  const ch = await getLogChannel(client);
  const emoji = priority === "high" ? "🔴" : priority === "medium" ? "🟡" : "⚪";
  await ch?.send(`${emoji} **Escalation** → \`${username}\` | ${reason} | ${ts()}`).catch(() => {});
}

export async function logStageChange(client: Client, username: string, from: number, to: number): Promise<void> {
  const ch = await getLogChannel(client);
  await ch?.send(`🔄 **Stage** → \`${username}\` | ${from} → ${to} | ${ts()}`).catch(() => {});
}

export async function logMemberJoin(client: Client, username: string): Promise<void> {
  const ch = await getLogChannel(client);
  await ch?.send(`👤 **New member** → \`${username}\` | Welcome DM sent | ${ts()}`).catch(() => {});
}

export async function logBetaOptIn(client: Client, username: string): Promise<void> {
  const ch = await getLogChannel(client);
  await ch?.send(`⚡ **Beta opt-in** → \`${username}\` | Needs account creation | ${ts()}`).catch(() => {});
}
