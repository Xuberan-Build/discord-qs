// Tool registry — wires all tool modules onto the MCP server

import type { Client } from "discord.js";
import type { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { ListToolsRequestSchema, CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";

import { discordToolDefinitions, handleDiscordTool } from "./discord.js";
import { memberToolDefinitions, handleMemberTool } from "./members.js";
import { reconciliationToolDefinitions, handleReconciliationTool } from "./reconciliation.js";
import { nudgeToolDefinitions, handleNudgeTool } from "./nudge.js";
import { crmToolDefinitions, handleCrmTool } from "./crm.js";

export function registerAllTools(server: Server, client: Client): void {
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      ...discordToolDefinitions,
      ...memberToolDefinitions,
      ...reconciliationToolDefinitions,
      ...nudgeToolDefinitions,
      ...crmToolDefinitions,
    ],
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    try {
      const result =
        await handleDiscordTool(name, args, client) ??
        await handleMemberTool(name, args, client) ??
        await handleReconciliationTool(name, args, client) ??
        await handleNudgeTool(name, args, client) ??
        await handleCrmTool(name, args, client);

      if (!result) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return result;
    } catch (error) {
      return {
        content: [{ type: "text", text: `❌ Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  });
}
