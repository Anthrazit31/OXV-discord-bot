const { ContextMenuCommandBuilder, ApplicationCommandType, PermissionFlagsBits, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
const config = require('../../config');

module.exports = {
    data: new ContextMenuCommandBuilder()
        .setName('Whitelist Red')
        .setType(ApplicationCommandType.User)
        .setType(ApplicationCommandType.User),

    async execute(interaction) {
        // Yetki Kontrolü
        let allowedRoles = [];
        if (config.team && config.team.staffRole) {
            allowedRoles = allowedRoles.concat(Array.isArray(config.team.staffRole) ? config.team.staffRole : [config.team.staffRole]);
        }

        const hasPermission = allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId));

        if (!hasPermission && !interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({ content: '❌ Bu komutu kullanmak için yetkiniz yok.', ephemeral: true });
        }

        const targetUser = interaction.targetUser;

        // Modal oluştur - Sebep sorma
        const modal = new ModalBuilder()
            .setCustomId(`whitelist_red_modal_${targetUser.id}`)
            .setTitle('Whitelist Red Sebebi');

        const reasonInput = new TextInputBuilder()
            .setCustomId('rejection_reason')
            .setLabel('Red Sebebi')
            .setPlaceholder('Örn: Başvuru formu eksik doldurulmuş')
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(true);

        modal.addComponents(
            new ActionRowBuilder().addComponents(reasonInput)
        );

        await interaction.showModal(modal);
    }
};
