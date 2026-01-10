const { SlashCommandBuilder } = require('discord.js');
const config = require('../../config');
const Punishment = require('../../models/punishment');
const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('blacklist-kaldır')
        .setDescription('Kullanıcıyı blacklistten çıkarır ve kayıtsıza atar.')
        .addUserOption(option =>
            option.setName('kullanıcı')
                .setDescription('Blacklistten çıkarılacak kullanıcı')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('sebep')
                .setDescription('Kaldırma sebebi')
                .setRequired(true)),
    async execute(interaction) {
        await interaction.deferReply();

        // Yetki Kontrolü (Blacklist Staff)
        if (config.moderation && config.moderation.blacklistStaffRole) {
            const allowedRoles = Array.isArray(config.moderation.blacklistStaffRole)
                ? config.moderation.blacklistStaffRole
                : [config.moderation.blacklistStaffRole];
            if (!allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId))) {
                return interaction.editReply({ content: '❌ Bu işlemi yapmak için yetkiniz yok.' });
            }
        }

        const targetUser = interaction.options.getUser('kullanıcı');
        const reason = interaction.options.getString('sebep');
        const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);

        if (!targetMember) {
            return interaction.editReply({ content: '❌ Kullanıcı sunucuda bulunamadı.' });
        }

        const blacklistRole = config.moderation.blacklistRole;
        const unregisteredRole = config.roles.unregisteredRole;

        try {
            // Blacklist'i al
            if (blacklistRole && targetMember.roles.cache.has(blacklistRole)) {
                await targetMember.roles.remove(blacklistRole);
            }

            // Unregistered ver
            if (unregisteredRole) {
                const unregArray = Array.isArray(unregisteredRole) ? unregisteredRole : [unregisteredRole];
                for (const roleId of unregArray) {
                    await targetMember.roles.add(roleId);
                }
            }

            // Opsiyonel: DB'ye UNBLACKLIST olarak kayıt atabiliriz ama şu anlık Punishment modeline UNBLACKLIST eklemiyorum, sadece log.
            // Fakat 'ceza bitti' gibi düşünülebilir. 

            // LOG
            Logger.log(interaction.guild, 'blacklist', {
                color: config.colors.success,
                title: 'Blacklist Kaldırıldı',
                description: `${interaction.user} tarafından ${targetUser} kullanıcısının blacklisti kaldırıldı.`,
                fields: [
                    { name: 'Kullanıcı', value: `${targetUser}`, inline: true },
                    { name: 'Sebep', value: reason, inline: true }
                ]
            });

            await interaction.editReply({ content: `✅ ${targetUser} blacklistten çıkarıldı ve kayıtsıza atıldı.` });

        } catch (error) {
            console.error('Blacklist Kaldır Hatası:', error);
            await interaction.editReply({ content: '❌ İşlem sırasında bir hata oluştu.' });
        }
    }
};
