const { ContextMenuCommandBuilder, ApplicationCommandType, PermissionFlagsBits } = require('discord.js');
const config = require('../../config');

module.exports = {
    data: new ContextMenuCommandBuilder()
        .setName('Mülakat Al')
        .setType(ApplicationCommandType.User)
        .setType(ApplicationCommandType.User),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });

        // Yetki Kontrolü
        let allowedRoles = [];
        // StaffRole 
        if (config.team && config.team.staffRole) {
            allowedRoles = allowedRoles.concat(Array.isArray(config.team.staffRole) ? config.team.staffRole : [config.team.staffRole]);
        }
        // PunishmentStaffRole (Opsiyonel, mülakat yetkilisi varsa o da eklenebilir ama genelde staff yapar)
        if (config.moderation && config.moderation.punishmentStaffRole) {
            allowedRoles = allowedRoles.concat(Array.isArray(config.moderation.punishmentStaffRole) ? config.moderation.punishmentStaffRole : [config.moderation.punishmentStaffRole]);
        }

        const hasPermission = allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId));

        // Eğer yönetici yetkisi varsa da geçsin (fallback)
        if (!hasPermission && !interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return interaction.editReply({ content: '❌ Bu komutu kullanmak için yetkiniz yok.', ephemeral: true });
        }

        const targetUser = interaction.targetUser;
        const targetMember = await interaction.guild.members.fetch(targetUser.id);

        if (!config.moderation || !config.moderation.interviewRole) {
            return interaction.editReply({ content: '❌ Mülakat rolü config dosyasında tanımlanmamış.', ephemeral: true });
        }

        try {
            const interviewRole = interaction.guild.roles.cache.get(config.moderation.interviewRole);

            if (!interviewRole) {
                return interaction.editReply({ content: '❌ Mülakat rolü bulunamadı. Config dosyasındaki ID\'yi kontrol edin.', ephemeral: true });
            }

            if (!targetMember.roles.cache.has(interviewRole.id)) {
                return interaction.editReply({ content: `⚠️ ${targetUser} kullanıcısında zaten mülakat rolü yok.`, ephemeral: true });
            }

            await targetMember.roles.remove(interviewRole);

            await interaction.editReply({
                content: `✅ ${targetUser} kullanıcısından mülakat rolü alındı.`,
                ephemeral: true
            });

            // LOG: MÜLAKAT AL
            const Logger = require('../../utils/logger');
            Logger.log(interaction.guild, 'interview', {
                color: config.colors.warning,
                title: 'Mülakat Rolü Alındı',
                description: `${interaction.user} tarafından ${targetUser} kullanıcısından mülakat rolü alındı.`,
                fields: [
                    { name: 'Kullanıcı', value: `${targetUser}`, inline: true },
                    { name: 'Yetkili', value: `${interaction.user}`, inline: true }
                ]
            });

        } catch (error) {
            console.error('Mülakat Al hatası:', error);
            await interaction.editReply({
                content: '❌ Bir hata oluştu. Botun rol hiyerarşisini ve yetkilerini kontrol edin.',
                ephemeral: true
            });
        }
    }
};
