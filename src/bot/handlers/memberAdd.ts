import type { Client, GuildMember } from "discord.js";
import { upsertMember, updateMemberState, logActivity } from "../../db/supabase.js";
import { msg1_welcome } from "../sequences.js";
import { logMemberJoin, logDMSent } from "../logger.js";

export function registerMemberAdd(client: Client): void {
  client.on("guildMemberAdd", async (member: GuildMember) => {
    if (member.user.bot) return;
    console.error(`[memberAdd] New member: ${member.user.username} (${member.user.id})`);

    await upsertMember(member.user.id, {
      username: member.user.username,
      joined_at: member.joinedAt?.toISOString() ?? new Date().toISOString(),
      sequence_stage: 1,
    });

    try {
      await member.send(msg1_welcome());
      await updateMemberState(member.user.id, { last_message_sent: new Date().toISOString() });
      await logActivity(member.user.id, "joined", { username: member.user.username }, 1);
      await logMemberJoin(client, member.user.username);
      await logDMSent(client, member.user.username, "Stage 1 — welcome");
    } catch (err) {
      console.error(`[memberAdd] Failed to DM ${member.user.username}:`, err);
    }
  });
}
