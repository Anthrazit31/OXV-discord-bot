const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config');
const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('clear')
        .setDescription('Belirtilen sayıda mesajı siler.')
        .addIntegerOption(option =>
            option.setName('sayı')
                .setDescription('Silinecek mesaj sayısı (1-100)')
                .setMinValue(1)
                .setMaxValue(100)
                .setRequired(true)),

    async execute(interaction) {
        // Yetki Kontrolü: PunishmentStaffRole
        let allowedRoles = [];
        if (config.moderation && config.moderation.punishmentStaffRole) {
            allowedRoles = Array.isArray(config.moderation.punishmentStaffRole)
                ? config.moderation.punishmentStaffRole
                : [config.moderation.punishmentStaffRole];
        }

        const hasPermission =
            allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId)) ||
            config.guard.botOwnerIds.includes(interaction.user.id) ||
            (config.guard.whitelist && config.guard.whitelist.full.includes(interaction.user.id)) ||
            (config.guard.masterRole && (Array.isArray(config.guard.masterRole) ? config.guard.masterRole.some(id => interaction.member.roles.cache.has(id)) : interaction.member.roles.cache.has(config.guard.masterRole)));

        if (!hasPermission && !interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({ content: '❌ Bu komutu kullanmak için yetkiniz yok.', ephemeral: true });
        }

        const amount = interaction.options.getInteger('sayı');

        try {
            await interaction.channel.bulkDelete(amount, true);
            await interaction.reply({ content: `✅ ${amount} mesaj silindi.`, ephemeral: true });

            // Log kayıt
            Logger.log(interaction.guild, 'clear', {
                color: config.colors.warning,
                title: 'Mesaj Temizleme (Clear)',
                description: `${interaction.user} tarafından ${interaction.channel} kanalında mesaj temizliği yapıldı.`,
                fields: [
                    { name: 'Yetkili', value: `${interaction.user.tag}`, inline: true },
                    { name: 'Kanal', value: `${interaction.channel.name}`, inline: true },
                    { name: 'Silinen Miktar', value: `${amount}`, inline: true }
                ]
            });

        } catch (error) {
            console.error('Clear hatası:', error);
            await interaction.reply({ content: '❌ Mesajlar silinirken hata oluştu (14 günden eski mesajlar toplu silinemez).', ephemeral: true });
        }
    }
};
