const { Client, GatewayIntentBits, Partials, Collection } = require('discord.js');
const chalk = require('chalk');

class ClientManager {
    constructor() {
        this.clients = [];
        this.mainClient = null;
    }

    /**
     * Initialize all clients with the provided tokens.
     * @param {string[]} tokens - Array of bot tokens. First token is main.
     * @param {Object} config - Config object to attach to clients.
     */
    async init(tokens, config) {
        if (!tokens || tokens.length === 0) {
            throw new Error('No tokens provided for ClientManager.');
        }

        console.log(chalk.blue(`[ClientManager] Initializing ${tokens.length} clients...`));

        for (let i = 0; i < tokens.length; i++) {
            const isMain = (i === 0);
            const token = tokens[i];

            const client = new Client({
                intents: [
                    GatewayIntentBits.Guilds,
                    GatewayIntentBits.GuildMessages,
                    GatewayIntentBits.MessageContent,
                    GatewayIntentBits.GuildMembers,
                    GatewayIntentBits.GuildVoiceStates,
                    GatewayIntentBits.GuildPresences
                ],
                partials: [Partials.Message, Partials.Channel, Partials.Reaction]
            });

            // Metadata
            client.isMain = isMain;
            client.workerId = i;
            client.config = config;

            // Shared Collections (Optional: Main client might need full command list)
            if (isMain) {
                client.commands = new Collection();
                this.mainClient = client;
            }

            // Login
            try {
                console.log(chalk.blue(`[ClientManager] Attempting login for Client ${i}...`));
                await client.login(token);
                console.log(chalk.green(`[Client ${i}] ${isMain ? '(MAIN) ' : ''}Logged in as ${client.user.tag}`));
                this.clients.push(client);

                if (client.config.voice && client.config.voice.voice247) {
                    const { joinVoiceChannel } = require('@discordjs/voice');

                    const connectToVoice = async () => {
                        console.log(chalk.blue(`[Client ${i}] Checking voice connection requirements...`));
                        try {
                            // Force fetch guild to ensure we have it
                            const guild = await client.guilds.fetch(config.guildId).catch(() => null);
                            if (!guild) {
                                const invite = client.generateInvite({
                                    scopes: ['bot'],
                                    permissions: ['Administrator']
                                });
                                console.error(chalk.red(`[Client ${i}] ❌ Guild (${config.guildId}) not found! Please invite: `));
                                console.log(chalk.underline.white(invite));
                                return;
                            }

                            // Fetch channel (waits for API)
                            let channel = await client.channels.fetch(client.config.voice.voice247).catch(e => {
                                console.error(chalk.red(`[Client ${i}] Channel fetch error: ${e.message}`));
                                return null;
                            });

                            if (channel) {
                                joinVoiceChannel({
                                    channelId: channel.id,
                                    guildId: channel.guild.id,
                                    adapterCreator: channel.guild.voiceAdapterCreator,
                                    selfDeaf: !isMain, // Main: Listening, Workers: Deafened
                                    selfMute: !isMain, // Main: Unmuted (False), Workers: Muted (True)
                                    group: client.user.id
                                });
                                console.log(chalk.green(`[Client ${i}] Voice connected: ${channel.name} (${isMain ? 'Unmuted, Listening' : 'Muted, Deafened'})`));
                            } else {
                                console.error(chalk.red(`[Client ${i}] Voice channel (${client.config.voice.voice247}) not found!`));
                            }
                        } catch (e) {
                            console.error(chalk.red(`[Client ${i}] Voice logic failed: ${e.message}`));
                        }
                    };

                    if (client.isReady()) {
                        connectToVoice();
                    } else {
                        client.once('ready', connectToVoice);
                    }

                    // --- Auto-Rejoin Logic ---
                    client.on('voiceStateUpdate', async (oldState, newState) => {
                        // Only care about this bot's voice state
                        if (newState.member.id !== client.user.id) return;

                        // Target channel ID
                        const targetId = client.config.voice.voice247;

                        // If disconnected (channelId is null) or moved to another channel
                        if (newState.channelId !== targetId) {
                            console.log(chalk.yellow(`[Client ${i}] Moved/Disconnected. Attempting auto-rejoin in 3s...`));
                            setTimeout(() => connectToVoice(), 3000);
                        }
                    });
                }
            } catch (err) {
                console.error(chalk.red(`[Client ${i}] Failed to login: ${err.message}`));
            }
        }

        console.log(chalk.blue(`[ClientManager] Total active clients: ${this.clients.length}`));
    }

    /**
     * Returns the Main Client (Primary interaction handler).
     */
    getMainClient() {
        return this.mainClient;
    }

    /**
     * Returns all active clients.
     */
    getAllClients() {
        return this.clients;
    }

    /**
     * Returns an optimal client for a task.
     * Currently implements Round-Robin logic for simplicity.
     * Can be enhanced to check Rate Limit headers in future.
     */
    getOptimalClient() {
        // Simple modification: Return a random worker (excluding main if needed, or including all)
        // For backup tasks, usually we want to use ALL of them in parallel, not just one.
        // For single tasks, pick one randomly to distribute load.
        const index = Math.floor(Math.random() * this.clients.length);
        return this.clients[index];
    }

    /**
     * Distributes a list of items across all available clients for parallel processing.
     * @param {Array} items - Array of items to process (e.g. roles to create)
     * @returns {Array<Array>} - Array of chunks, where each chunk is assigned to a client.
     */
    distributeWorkload(items) {
        const chunks = Array.from({ length: this.clients.length }, () => []);
        items.forEach((item, index) => {
            const clientIndex = index % this.clients.length;
            chunks[clientIndex].push(item);
        });
        return chunks.map((chunk, index) => ({
            client: this.clients[index],
            items: chunk
        }));
    }
}

module.exports = new ClientManager();
