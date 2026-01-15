const { EmbedBuilder, AuditLogEvent } = require('discord.js');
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

            // Audit Log Kontrolü (Member Disconnect)
            // Race condition önlemek için kısa bir bekleme ekliyoruz
            await new Promise(r => setTimeout(r, 2000));

            let executor = null;
            try {
                const auditLogs = await guild.fetchAuditLogs({
                    limit: 1,
                    type: AuditLogEvent.MemberDisconnect,
                });
                const entry = auditLogs.entries.first();
                if (entry && entry.target && entry.target.id === member.id && (now - entry.createdTimestamp) < 10000) { // Süreyi 10sn yaptım
                    executor = entry.executor;
                }
            } catch (e) { console.error('Voice Audit Log Error:', e); }

            const description = executor
                ? `${member}, **${executor}** tarafından **${oldState.channel.name}** ses kanalından atıldı.`
                : `${member} **${oldState.channel.name}** ses kanalından ayrıldı.`;

            const color = executor ? config.colors.warning : config.colors.error;

            Logger.log(guild, 'voice', {
                color: color,
                author: { name: member.user.tag, iconURL: member.user.displayAvatarURL() },
                description: description,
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

            // Audit Log Kontrolü (Member Move)
            // Race condition önlemek için kısa bir bekleme ekliyoruz
            await new Promise(r => setTimeout(r, 2000));

            let executor = null;
            try {
                const auditLogs = await guild.fetchAuditLogs({
                    limit: 1,
                    type: AuditLogEvent.MemberMove,
                });
                const entry = auditLogs.entries.first();
                if (entry && entry.target && entry.target.id === member.id && (now - entry.createdTimestamp) < 10000) { // Süreyi 10sn yaptım
                    executor = entry.executor;
                }
            } catch (e) { console.error('Voice Audit Log Error:', e); }

            const description = executor
                ? `${member}, **${executor}** tarafından ses kanalı değiştirildi.`
                : `${member} ses kanalı değiştirdi.`;

            Logger.log(guild, 'voice', {
                color: config.colors.warning,
                author: { name: member.user.tag, iconURL: member.user.displayAvatarURL() },
                description: description,
                fields: [
                    { name: 'Eski Kanal', value: `${oldState.channel.name}`, inline: true },
                    { name: 'Yeni Kanal', value: `${newState.channel.name}`, inline: true },
                    { name: 'Önceki Oda Süresi', value: durationStr, inline: true }
                ]
            });
        }
        // 4. Server Mute/Deaf Değişiklikleri
        else if (oldState.serverMute !== newState.serverMute || oldState.serverDeaf !== newState.serverDeaf) {
            const channel = newState.channel || oldState.channel;
            if (!channel) return; // Kanal yoksa log atamayız

            let actionTyp = '';
            let isAdd = false;
            let logTitle = '';
            let logColor = config.colors.warning;

            if (oldState.serverMute !== newState.serverMute) {
                actionTyp = 'Mute';
                isAdd = newState.serverMute;
                logTitle = isAdd ? 'Ses Susturuldu' : 'Susturma Kaldırıldı';
                logColor = isAdd ? config.colors.error : config.colors.success; // Kırmızı (ceza) / Yeşil (kaldırma)
            } else {
                actionTyp = 'Deaf';
                isAdd = newState.serverDeaf;
                logTitle = isAdd ? 'Sağırlaştırıldı' : 'Sağırlaştırma Kaldırıldı';
                logColor = isAdd ? config.colors.error : config.colors.success;
            }

            // Audit Log Kontrolü
            await new Promise(r => setTimeout(r, 2000));
            let executor = null;
            try {
                const auditLogs = await guild.fetchAuditLogs({
                    limit: 1,
                    type: AuditLogEvent.MemberUpdate,
                });
                const entry = auditLogs.entries.first();
                // Check if target matches and change exists
                if (entry && entry.target && entry.target.id === member.id && (now - entry.createdTimestamp) < 10000) {
                    const changeKey = actionTyp === 'Mute' ? 'mute' : 'deaf';
                    const change = entry.changes.find(c => c.key === changeKey);
                    if (change) {
                        executor = entry.executor;
                    }
                }
            } catch (e) { console.error('Voice Mute/Deaf Audit Log Error:', e); }

            const description = executor
                ? `**${member}**, **${executor}** tarafından ${newState.channel.name} kanalında **${logTitle}**.`
                : `**${member}**, ${newState.channel.name} kanalında **${logTitle}** (Yetkili bulunamadı veya bot işlemi).`;

            Logger.log(guild, 'voice', {
                color: logColor,
                author: { name: member.user.tag, iconURL: member.user.displayAvatarURL() },
                description: description,
                fields: [
                    { name: 'Kanal', value: `${channel.name}`, inline: true },
                    { name: 'Durum', value: isAdd ? 'Aktif' : 'Pasif', inline: true }
                ],
                footer: { text: `Kanal ID: ${channel.id}` }
            });
        }
    },
};
