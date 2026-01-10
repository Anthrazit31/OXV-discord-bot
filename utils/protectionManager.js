const Guard = require('../models/guard');

/**
 * Checks if a specific guard or the entire system is enabled.
 * @param {Client} client - Discord client (contains guardCache)
 * @param {string} guildId - ID of the guild
 * @param {string} type - Type of protection ('system', 'chat', 'channel', 'role', 'ban')
 * @returns {Promise<boolean>}
 */
async function isGuardEnabled(client, guildId, type = 'system') {
    // 1. Initialize Cache if not exists
    if (!client.guardCache) {
        client.guardCache = new Map();
    }

    // 2. Try to get from Cache
    let settings = client.guardCache.get(guildId);

    // 3. Fetch from DB if not in Cache
    if (!settings) {
        try {
            settings = await Guard.findOne({ guildId: guildId });
            if (settings) {
                client.guardCache.set(guildId, settings);
            }
        } catch (error) {
            console.error('[ProtectionManager] DB Error:', error);
            // Default safe fallback: If DB fails, assume protections are ON (safety first) or OFF?
            // Usually safety first -> ON. But if system is down, maybe false to prevent bugs.
            // Let's assume defaults from Schema if missing.
        }
    }

    // 4. Default Settings (Virtual)
    if (!settings) {
        // If no settings found in DB, assume defaults (true)
        settings = {
            systemEnabled: true,
            ticketSystem: true,
            moderationSystem: true,
            teamSystem: true,
            chatProtections: true,
            channelGuard: true,
            roleGuard: true,
            banGuard: true
        };
    }

    // 5. MASTER SWITCH CHECK
    // If master switch is OFF, EVERYTHING return false (except if we want to check "system" status itself)
    if (type !== 'system' && settings.systemEnabled === false) return false;

    // 6. Specific Checks
    if (type === 'system') return true;

    // Modules
    if (type === 'ticket') return settings.ticketSystem !== false;
    if (type === 'moderation') return settings.moderationSystem !== false;
    if (type === 'team') return settings.teamSystem !== false;

    // Guards
    if (type === 'chat') return settings.chatProtections !== false;
    if (type === 'channel') return settings.channelGuard !== false;
    if (type === 'role') return settings.roleGuard !== false;
    if (type === 'ban') return settings.banGuard !== false;

    return true;
}

module.exports = { isGuardEnabled };
