const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, PermissionsBitField } = require('discord.js');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('donateticketkur')
        .setDescription('Donate ticket sistemini kurar ve paneli gönderir.')
        .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator),
    execute: async (interaction, client) => {
        const { titles, categories } = config.ticket;
        const iconUrl = interaction.guild.iconURL({ dynamic: true }) || client.user.displayAvatarURL();

        const embed = new EmbedBuilder()
            .setTitle('Donate İşlemleri')
            .setDescription('**Donate Talebi Oluştur**\n\nSatın alım işlemleri veya sorularınız için lütfen aşağıdaki menüden ilgili seçeneği seçiniz.')
            .setColor(config.colors.warning) // Farklılık olsun diye sarı (warning) yaptım, config.colors.primary de olabilir
            .setThumbnail(iconUrl)
            .setImage('attachment://banner.png')
            .setFooter({ text: titles.footer || 'Destek Sistemi', iconURL: client.user.displayAvatarURL() });

        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('ticket_select') // Aynı handler'ı kullanacak
            .setPlaceholder('Bir işlem seçin...')
            .addOptions(
                {
                    label: categories.donate_buy || 'Donate Satın Alım',
                    description: 'Donate paketleri ve satın alım işlemleri için.',
                    value: 'donate_buy',
                    emoji: '💎'
                },
                {
                    label: categories.donate_question || 'Donate Soru-Cevap',
                    description: 'Donate sistemi hakkında sorularınız için.',
                    value: 'donate_question',
                    emoji: '❔'
                },
                {
                    label: 'Seçimi Sıfırla',
                    description: 'Menü seçimini temizler.',
                    value: 'reset',
                    emoji: '🔄'
                }
            );

        const row = new ActionRowBuilder().addComponents(selectMenu);

        await interaction.reply({ content: 'Donate ticket paneli hazırlanıyor...', ephemeral: true });

        await interaction.channel.send({
            embeds: [embed],
            components: [row],
            files: ['./assets/banner.png']
        });

        // 📝 BURAYI DÜZENLE: Embed'in altına atılacak mesaj
        await interaction.channel.send({
            content: "|| @everyone || **Donate Ticket sistemine hoş geldiniz! Detaylı bilgi için yukarıdaki menüyü kullanabilirsiniz.\n Lütfen ticket açmadan önce donate sunucumuza giriniz. https://discord.gg/E5gX3GQxq8**"
        });

        await interaction.editReply({ content: 'Donate ticket paneli başarıyla gönderildi!' });
    }
};
