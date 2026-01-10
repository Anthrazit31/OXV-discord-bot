const config = require('../../config');
const Logger = require('../../utils/logger');
const { EmbedBuilder } = require('discord.js');

module.exports = {
    name: 'guildMemberAdd',
    execute: async (member, client) => {
        // Auto Role
        if (config.roles && config.roles.unregisteredRole) {
            try {
                const role = member.guild.roles.cache.get(config.roles.unregisteredRole);
                if (role) {
                    await member.roles.add(role);
                    console.log(`[OTOROL] ${member.user.tag} kullanıcısına kayıtsız rolü verildi.`);
                } else {
                    console.error('[OTOROL] Config dosyasındaki kayıtsız rolü bulunamadı!');
                }
            } catch (err) {
                console.error(`[OTOROL] ${member.user.tag} kullanıcısına rol verilirken hata:`, err);
            }
        }
    }
};
