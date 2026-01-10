const { EmbedBuilder } = require('discord.js');
const Logger = require('../../utils/logger');
const config = require('../../config');

module.exports = {
    name: 'voiceStateUpdate',
    async execute(oldState, newState) {
        if (oldState.member.user.bot) return; // Botları yoksay

        const guild = newState.guild;
        const member = newState.member;

        // 1. Odaya Katılma
        if (!oldState.channelId && newState.channelId) {
            Logger.log(guild, 'voice', {
                color: config.colors.success,
                author: { name: member.user.tag, iconURL: member.user.displayAvatarURL() },
                description: `${member} **${newState.channel.name}** ses kanalına katıldı.`,
                footer: { text: `Kanal ID: ${newState.channelId}` }
            });
        }
        // 2. Odadan Ayrılma
        else if (oldState.channelId && !newState.channelId) {
            Logger.log(guild, 'voice', {
                color: config.colors.error,
                author: { name: member.user.tag, iconURL: member.user.displayAvatarURL() },
                description: `${member} **${oldState.channel.name}** ses kanalından ayrıldı.`,
                footer: { text: `Kanal ID: ${oldState.channelId}` }
            });
        }
        // 3. Oda Değiştirme
        else if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
            Logger.log(guild, 'voice', {
                color: config.colors.warning,
                author: { name: member.user.tag, iconURL: member.user.displayAvatarURL() },
                description: `${member} ses kanalı değiştirdi.`,
                fields: [
                    { name: 'Eski Kanal', value: `${oldState.channel.name}`, inline: true },
                    { name: 'Yeni Kanal', value: `${newState.channel.name}`, inline: true }
                ]
            });
        }
        // 4. Durum Değişikliği (Mute/Deaf/Stream) -> Çok spam olabilir, istenirse eklenir. Şimdilik geçiyorum.
    },
};
