const { SlashCommandBuilder, EmbedBuilder, PermissionsBitField } = require('discord.js');
const Ticket = require('../../models/ticket');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ticketistatistik')
        .setDescription('Yetkililerin ticket devralma istatistiklerini gösterir.'),

    async execute(interaction) {
        try {
            await interaction.deferReply();

            // Veritabanından tüm ticketları çek
            const stats = await Ticket.aggregate([
                { $match: { claimedBy: { $exists: true, $ne: null } } },
                { $group: { _id: "$claimedBy", count: { $sum: 1 } } },
                { $sort: { count: -1 } }
                // Limit kaldırıldı, tümünü çekiyoruz
            ]);

            if (stats.length === 0) {
                return interaction.editReply({ content: 'Henüz herhangi bir ticket devralınmamış.' });
            }

            const { generateStatsImage } = require('../../utils/statsImageGenerator');
            const { ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder, ComponentType } = require('discord.js');

            const ITEMS_PER_PAGE = 10;
            let currentPage = 1;
            const totalPages = Math.ceil(stats.length / ITEMS_PER_PAGE);

            const getPageData = (page) => {
                const startIndex = (page - 1) * ITEMS_PER_PAGE;
                const endIndex = startIndex + ITEMS_PER_PAGE;
                return stats.slice(startIndex, endIndex);
            };

            const generateComponents = (page) => {
                const row = new ActionRowBuilder();

                const prevBtn = new ButtonBuilder()
                    .setCustomId('stats_prev')
                    .setEmoji('1461246440159576280') // <:leftarrow:1461246440159576280>
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page === 1);

                const nextBtn = new ButtonBuilder()
                    .setCustomId('stats_next')
                    .setEmoji('1461246431972298876') // <:rightarrow:1461246431972298876>
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page === totalPages);

                row.addComponents(prevBtn, nextBtn);
                return [row];
            };

            // Initial Render
            const currentData = getPageData(currentPage);
            const imageBuffer = await generateStatsImage(currentData, currentPage, interaction.client);
            const attachment = new AttachmentBuilder(imageBuffer, { name: 'stats.png' });

            const message = await interaction.editReply({
                content: `**Ticket İstatistikleri - Sayfa ${currentPage}/${totalPages}**`,
                files: [attachment],
                components: totalPages > 1 ? generateComponents(currentPage) : []
            });

            if (totalPages > 1) {
                const collector = message.createMessageComponentCollector({
                    componentType: ComponentType.Button,
                    time: 60000
                });

                collector.on('collect', async (i) => {
                    if (i.user.id !== interaction.user.id) {
                        return i.reply({ content: 'Bu butonları sadece komutu kullanan kişi kullanabilir.', ephemeral: true });
                    }

                    if (i.customId === 'stats_prev') {
                        if (currentPage > 1) currentPage--;
                    } else if (i.customId === 'stats_next') {
                        if (currentPage < totalPages) currentPage++;
                    }

                    await i.deferUpdate();

                    const newData = getPageData(currentPage);
                    const newImage = await generateStatsImage(newData, currentPage, interaction.client);
                    const newAttachment = new AttachmentBuilder(newImage, { name: 'stats.png' });

                    await interaction.editReply({
                        content: `**Ticket İstatistikleri - Sayfa ${currentPage}/${totalPages}**`,
                        files: [newAttachment],
                        components: generateComponents(currentPage)
                    });
                });

                collector.on('end', () => {
                    interaction.editReply({ components: [] }).catch(() => { });
                });
            }

        } catch (error) {
            console.error('İstatistik hatası:', error);
            if (error.code === 10062 || error.code === 40060) return;

            if (interaction.deferred || interaction.replied) {
                await interaction.editReply({ content: 'İstatistikler alınırken bir hata oluştu.' }).catch(() => { });
            } else {
                await interaction.reply({ content: 'İstatistikler alınırken bir hata oluştu.', ephemeral: true }).catch(() => { });
            }
        }
    }
};
