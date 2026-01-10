const config = require('../config');
const Logger = require('./logger');

class Guard {
    /**
     * Kullanıcının belirtilen işlem için whitelistte olup olmadığını kontrol eder.
     * @param {string} userId - İşlemi yapan kullanıcı ID
     * @param {string} type - İşlem türü (channel, role, bot, server, ban)
     * @returns {boolean}
     */
    static isWhitelisted(userId, type) {
        if (!config.guard) return false;

        // 1. Bot Sahipleri (Her zaman tam yetkili)
        if (config.guard.botOwnerIds && config.guard.botOwnerIds.includes(userId)) {
            return true;
        }

        // 2. Full Whitelist (Her zaman tam yetkili)
        if (config.guard.whitelist && config.guard.whitelist.full && config.guard.whitelist.full.includes(userId)) {
            return true;
        }

        // 3. Tip Bazlı Whitelist (antiChannel, antiRole vs.)
        if (type) {
            // 'channel' -> 'antiChannel'
            const configKey = 'anti' + type.charAt(0).toUpperCase() + type.slice(1);
            const specificConfig = config.guard[configKey];

            if (specificConfig && specificConfig.whitelist && specificConfig.whitelist.includes(userId)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Kullanıcıyı cezalandırır (Ban) ve loglar.
     * @param {Guild} guild - Discord Sunucusu
     * @param {string} userId - Kullanıcı ID
     * @param {string} reason - Sebep
     */
    static async punishUser(guild, userId, reason) {
        if (!guild) return;

        try {
            const member = await guild.members.fetch(userId).catch(() => null);

            if (member) {
                // Rolleri Çek ve Kayıtsıza At
                try {
                    const unregisteredRoleId = config.roles.unregisteredRole;
                    if (unregisteredRoleId) {
                        await member.roles.set([unregisteredRoleId]);
                    } else {
                        // Unregister rolü yoksa sadece permleri almaya çalış veya tüm rolleri sil
                        await member.roles.set([]);
                    }
                } catch (roleError) {
                    console.error(`[GUARD] ${userId} yetkileri çekilirken hata oluştu:`, roleError);
                }
            } else {
                // Kullanıcı sunucuda yoksa işlem yapılamaz (Ban olmadığı için)
                console.log(`[GUARD] ${userId} sunucuda bulunamadığı için roller çekilemedi.`);
            }

            // Logla
            await Logger.log(guild, 'guardLog', {
                color: config.colors.warning, // Ban (Error) yerine Warning
                title: `${config.emojis.shield} Guard Müdahalesi (Yetkiler Çekildi)`,
                description: `<@${userId}> kullanıcısının tüm rolleri alındı ve kayıtsıza atıldı.`,
                fields: [
                    { name: '👤 Kullanıcı', value: `${userId}`, inline: true },
                    { name: `${config.emojis.warning} Sebep`, value: reason, inline: true }
                ],
                footer: { text: 'Guard System' }
            });

        } catch (error) {
            console.error('[GUARD] Ceza/Log işlemi hatası:', error);
        }
    }
}

module.exports = Guard;
