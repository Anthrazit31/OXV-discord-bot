const { EmbedBuilder } = require('discord.js');
const Logger = require('../../utils/logger');
const config = require('../../config');
const moment = require('moment');
require('moment-duration-format');

// Basit join time cache (Restartta sıfırlanır)
const voiceJoinTimes = new Map();

module.exports = {
    name: 'voiceStateUpdate',
    async execute(oldState, newState) {
        if (oldState.member.user.bot) return; // Botları yoksay

        const guild = newState.guild;
        const member = newState.member;
        const now = Date.now();

        // 1. Odaya Katılma
        if (!oldState.channelId && newState.channelId) {
            voiceJoinTimes.set(member.id, now);

            Logger.log(guild, 'voice', {
                color: config.colors.success,
                author: { name: member.user.tag, iconURL: member.user.displayAvatarURL() },
                description: `${member} **${newState.channel.name}** ses kanalına katıldı.`,
                footer: { text: `Kanal ID: ${newState.channelId}` }
            });
        }
        // 2. Odadan Ayrılma
        else if (oldState.channelId && !newState.channelId) {
            let durationStr = 'Bilinmiyor';
            if (voiceJoinTimes.has(member.id)) {
                const joinTime = voiceJoinTimes.get(member.id);
                const duration = now - joinTime;
                durationStr = moment.duration(duration).format("d [gün], h [saat], m [dakika], s [saniye]");
                voiceJoinTimes.delete(member.id);
            }

            Logger.log(guild, 'voice', {
                color: config.colors.error,
                author: { name: member.user.tag, iconURL: member.user.displayAvatarURL() },
                description: `${member} **${oldState.channel.name}** ses kanalından ayrıldı.`,
                fields: [
                    { name: 'Süre', value: durationStr, inline: true }
                ],
                footer: { text: `Kanal ID: ${oldState.channelId}` }
            });
        }
        // 3. Oda Değiştirme
        else if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
            // Oda değişince süreyi sıfırlamak mı gerekir yoksa devam mı? Genelde ayrı ayrı log istenir.
            // Ben burada ayrıldığı odanın süresini yazıp, yeni oda için timer başlatacağım.

            let durationStr = 'Bilinmiyor';
            if (voiceJoinTimes.has(member.id)) {
                const joinTime = voiceJoinTimes.get(member.id);
                const duration = now - joinTime;
                durationStr = moment.duration(duration).format("d [gün], h [saat], m [dakika], s [saniye]");
            }
            voiceJoinTimes.set(member.id, now); // Reset time for new channel

            Logger.log(guild, 'voice', {
                color: config.colors.warning,
                author: { name: member.user.tag, iconURL: member.user.displayAvatarURL() },
                description: `${member} ses kanalı değiştirdi.`,
                fields: [
                    { name: 'Eski Kanal', value: `${oldState.channel.name}`, inline: true },
                    { name: 'Yeni Kanal', value: `${newState.channel.name}`, inline: true },
                    { name: 'Önceki Oda Süresi', value: durationStr, inline: true }
                ]
            });
        }
    },
};
