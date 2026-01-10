const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, PermissionsBitField } = require('discord.js');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ticket-kur')
        .setDescription('Ticket sistemini kurar ve paneli gönderir.')
        .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator),
    execute: async (interaction, client) => {
        const { titles, categories } = config.ticket;
        const iconUrl = interaction.guild.iconURL({ dynamic: true }) || client.user.displayAvatarURL();

        const embed = new EmbedBuilder()
            .setTitle(titles.main || 'Ticket Sistemi')
            .setDescription('**Destek Talebi Oluştur**\n\nLütfen yardım almak istediğiniz konuyu aşağıdaki menüden seçiniz. Yetkili ekibimiz en kısa sürede sizinle ilgilenecektir.')
            .setColor(config.colors.primary)
            .setThumbnail(iconUrl)
            .setImage('attachment://banner.png') // Banner resmi
            .setFooter({ text: titles.footer || 'Destek Sistemi', iconURL: client.user.displayAvatarURL() });

        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('ticket_select')
            .setPlaceholder('Bir kategori seçin...')
            .addOptions(
                {
                    label: categories.ic || 'IC Destek',
                    description: 'Oyun içi konularla ilgili destek almak için.',
                    value: 'ic',
                    emoji: config.emojis.chat // 🎮 yerine Chat
                },
                {
                    label: categories.ooc || 'OOC Destek',
                    description: 'Oyun dışı, genel konular veya şikayetler için.',
                    value: 'ooc',
                    emoji: config.emojis.info // 📢 yerine Info
                },
                {
                    label: categories.tech || 'Teknik ve Hata Destek',
                    description: 'Teknik sorunlar, bug bildirimleri ve hatalar için.',
                    value: 'tech',
                    emoji: config.emojis.tools // 🔧 yerine Tools
                },
                {
                    label: 'Seçimi Sıfırla',
                    description: 'Menü seçimini temizler.',
                    value: 'reset',
                    emoji: config.emojis.close // 🔄 yerine Close
                }
            );

        const row = new ActionRowBuilder().addComponents(selectMenu);

        await interaction.reply({ content: 'Ticket paneli hazırlanıyor...', ephemeral: true });

        // Dosyayı ekleyerek gönderiyoruz
        await interaction.channel.send({
            embeds: [embed],
            components: [row],
            files: ['./assets/banner.png']
        });

        await interaction.editReply({ content: 'Ticket paneli başarıyla gönderildi!' });
    }
};
