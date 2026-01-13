const { ContextMenuCommandBuilder, ApplicationCommandType, PermissionFlagsBits } = require('discord.js');
const config = require('../../config');

module.exports = {
    data: new ContextMenuCommandBuilder()
        .setName('Mülakat Ver')
        .setType(ApplicationCommandType.User)
        .setType(ApplicationCommandType.User),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });

        const targetUser = interaction.targetUser;
        const targetMember = await interaction.guild.members.fetch(targetUser.id);

        if (!config.moderation || !config.moderation.interviewRole) {
            return interaction.editReply({ content: '❌ Mülakat rolü config dosyasında tanımlanmamış.', ephemeral: true });
        }

        // Yetki kontrolü (Register Staff veya Genel Staff)
        const allowedRoles = [];
        if (config.roles && config.roles.registerStaffRole) allowedRoles.push(config.roles.registerStaffRole);
        if (config.team && config.team.staffRole) {
            const staffRoles = Array.isArray(config.team.staffRole) ? config.team.staffRole : [config.team.staffRole];
            allowedRoles.push(...staffRoles);
        }

        const hasPermission =
            allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId)) ||
            interaction.member.permissions.has(PermissionFlagsBits.Administrator) ||
            config.guard.botOwnerIds.includes(interaction.user.id) ||
            (config.guard.whitelist && config.guard.whitelist.full.includes(interaction.user.id)) ||
            (config.guard.masterRole && (Array.isArray(config.guard.masterRole) ? config.guard.masterRole.some(id => interaction.member.roles.cache.has(id)) : interaction.member.roles.cache.has(config.guard.masterRole)));

        if (!hasPermission) {
            return interaction.reply({ content: '❌ Bu komutu kullanmak için yetkiniz yok.', ephemeral: true });
        }
        try {
            const interviewRole = interaction.guild.roles.cache.get(config.moderation.interviewRole);

            if (!interviewRole) {
                return interaction.editReply({ content: '❌ Mülakat rolü bulunamadı. Config dosyasındaki ID\'yi kontrol edin.', ephemeral: true });
            }

            await targetMember.roles.add(interviewRole);



            // Manual Log - Whitelist Log Kanalına
            const logChannel = interaction.guild.channels.cache.get(config.moderation.whitelistLogChannel);

            if (logChannel) {
                try {
                    await logChannel.send({
                        content: `${targetUser} Whitelist başvurunuz onaylanmıştır, lütfen en yakın zamanda <#1450591972099358740> kanalını takip ederek mülakata giriniz.`
                    });
                } catch (err) {
                    console.error('Log gönderilemedi:', err);
                }
            } else {
                console.warn(`Whitelist Log Kanalı bulunamadı: ${config.moderation.whitelistLogChannel}`);
            }

            // LOG: MÜLAKAT VER (Logger Utility)
            const Logger = require('../../utils/logger');
            Logger.log(interaction.guild, 'interview', {
                color: config.colors.success,
                title: 'Mülakat Rolü Verildi',
                description: `${interaction.user} tarafından ${targetUser} kullanıcısına mülakat rolü verildi.`,
                fields: [
                    { name: 'Kullanıcı', value: `${targetUser}`, inline: true },
                    { name: 'Yetkili', value: `${interaction.user}`, inline: true }
                ]
            });

            await interaction.editReply({
                content: `✅ ${targetUser} kullanıcısına mülakat rolü verildi ve bildirim gönderildi.`
            });

        } catch (error) {
            console.error('Mülakat Ver hatası:', error);
            await interaction.editReply({
                content: '❌ Bir hata oluştu. Botun rol hiyerarşisini ve yetkilerini kontrol edin.',
                ephemeral: true
            });

        }
    }
};
