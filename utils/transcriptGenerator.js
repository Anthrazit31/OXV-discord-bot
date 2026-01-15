const discord = require('discord.js');
const moment = require('moment');
require('moment-duration-format');
moment.locale('tr');
const axios = require('axios');

const sharp = require('sharp');

// Image to Base64 Function
const getImageBase64 = async (url) => {
    try {
        const response = await axios.get(url, {
            responseType: 'arraybuffer',
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36' }
        });

        // Resize and compress image
        const buffer = await sharp(response.data)
            .resize({ width: 500, height: 500, fit: 'inside' }) // Max 500px dimension
            .jpeg({ quality: 60 }) // Convert to JPEG with 60% quality
            .toBuffer();

        const base64 = buffer.toString('base64');
        return `data:image/jpeg;base64,${base64}`;
    } catch (error) {
        console.error(`Görsel indirme hatası (${url}):`, error.message);
        return url; // Fallback to URL
    }
};

/**
 * @param {discord.TextChannel} channel
 * @param {discord.Collection<string, discord.Message>} messages
 * @returns {Promise<string>} HTML content
 */
async function generateTranscript(channel, messages) {
    const sortedMessages = messages.sort((a, b) => a.createdTimestamp - b.createdTimestamp);

    let html = `
    <!DOCTYPE html>
    <html lang="tr">
    <head>
        <meta charset="UTF-8">
        <title>Transcript - ${channel.name}</title>
        <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #36393f; color: #dcddde; padding: 20px; }
            .header { border-bottom: 1px solid #4f545c; padding-bottom: 10px; margin-bottom: 20px; }
            .guild-name { font-size: 24px; font-weight: bold; color: #fff; }
            .channel-name { font-size: 18px; color: #b9bbbe; }
            .message { display: flex; margin-bottom: 20px; padding: 10px; border-radius: 5px; }
            .message:hover { background-color: #32353b; }
            .avatar { width: 40px; height: 40px; border-radius: 50%; margin-right: 15px; }
            .content { flex: 1; }
            .username { font-weight: bold; color: #fff; display: inline-block; margin-right: 5px; }
            .timestamp { font-size: 12px; color: #72767d; display: inline-block; }
            .text { margin-top: 5px; white-space: pre-wrap; word-wrap: break-word; }
            .attachment { margin-top: 10px; }
            .attachment img { max-width: 400px; max-height: 400px; border-radius: 5px; cursor: pointer; }
            .attachment video { max-width: 400px; max-height: 400px; border-radius: 5px; outline: none; }
            .embed { border-left: 4px solid #202225; background: #2f3136; padding: 10px; margin-top: 5px; border-radius: 4px; max-width: 520px; }
            .embed-title { font-weight: bold; color: #fff; margin-bottom: 5px; }
            .embed-desc { color: #dcddde; font-size: 14px; }
            .reply-info { font-size: 12px; color: #b9bbbe; margin-bottom: 5px; display: flex; align-items: center; }
            .reply-icon { margin-right: 5px; font-size: 10px; }
            .deleted-message { font-style: italic; color: #a0a0a0; }
        </style>
    </head>
    <body>
        <div class="header">
            <div class="guild-name">${channel.guild.name}</div>
            <div class="channel-name">#${channel.name} - ${moment().format('LLLL')}</div>
            <div class="channel-name">Toplam Mesaj: ${sortedMessages.size}</div>
        </div>
    `;

    for (const msg of sortedMessages.values()) {
        const avatarUrl = msg.author ? (msg.author.displayAvatarURL({ dynamic: true, size: 64 }) || 'https://cdn.discordapp.com/embed/avatars/0.png') : 'https://cdn.discordapp.com/embed/avatars/0.png';
        const username = msg.author ? msg.author.username : 'Bilinmeyen Kullanıcı';
        const content = msg.content ?
            msg.content.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>')
            : '';
        const timestamp = moment(msg.createdTimestamp).format('DD/MM/YYYY HH:mm:ss');

        let attachmentsHtml = '';
        if (msg.attachments.size > 0) {
            for (const attachment of msg.attachments.values()) {
                const isImage = attachment.contentType && attachment.contentType.startsWith('image/');
                const isVideo = attachment.contentType && attachment.contentType.startsWith('video/');

                if (isImage) {
                    const base64 = await getImageBase64(attachment.url);
                    attachmentsHtml += `<div class="attachment"><a href="${attachment.url}" target="_blank"><img src="${base64}" alt="Attachment"></a></div>`;
                } else if (isVideo) {
                    attachmentsHtml += `<div class="attachment"><video controls src="${attachment.url}"></video></div>`;
                } else {
                    attachmentsHtml += `<div class="attachment"><a href="${attachment.url}" target="_blank">Dosya: ${attachment.name}</a></div>`;
                }
            }
        }

        let embedsHtml = '';
        if (msg.embeds.length > 0) {
            for (const embed of msg.embeds) {
                const color = embed.hexColor || '#202225';

                let mediaHtml = '';
                if (embed.image) {
                    const base64 = await getImageBase64(embed.image.url);
                    mediaHtml += `<div class="attachment"><a href="${embed.image.url}" target="_blank"><img src="${base64}" alt="Embed Image"></a></div>`;
                }
                if (embed.thumbnail) {
                    const base64 = await getImageBase64(embed.thumbnail.url);
                    mediaHtml += `<div class="attachment"><a href="${embed.thumbnail.url}" target="_blank"><img src="${base64}" alt="Embed Thumbnail" style="max-width: 150px;"></a></div>`;
                }
                if (embed.video) {
                    mediaHtml += `<div class="attachment"><video controls src="${embed.video.url}"></video></div>`;
                }

                embedsHtml += `
                <div class="embed" style="border-left-color: ${color}">
                    ${embed.title ? `<div class="embed-title">${embed.title}</div>` : ''}
                    ${embed.description ? `<div class="embed-desc">${embed.description.replace(/\n/g, '<br>')}</div>` : ''}
                    ${mediaHtml}
                </div>`;
            }
        }

        html += `
        <div class="message">
            <img src="${avatarUrl}" class="avatar" alt="Avatar">
            <div class="content">
                <div>
                    <span class="username">${username}</span>
                    <span class="timestamp">${timestamp}</span>
                </div>
                <div class="text">${content}</div>
                ${attachmentsHtml}
                ${embedsHtml}
            </div>
        </div>
        `;
    }

    html += `
    </body>
    </html>
    `;

    return html;
}

/**
 * @param {string} title 
 * @param {string} executor 
 * @param {string} target 
 * @param {string} channel 
 * @param {string} reason 
 * @param {string} duration 
 * @returns {discord.EmbedBuilder}
 */
function createLogEmbed(title, executor, target, channel, reason, duration) {
    const embed = new discord.EmbedBuilder()
        .setTitle(title)
        .setColor('#5865F2') // Default color, can be changed
        .setTimestamp();

    if (executor) embed.addFields({ name: '👤 İşlemi Yapan', value: `${executor}`, inline: true });
    if (target) embed.addFields({ name: '🎯 Hedef', value: `${target}`, inline: true });
    if (channel) embed.addFields({ name: '📺 Kanal', value: `${channel}`, inline: true });
    if (duration) embed.addFields({ name: '⏱️ Süre', value: `${duration}`, inline: true });
    if (reason) embed.addFields({ name: '📄 Detay/Sebep', value: `\`\`\`${reason}\`\`\``, inline: false });

    return embed;
}

module.exports = { generateTranscript, createLogEmbed };
