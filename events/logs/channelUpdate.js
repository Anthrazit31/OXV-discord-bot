const { AuditLogEvent } = require('discord.js');
const Logger = require('../../utils/logger');
const config = require('../../config');
const Guard = require('../../utils/guard');

module.exports = {
    name: 'channelUpdate',
    async execute(oldChannel, newChannel) {
        if (!newChannel.guild) return;

        // --- GUARD KONTROL ---
        let executor = null;
        let logEntry = null;

        try {
            const fetchedLogs = await newChannel.guild.fetchAuditLogs({
                limit: 1,
                type: AuditLogEvent.ChannelUpdate,
            });
            logEntry = fetchedLogs.entries.first();
            if (logEntry && logEntry.target.id === newChannel.id && Date.now() - logEntry.createdTimestamp < 5000) {
                executor = logEntry.executor;
            }
        } catch (e) {
            console.error('Audit Log Hatası:', e);
        }

        if (config.guard && config.guard.antiChannel && config.guard.antiChannel.enabled) {
            if (executor) {
                if (executor.id === newChannel.client.user.id || Guard.isWhitelisted(executor.id, 'channel')) {
                    // İzinli
                } else {
                    // İZİNSİZ İŞLEM!

                    // Değişiklikleri geri al (Sadece basit özellikleri)
                    if (oldChannel.name !== newChannel.name) {
                        try { await newChannel.setName(oldChannel.name, 'Guard: İzinsiz isim değişikliği geri alındı'); } catch (e) { }
                    }
                    /*
                    // Parent değişimi bazen sorun yaratabilir, riskli ise açmayın
                    if (oldChannel.parentId !== newChannel.parentId) {
                        try { await newChannel.setParent(oldChannel.parentId, { reason: 'Guard: İzinsiz kategori değişikliği geri alındı' }); } catch (e) {}
                    }
                    */

                    // Kullanıcıyı cezalandır
                    await Guard.punishUser(newChannel.guild, executor.id, 'İzinsiz Kanal Güncelleme');
                    return;
                }
            }
        }
        // ---------------------

        if (oldChannel.name === newChannel.name && oldChannel.parentId === newChannel.parentId) return;

        const changes = [];
        if (oldChannel.name !== newChannel.name) changes.push(`**İsim:** \`${oldChannel.name}\` -> \`${newChannel.name}\``);
        if (oldChannel.parentId !== newChannel.parentId) changes.push(`**Kategori:** \`${oldChannel.parent?.name || 'Yok'}\` -> \`${newChannel.parent?.name || 'Yok'}\``);

        if (changes.length === 0) return;

        Logger.log(newChannel.guild, 'channel', {
            color: config.colors.warning,
            title: 'Kanal Güncellendi',
            description: `**${newChannel.name}** kanalı güncellendi.`,
            fields: [
                { name: 'Düzenleyen', value: executor ? `${executor}` : 'Bilinmiyor', inline: true },
                { name: 'Değişiklikler', value: changes.join('\n'), inline: false }
            ],
            footer: { text: `Kanal ID: ${newChannel.id}` }
        });
    }
};
