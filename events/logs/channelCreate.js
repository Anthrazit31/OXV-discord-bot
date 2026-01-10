const { AuditLogEvent } = require('discord.js');
const Logger = require('../../utils/logger');
const config = require('../../config');
const Guard = require('../../utils/guard');

module.exports = {
    name: 'channelCreate',
    async execute(channel) {
        if (!channel.guild) return;

        // --- GUARD KONTROL ---
        let executor = null;
        let logEntry = null;

        try {
            const fetchedLogs = await channel.guild.fetchAuditLogs({
                limit: 1,
                type: AuditLogEvent.ChannelCreate,
            });
            logEntry = fetchedLogs.entries.first();
            if (logEntry && logEntry.target.id === channel.id && Date.now() - logEntry.createdTimestamp < 5000) {
                executor = logEntry.executor;
            }
        } catch (e) {
            console.error('Audit Log Hatası:', e);
        }

        // Eğer işlemi yapan bir bot/kullanıcı tespit edildiyse ve işlem authorized değilse
        if (config.guard && config.guard.antiChannel && config.guard.antiChannel.enabled) {
            if (executor) {
                // Botun kendisi ise veya whitelist ise izin ver
                if (executor.id === channel.client.user.id || Guard.isWhitelisted(executor.id, 'channel')) {
                    // İzinli
                } else {
                    // İZİNSİZ İŞLEM!

                    // 1. Kanalı sil
                    try {
                        await channel.delete('Guard: İzinsiz kanal oluşturma');
                    } catch (err) {
                        console.error('Guard kanal silme hatası:', err);
                    }

                    // 2. Kullanıcıyı cezalandır
                    await Guard.punishUser(channel.guild, executor.id, 'İzinsiz Kanal Oluşturma');

                    // İşlem engellendiği için normal logu göndermeye gerek yok veya "Engellendi" diye log atılabilir.
                    // Guard.punishUser zaten guardLog'a atıyor.
                    return;
                }
            }
        }
        // ---------------------

        Logger.log(channel.guild, 'channel', {
            color: config.colors.success,
            title: 'Kanal Oluşturuldu',
            description: `**${channel.name}** kanalı oluşturuldu.`,
            fields: [
                { name: 'Kanal Türü', value: `${channel.type}`, inline: true },
                { name: 'Oluşturan', value: executor ? `${executor}` : 'Bilinmiyor', inline: true }
            ],
            footer: { text: `Kanal ID: ${channel.id}` }
        });
    }
};
