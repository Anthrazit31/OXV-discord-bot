const { AuditLogEvent } = require('discord.js');
const Logger = require('../../utils/logger');
const config = require('../../config');
const Guard = require('../../utils/guard');

module.exports = {
    name: 'channelDelete',
    async execute(channel) {
        if (!channel.guild) return;

        // --- GUARD KONTROL ---
        let executor = null;
        let logEntry = null;

        try {
            const fetchedLogs = await channel.guild.fetchAuditLogs({
                limit: 1,
                type: AuditLogEvent.ChannelDelete,
            });
            logEntry = fetchedLogs.entries.first();
            if (logEntry && logEntry.target.id === channel.id && Date.now() - logEntry.createdTimestamp < 5000) {
                executor = logEntry.executor;
            }
        } catch (e) {
            console.error('Audit Log Hatası:', e);
        }

        if (config.guard && config.guard.antiChannel && config.guard.antiChannel.enabled) {
            if (executor) {
                if (executor.id === channel.client.user.id || Guard.isWhitelisted(executor.id, 'channel')) {
                    // İzinli
                } else {
                    // İZİNSİZ İŞLEM!
                    // Kanal zaten silindiği için geri getirmek zor (backup yoksa).
                    // Ama kullanıcıyı cezalandırabiliriz.

                    await Guard.punishUser(channel.guild, executor.id, 'İzinsiz Kanal Silme');
                    // guardLog atıldığı için return ile standart logu engelleyebiliriz veya 
                    // standart logun da çıkmasını isteyebiliriz.
                    // Standart log "silindi" der, guard log "cezalandırıldı" der. İkisi de kalsın.
                }
            }
        }
        // ---------------------

        Logger.log(channel.guild, 'channel', {
            color: config.colors.error,
            title: 'Kanal Silindi',
            description: `**${channel.name}** kanalı silindi.`,
            fields: [
                { name: 'Kanal Türü', value: `${channel.type}`, inline: true },
                { name: 'Silen', value: executor ? `${executor}` : 'Bilinmiyor', inline: true }
            ],
            footer: { text: `Kanal ID: ${channel.id}` }
        });
    }
};
