const { EmbedBuilder, AuditLogEvent } = require('discord.js');
const Logger = require('../../utils/logger');
const config = require('../../config');

module.exports = {
    name: 'messageDelete',
    async execute(message) {
        if (!message.guild || message.aauthor?.bot) return; // Bot mesajlarını loglama (User bot flag null olabilir eğer fetch edemezse, optional chaining)

        // Mesaj içeriği yoksa (Görsel vs) ve attachment yoksa geç
        if (!message.content && message.attachments.size === 0) return;

        const guild = message.guild;

        // Kim sildi? (Audit Log denemesi - Her zaman kesin sonuç vermez)
        let executor = null;
        try {
            const fetchedLogs = await guild.fetchAuditLogs({
                limit: 1,
                type: AuditLogEvent.MessageDelete,
            });
            const deletionLog = fetchedLogs.entries.first();

            // Eğer log yeni ise (son 5 saniye) ve hedef kanal/mesaj uyuyorsa
            if (deletionLog &&
                deletionLog.target.id === message.author.id &&
                deletionLog.extra.channel.id === message.channel.id &&
                Date.now() - deletionLog.createdTimestamp < 5000) {
                executor = deletionLog.executor;
            }
        } catch (e) { }

        Logger.log(guild, 'message', {
            color: config.colors.error,
            author: { name: message.author ? message.author.tag : 'Bilinmeyen Kullanıcı', iconURL: message.author ? message.author.displayAvatarURL() : null },
            description: `**${message.channel}** kanalında bir mesaj silindi.`,
            fields: [
                { name: 'Mesaj Sahibi', value: `${message.author}`, inline: true },
                { name: 'Silen', value: executor ? `${executor}` : 'Bilinmiyor (Kendi silmiş olabilir)', inline: true },
                { name: 'İçerik', value: message.content ? message.content.substring(0, 1024) : '*(Sadece Görsel/Dosya)*', inline: false }
            ],
            footer: { text: `Mesaj ID: ${message.id}` }
        });
    },
};
