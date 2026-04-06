// General Discord management tools: channels, roles, messages

import type { Client } from "discord.js";
import { ChannelType, PermissionFlagsBits, CategoryChannel, TextChannel, Role } from "discord.js";
import { resolveGuild, ok } from "./utils.js";

export const discordToolDefinitions = [
  {
    name: "send-message",
    description: "Send a message to a Discord channel",
    inputSchema: {
      type: "object",
      properties: {
        server:  { type: "string", description: "Server name or ID (optional if only in one server)" },
        channel: { type: "string", description: "Channel name or ID" },
        message: { type: "string", description: "Message content to send" },
      },
      required: ["channel", "message"],
    },
  },
  {
    name: "read-messages",
    description: "Read recent messages from a Discord channel",
    inputSchema: {
      type: "object",
      properties: {
        server:  { type: "string" },
        channel: { type: "string" },
        limit:   { type: "number", description: "Number of messages to fetch (max 100)", default: 50 },
      },
      required: ["channel"],
    },
  },
  {
    name: "list-channels",
    description: "List all channels and categories in a server",
    inputSchema: { type: "object", properties: { server: { type: "string" } }, required: [] },
  },
  {
    name: "create-category",
    description: "Create a new channel category",
    inputSchema: {
      type: "object",
      properties: {
        server:   { type: "string" },
        name:     { type: "string" },
        position: { type: "number" },
      },
      required: ["name"],
    },
  },
  {
    name: "create-channel",
    description: "Create a new text channel, optionally inside a category",
    inputSchema: {
      type: "object",
      properties: {
        server:   { type: "string" },
        name:     { type: "string" },
        category: { type: "string" },
        topic:    { type: "string" },
        private:  { type: "boolean" },
      },
      required: ["name"],
    },
  },
  {
    name: "delete-channel",
    description: "Delete a channel by name or ID",
    inputSchema: {
      type: "object",
      properties: { server: { type: "string" }, channel: { type: "string" } },
      required: ["channel"],
    },
  },
  {
    name: "create-role",
    description: "Create a new role in a server",
    inputSchema: {
      type: "object",
      properties: {
        server:      { type: "string" },
        name:        { type: "string" },
        color:       { type: "string", description: "Hex color e.g. #FFD700" },
        mentionable: { type: "boolean" },
      },
      required: ["name"],
    },
  },
  {
    name: "list-roles",
    description: "List all roles in a server",
    inputSchema: { type: "object", properties: { server: { type: "string" } }, required: [] },
  },
  {
    name: "set-channel-permissions",
    description: "Set role-based view/send permissions on a channel",
    inputSchema: {
      type: "object",
      properties: {
        server:      { type: "string" },
        channel:     { type: "string" },
        role:        { type: "string" },
        allow_view:  { type: "boolean" },
        allow_send:  { type: "boolean" },
        deny_view:   { type: "boolean" },
      },
      required: ["channel", "role"],
    },
  },
  {
    name: "pin-message",
    description: "Pin a message in a channel by message ID",
    inputSchema: {
      type: "object",
      properties: {
        server:     { type: "string" },
        channel:    { type: "string" },
        message_id: { type: "string" },
      },
      required: ["channel", "message_id"],
    },
  },
];

