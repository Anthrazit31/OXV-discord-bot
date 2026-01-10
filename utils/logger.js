const { EmbedBuilder, WebhookClient } = require('discord.js');
const config = require('../config');

class Logger {
    static async log(guild, type, data) {
        if (!guild || !config.logs || !config.logs.channels) return;

        const logConfig = config.logs.channels[type];
        if (!logConfig) return;

        // Yapılandırmayı ayrıştır (String ise sadece isim, Object ise detaylı ayar)
        let channelName = null;
        let webhookUrl = null;

        if (typeof logConfig === 'string') {
            channelName = logConfig;
        } else if (typeof logConfig === 'object') {
            channelName = logConfig.name;
            webhookUrl = logConfig.webhook;
        }

        // 1. Webhook Loglama (Varsa Öncelikli)
        if (webhookUrl && webhookUrl.startsWith('http')) {
            try {
                const webhookClient = new WebhookClient({ url: webhookUrl });

                const embedWebhook = new EmbedBuilder()
                    .setColor(data.color || config.colors.info)
                    .setTimestamp();

                if (data.title) embedWebhook.setTitle(data.title);
                if (data.description) embedWebhook.setDescription(data.description);
                if (data.fields) embedWebhook.addFields(data.fields);
                if (data.author) embedWebhook.setAuthor(data.author);
                if (data.thumbnail) embedWebhook.setThumbnail(data.thumbnail);
                if (data.image) embedWebhook.setImage(data.image);
                if (data.footer) embedWebhook.setFooter(data.footer);

                if (!data.footer) {
                    embedWebhook.setFooter({ text: `Log Tipi: ${type}` });
                }

                await webhookClient.send({
                    username: 'Sunucu Logları',
                    avatarURL: guild.iconURL(),
                    embeds: [embedWebhook],
                    files: data.files || []
                });
            } catch (webhookError) {
                console.error(`[LOGGER] Webhook log hatası (${type}):`, webhookError);
            }
        }

        // 2. Yerel Kanal Loglama (Kanal ismi varsa)
        if (channelName) {
            const channel = guild.channels.cache.find(c => c.name === channelName || c.id === channelName);
            if (channel) {
                const embed = new EmbedBuilder()
                    .setColor(data.color || config.colors.info)
                    .setTimestamp();

                if (data.title) embed.setTitle(data.title);
                if (data.description) embed.setDescription(data.description);
                if (data.fields) embed.addFields(data.fields);
                if (data.author) embed.setAuthor(data.author);
                if (data.thumbnail) embed.setThumbnail(data.thumbnail);
                if (data.image) embed.setImage(data.image);
                if (data.footer) embed.setFooter(data.footer);

                try {
                    await channel.send({
                        embeds: [embed],
                        files: data.files || []
                    });
                } catch (error) {
                    // Webhook varsa hata basma, yoksa bas
                    if (!webhookUrl) console.error(`[LOGGER] Log gönderilemedi (${type}):`, error);
                }
            }
        }
    }
}

module.exports = Logger;
