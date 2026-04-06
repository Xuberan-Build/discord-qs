module.exports = {
  apps: [
    {
      name: "qs-discord-bot",
      script: "./build/bot.js",
      cwd: "/Users/studio/discordmcp",
      interpreter: "node",
      env_file: "/Users/studio/discordmcp/.env",
      restart_delay: 5000,
      max_restarts: 10,
      autorestart: true,
      watch: false,
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      error_file: "/Users/studio/discordmcp/logs/bot-error.log",
      out_file: "/Users/studio/discordmcp/logs/bot-out.log",
    },
  ],
};
