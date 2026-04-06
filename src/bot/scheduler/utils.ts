import type { Client } from "discord.js";
import { updateMemberState } from "../../db/supabase.js";
import { TIMING } from "../../config.js";

export async function sendDM(client: Client, discordId: string, message: string): Promise<boolean> {
  try {
    const user = await client.users.fetch(discordId);
    await user.send(message);
    await updateMemberState(discordId, { last_message_sent: new Date().toISOString() });
    return true;
  } catch (err) {
    console.error(`[scheduler] Failed to DM ${discordId}:`, err);
    return false;
  }
}

export function daysSince(timestamp: string | null): number {
  if (!timestamp) return 0;
  return (Date.now() - new Date(timestamp).getTime()) / TIMING.DAY_MS;
}
