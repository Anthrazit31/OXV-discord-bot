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
            client.token = token; // Store token for later login

            // Shared Collections (Optional: Main client might need full command list)
            if (isMain) {
                client.commands = new Collection();
                this.mainClient = client;
            }

            this.clients.push(client);
        }

        console.log(chalk.blue(`[ClientManager] Clients initialized. Waiting for login...`));
    }

    /**
     * Logs in all initialized clients.
     */
    async loginAll() {
        console.log(chalk.blue(`[ClientManager] Logging in ${this.clients.length} clients...`));
        for (const client of this.clients) {
            try {
                await client.login(client.token);
                console.log(chalk.green(`[Client ${client.workerId}] ${client.isMain ? '(MAIN) ' : ''}Logged in as ${client.user.tag}`));
            } catch (err) {
                console.error(chalk.red(`[Client ${client.workerId}] Failed to login: ${err.message}`));
            }
        }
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
