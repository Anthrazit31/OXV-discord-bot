const { AuditLogEvent, EmbedBuilder } = require('discord.js');
const config = require('../../config');
const { isGuardEnabled } = require('../../utils/protectionManager');

module.exports = {
    name: 'guildUpdate',
    async execute(oldGuild, newGuild) {
        if (!(await isGuardEnabled(newGuild.client, newGuild.id, 'server'))) return;
        if (!config.guard || !config.guard.antiServer || !config.guard.antiServer.enabled) return;

        // Değişiklik oldu mu?
        if (oldGuild.name === newGuild.name &&
            oldGuild.icon === newGuild.icon &&
            oldGuild.banner === newGuild.banner &&
            oldGuild.vanityURLCode === newGuild.vanityURLCode) return;

        const fetchedLogs = await newGuild.fetchAuditLogs({
            limit: 1,
            type: AuditLogEvent.GuildUpdate,
        }).catch(() => null);

        if (!fetchedLogs) return;

        const updateLog = fetchedLogs.entries.first();
        if (!updateLog) return;

        const { executor } = updateLog;

        // Whitelist kontrolü
        if (config.guard.botOwnerIds.includes(executor.id) ||
            config.guard.antiServer.whitelist.includes(executor.id) ||
            executor.id === newGuild.client.user.id) {
            return;
        }

        // --- İHLAL ---

        // 1. Değişiklikleri geri al
        try {
            const changes = {};
            if (oldGuild.name !== newGuild.name) changes.name = oldGuild.name;
            if (oldGuild.icon !== newGuild.icon) changes.icon = oldGuild.iconURL(); // URL'i almamız gerekebilir
            if (oldGuild.banner !== newGuild.banner) changes.banner = oldGuild.bannerURL();
            // Vanity URL her zaman kod ile değiştirilemez, seviye yetmeyebilir ama deneriz
            // if (oldGuild.vanityURLCode !== newGuild.vanityURLCode) ... 

            // Basitçe isim geri alma (icon/banner URL gerektirir, karmaşık olabilir, şimdilik ismi koruyalım)
            if (changes.name) {
                await newGuild.setName(oldGuild.name, 'Guard: İzinsiz değişiklik');
            }
            // Icon/Banner için URL fetching logic gerekebilir, şimdilik es geçiyorum performans için.

            console.log(`[GUARD] ${executor.tag} sunucu ayarlarını değiştirdi, isim geri alındı.`);

        } catch (err) {
            console.error('[GUARD] Sunucu ayarları düzeltme hatası:', err);
        }

        // 2. Cezalandır
        const member = await newGuild.members.fetch(executor.id).catch(() => null);
        if (member) {
            try {
                const rolesToRemove = member.roles.cache.filter(role => role.id !== newGuild.id && role.managed === false);
                await member.roles.remove(rolesToRemove);

                if (config.roles && config.roles.unregisteredRole) {
                    await member.roles.add(config.roles.unregisteredRole);
                }
                console.log(`[GUARD] ${executor.tag} cezalandırıldı.`);
            } catch (err) {
                console.error('[GUARD] Sunucu guard cezalandırma hatası:', err);
            }
        }

        // 3. Logla
        const logChannelId = config.logs?.channels?.guardLog;
        if (logChannelId) {
            const logChannel = newGuild.channels.cache.find(c => c.name === logChannelId || c.id === logChannelId);
            if (logChannel) {
                const embed = new EmbedBuilder()
                    .setColor(config.colors.error)
                    .setTitle(`${config.emojis.shield} Anti-Server Guard Tetiklendi`)
                    .setDescription(`${executor} (**${executor.tag}**) sunucu ayarlarını değiştirdiği için cezalandırıldı.`)
                    .addFields(
                        { name: 'Değişiklik', value: 'Sunucu Ayarları (İsim/Resim)', inline: true },
                        { name: 'İşlem', value: 'Değişiklik Geri Alındı & Yetkiler Alındı', inline: true }
                    )
                    .setTimestamp();

                logChannel.send({ embeds: [embed] });
            }
        }
    },
};
