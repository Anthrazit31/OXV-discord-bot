const { SlashCommandBuilder, PermissionsBitField } = require('discord.js');
const Ticket = require('../../models/ticket');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ticketisimdegistir')
        .setDescription('Ticket kanalının ismini değiştirir.')
        .addStringOption(option =>
            option.setName('isim')
                .setDescription('Yeni kanal ismi')
                .setRequired(true)
        ),

    async execute(interaction) {
        // 1. Yetki Kontrolü (Staff Role)
        const staffRoleId = config.ticket.staffRoleId;
        if (!staffRoleId) {
            return interaction.reply({ content: '❌ Config dosyasında yetkili rolü ayarlanmamış.', ephemeral: true });
        }

        if (!interaction.member.roles.cache.has(staffRoleId)) {
            return interaction.reply({ content: '❌ Bu komutu kullanmak için yetkiniz yok.', ephemeral: true });
        }

        // 2. Kanal Kontrolü (Veritabanında var mı?)
        const ticket = await Ticket.findOne({ channelId: interaction.channel.id });
        if (!ticket) {
            // Fallback: Veritabanında yoksa bile, kanalın kategorisi ticket kategorilerinden biri mi?
            const validCategoryIds = Object.values(config.ticket.categories || {}).concat(Object.values(config.ticket.categoryIds || {})).concat([config.ticket.categoryId]);
            const isTicketChannel = validCategoryIds.includes(interaction.channel.parentId);

            if (!isTicketChannel) {
                return interaction.reply({ content: '❌ Bu komut sadece ticket kanallarında kullanılabilir.', ephemeral: true });
            }
        }

        // 3. İsim Değiştirme İşlemi
        const newName = interaction.options.getString('isim');

        try {
            await interaction.channel.setName(newName);
            await interaction.reply({ content: `✅ Ticket kanalının ismi **${newName}** olarak değiştirildi.` });
        } catch (error) {
            console.error('Kanal ismi değiştirme hatası:', error);
            await interaction.reply({ content: '❌ Kanal ismi değiştirilirken bir hata oluştu (Limit takılmış veya yetki yetersiz olabilir).', ephemeral: true });
        }
    }
};
