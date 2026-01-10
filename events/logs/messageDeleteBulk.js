const { AuditLogEvent } = require('discord.js');
const Logger = require('../../utils/logger');
const config = require('../../config');

module.exports = {
    name: 'messageDeleteBulk',
    async execute(messages, channel) {
        if (!channel.guild) return;

        // Transcript oluştur
        const transcript = messages.map(m => `[${m.createdAt.toLocaleString()}] ${m.author ? m.author.tag : 'Bilinmeyen Kullanıcı'} (${m.author ? m.author.id : '?'}) : ${m.content} ${m.attachments.size > 0 ? '(Görsel/Dosya)' : ''}`).join('\n');

        const buffer = Buffer.from(transcript, 'utf-8');
        const transcriptFile = { attachment: buffer, name: `deleted-messages-${channel.name}-${Date.now()}.txt` };

        // Kim sildi? (Audit Log)
        let executor = null;
        try {
            const fetchedLogs = await channel.guild.fetchAuditLogs({
                limit: 1,
                type: AuditLogEvent.MessageBulkDelete,
            });
            const deletionLog = fetchedLogs.entries.first();

            // Log zaman kontrolü (Son 5 saniye)
            if (deletionLog &&
                deletionLog.extra.channel.id === channel.id &&
                Date.now() - deletionLog.createdTimestamp < 5000) {
                executor = deletionLog.executor;
            }
        } catch (e) { }

        Logger.log(channel.guild, 'message', {
            color: config.colors.error,
            title: 'Toplu Mesaj Silme',
            description: `**${channel}** kanalında **${messages.size}** adet mesaj silindi.`,
            fields: [
                { name: 'Kanal', value: `${channel}`, inline: true },
                { name: 'Silen Yetkili', value: executor ? `${executor}` : 'Bilinmiyor', inline: true },
                { name: 'Mesaj Sayısı', value: `${messages.size}`, inline: true }
            ],
            files: [transcriptFile],
            footer: { text: 'Silinen mesajların detayları ekteki dosyada mevcuttur.' }
        });
    },
};
