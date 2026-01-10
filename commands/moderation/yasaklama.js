const { ContextMenuCommandBuilder, ApplicationCommandType, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
const config = require('../../config');

module.exports = {
    data: new ContextMenuCommandBuilder()
        .setName('Yasaklama')
        .setType(ApplicationCommandType.User),

    async execute(interaction) {
        // Yetki kontrolü (Ban/Kick Staff)
        if (!config.moderation || !config.moderation.banKickStaffRole) {
            return interaction.reply({ content: '❌ Yasaklama yetkisi config dosyasında tanımlanmamış.', ephemeral: true });
        }

        const allowedRoles = Array.isArray(config.moderation.banKickStaffRole)
            ? config.moderation.banKickStaffRole
            : [config.moderation.banKickStaffRole];

        const hasPermission = allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId));

        if (!hasPermission) {
            return interaction.reply({ content: '❌ Bu komutu kullanmak için (Ban/Kick) yetkiniz yok.', ephemeral: true });
        }

        const targetUser = interaction.targetUser;

        // Modal oluştur
        const modal = new ModalBuilder()
            .setCustomId(`punishment_modal_${targetUser.id}`)
            .setTitle('Yasaklama Sebebi');

        const reasonInput = new TextInputBuilder()
            .setCustomId('punishment_reason')
            .setLabel('Yasaklama Sebebi')
            .setPlaceholder('Örn: Sunucu kurallarına uymaması, troll')
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(true);

        const typeInput = new TextInputBuilder()
            .setCustomId('punishment_type')
            .setLabel('Ceza Türü')
            .setPlaceholder('Örn: Ban,Blacklist vb.')
            .setStyle(TextInputStyle.Short)
            .setRequired(true);

        modal.addComponents(
            new ActionRowBuilder().addComponents(typeInput),
            new ActionRowBuilder().addComponents(reasonInput)
        );

        await interaction.showModal(modal);
    }
};
