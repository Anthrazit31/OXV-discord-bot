const { EmbedBuilder } = require('discord.js');
const Logger = require('../../utils/logger');
const config = require('../../config');

module.exports = {
    name: 'guildMemberRemove',
    async execute(member) {
        const guild = member.guild;

        // Kick kontrolü (Guard kısmında var ama burada genel çıkış logu)
        // Eğer kick ise audit logdan anlaşılır ama basit tutalım: Ayrıldı.

        Logger.log(guild, 'joinLeave', {
            color: config.colors.error,
            author: { name: 'Sunucudan Ayrıldı', iconURL: member.user.displayAvatarURL() },
            description: `${member} (**${member.user.tag}**) sunucudan ayrıldı.`,
            fields: [
                { name: 'Üye Sayısı', value: `${guild.memberCount}`, inline: true }
            ],
            footer: { text: `ID: ${member.id}` }
        });
    },
};
