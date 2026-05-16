require("dotenv").config();
const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder } = require("discord.js");

const TOKEN = process.env.TOKEN; // ✅ FIXED
const CLIENT_ID = process.env.CLIENT_ID; // ✅ FIXED
const GUILD_ID = process.env.GUILD_ID; // ✅ FIXED

if (!TOKEN || !CLIENT_ID || !GUILD_ID) {
  console.error("Missing required env vars. Check your .env file.");
  process.exit(1);
}

function buildRegex(pattern) {
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regexStr = escaped.replace(/0/g, "\\d");
  return new RegExp(regexStr, "i");
}

const patterns = [];

const commands = [
  new SlashCommandBuilder()
    .setName("ping")
    .setDescription("Responds with Pong!")
    .toJSON(),
  new SlashCommandBuilder()
    .setName("manage")
    .setDescription("Manage bot settings")
    .addSubcommand((sub) =>
      sub
        .setName("message")
        .setDescription(
          "Register a message pattern — bot will auto-reply every time it is detected"
        )
        .addStringOption((opt) =>
          opt
            .setName("pattern")
            .setDescription(
              "Pattern to detect. Use 0 as a digit placeholder"
            )
            .setRequired(true)
        )
        .addStringOption((opt) =>
          opt
            .setName("response")
            .setDescription("What the bot replies")
            .setRequired(true)
        )
    )
    .toJSON(),
];

async function registerCommands() {
  const rest = new REST({ version: "10" }).setToken(TOKEN);
  await rest.put(
    Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
    { body: commands }
  );
  console.log("[Bot] Slash commands registered.");
}

async function main() {
  await registerCommands();

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
  });

  client.on("ready", () => { // ✅ FIXED
    console.log(`[Bot] Logged in as ${client.user.tag}`);
  });

  client.on("interactionCreate", async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    if (interaction.commandName === "ping") {
      await interaction.reply("🏓 Pong!");
      return;
    }

    if (interaction.commandName === "manage") {
      const sub = interaction.options.getSubcommand();

      if (sub === "message") {
        const pattern = interaction.options.getString("pattern", true);
        const response = interaction.options.getString("response", true);

        patterns.push({ pattern, response, regex: buildRegex(pattern) });

        console.log(`[Bot] Registered pattern: "${pattern}" → "${response}"`);

        await interaction.reply(
          `✅ Pattern registered!\n**Detects:** \`${pattern}\`\n**Responds:** ${response}`
        );
      }
    }
  });

  client.on("messageCreate", async (message) => {
    if (message.author.bot) return;

    for (const p of patterns) {
      if (p.regex.test(message.content)) {
        await message.reply(p.response);
      }
    }
  });

  await client.login(TOKEN);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});