export async function handleDiscordTool(name: string, args: any, client: Client): Promise<any | null> {
  if (name === "send-message") {
    const guild = await resolveGuild(client, args?.server);
    await guild.channels.fetch();
    const channel = guild.channels.cache.find(
      (c) => (c.name === args?.channel || c.id === args?.channel) && c.type === ChannelType.GuildText
    ) as TextChannel | undefined;
    if (!channel) throw new Error(`Channel "${args?.channel}" not found`);
    await channel.send(args?.message as string);
    return ok(`Message sent to #${channel.name}`);
  }

  if (name === "read-messages") {
    const guild = await resolveGuild(client, args?.server);
    await guild.channels.fetch();
    const channel = guild.channels.cache.find(
      (c) => (c.name === args?.channel || c.id === args?.channel) && c.type === ChannelType.GuildText
    ) as TextChannel | undefined;
    if (!channel) throw new Error(`Channel "${args?.channel}" not found`);
    const limit = Math.min((args?.limit as number) || 50, 100);
    const messages = await channel.messages.fetch({ limit });
    const formatted = messages.map((m) => `[${m.createdAt.toISOString()}] ${m.author.username}: ${m.content}`);
    return ok(formatted.join("\n") || "No messages found");
  }

  if (name === "list-channels") {
    const guild = await resolveGuild(client, args?.server);
    await guild.channels.fetch();
    const categories = guild.channels.cache.filter((c) => c.type === ChannelType.GuildCategory);
    const uncategorized = guild.channels.cache.filter((c) => c.type === ChannelType.GuildText && !c.parentId);
    let output = `📋 Channels in ${guild.name}\n\n`;
    categories.forEach((cat) => {
      output += `📁 ${cat.name.toUpperCase()}\n`;
      guild.channels.cache.filter((c) => c.parentId === cat.id && c.type === ChannelType.GuildText)
        .forEach((c) => (output += `  #${c.name}\n`));
      output += "\n";
    });
    if (uncategorized.size > 0) {
      output += `📁 UNCATEGORIZED\n`;
      uncategorized.forEach((c) => (output += `  #${c.name}\n`));
    }
    return ok(output);
  }

  if (name === "create-category") {
    const guild = await resolveGuild(client, args?.server);
    const category = await guild.channels.create({
      name: args?.name as string,
      type: ChannelType.GuildCategory,
      position: (args?.position as number) ?? undefined,
    });
    return ok(`✅ Category "${category.name}" created (ID: ${category.id})`);
  }

  if (name === "create-channel") {
    const guild = await resolveGuild(client, args?.server);
    let parentId: string | undefined;
    if (args?.category) {
      await guild.channels.fetch();
      const cat = guild.channels.cache.find(
        (c) => (c.name.toLowerCase() === (args.category as string).toLowerCase() || c.id === args.category) && c.type === ChannelType.GuildCategory
      ) as CategoryChannel | undefined;
      if (!cat) throw new Error(`Category "${args.category}" not found`);
      parentId = cat.id;
    }
    const channel = await guild.channels.create({
      name: args?.name as string,
      type: ChannelType.GuildText,
      parent: parentId,
      topic: (args?.topic as string) ?? undefined,
    });
    return ok(`✅ Channel #${channel.name} created (ID: ${channel.id})`);
  }

  if (name === "delete-channel") {
    const guild = await resolveGuild(client, args?.server);
    await guild.channels.fetch();
    const channel = guild.channels.cache.find((c) => c.name === args?.channel || c.id === args?.channel);
    if (!channel) throw new Error(`Channel "${args?.channel}" not found`);
    const channelName = channel.name;
    await channel.delete();
    return ok(`🗑️ Channel #${channelName} deleted`);
  }

  if (name === "create-role") {
    const guild = await resolveGuild(client, args?.server);
    const role = await guild.roles.create({
      name: args?.name as string,
      color: (args?.color as `#${string}`) ?? undefined,
      mentionable: (args?.mentionable as boolean) ?? false,
    });
    return ok(`✅ Role "${role.name}" created (ID: ${role.id})`);
  }

  if (name === "list-roles") {
    const guild = await resolveGuild(client, args?.server);
    await guild.roles.fetch();
    const roles = guild.roles.cache
      .sort((a, b) => b.position - a.position)
      .map((r) => `${r.name} (ID: ${r.id})`)
      .join("\n");
    return ok(`Roles in ${guild.name}:\n${roles}`);
  }

  if (name === "set-channel-permissions") {
    const guild = await resolveGuild(client, args?.server);
    await guild.channels.fetch();
    await guild.roles.fetch();
    const channel = guild.channels.cache.find((c) => c.name === args?.channel || c.id === args?.channel) as TextChannel | undefined;
    if (!channel) throw new Error(`Channel "${args?.channel}" not found`);
    const role = guild.roles.cache.find((r) => r.name.toLowerCase() === (args?.role as string).toLowerCase() || r.id === args?.role) as Role | undefined;
    if (!role) throw new Error(`Role "${args?.role}" not found`);
    await channel.permissionOverwrites.edit(role, {
      ViewChannel:  args?.deny_view ? false : args?.allow_view ? true : null,
      SendMessages: args?.allow_send ? true : null,
    });
    return ok(`✅ Permissions updated for @${role.name} in #${channel.name}`);
  }

  if (name === "pin-message") {
    const guild = await resolveGuild(client, args?.server);
    await guild.channels.fetch();
    const channel = guild.channels.cache.find(
      (c) => (c.name === args?.channel || c.id === args?.channel) && c.type === ChannelType.GuildText
    ) as TextChannel | undefined;
    if (!channel) throw new Error(`Channel "${args?.channel}" not found`);
    const message = await channel.messages.fetch(args?.message_id as string);
    await message.pin();
    return ok(`📌 Message pinned in #${channel.name}`);
  }

  return null;
}
