const config = require('../../config');
const Logger = require('../../utils/logger');
const { EmbedBuilder } = require('discord.js');

module.exports = {
    name: 'guildMemberAdd',
    execute: async (member, client) => {
        // 1. INVITE TRACKER
        let inviter = null;
        let inviteCode = null;
        try {
            const guildInvites = await member.guild.invites.fetch();
            const ei = client.invites.get(member.guild.id);
            client.invites.set(member.guild.id, new Map(guildInvites.map((i) => [i.code, i.uses])));

            if (ei) {
                const invite = guildInvites.find((i) => ei.get(i.code) < i.uses);
                if (invite) {
                    inviter = invite.inviter;
                    inviteCode = invite.code;
                }
            }
        } catch (err) {
            console.error('Invite takibi hatası:', err);
        }

        // Log Invite
        Logger.log(member.guild, 'invite', {
            color: config.colors.success,
            title: 'Sunucuya Katıldı',
            description: `${member} sunucuya katıldı.`,
            thumbnail: member.user.displayAvatarURL(),
            fields: [
                { name: 'Kullanıcı', value: `${member.user.tag} (${member.id})`, inline: true },
                { name: 'Davet Eden', value: inviter ? `${inviter.tag} (${inviter.id})` : 'Bilinmiyor / Özel URL', inline: true },
                { name: 'Davet Kodu', value: inviteCode || 'Yok', inline: true },
                { name: 'Hesap Oluşturma', value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true }
            ]
        });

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
