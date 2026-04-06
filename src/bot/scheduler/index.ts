import cron from "node-cron";
import type { Client } from "discord.js";
import { runDay2, runDay5, runDay10, runBetaReengagement } from "./stages.js";
import { runReNudge } from "./reNudge.js";
import { runPurchaseDetection } from "./purchaseDetection.js";

export function startScheduler(client: Client): void {
  console.error("[scheduler] Starting — checking every hour");

  client.once("ready", async () => {
    await runBetaReengagement(client);
  });

  // Hourly: stage progression + purchase detection
  cron.schedule("0 * * * *", async () => {
    console.error("[scheduler] Hourly check running...");
    await runPurchaseDetection(client);
    await runDay2(client);
    await runDay5(client);
    await runDay10(client);
  });

  // Every 12 hours: re-nudge stalled members
  cron.schedule("0 */12 * * *", async () => {
    console.error("[scheduler] Re-nudge check running...");
    await runReNudge(client);
  });
}
