const { SlashCommandBuilder, EmbedBuilder, PermissionsBitField, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder, ComponentType } = require('discord.js');
const Ticket = require('../../models/ticket');
const config = require('../../config');
const StatsManager = require('../../utils/statsManager'); // StatsManager eklendi

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ticketistatistik')
        .setDescription('Yetkililerin ticket devralma istatistiklerini gösterir.'),

    async execute(interaction) {
        try {
            await interaction.deferReply();

            // YETKİ KONTROLÜ
            if (config.ticket.staffRoleId) {
                const allowedRoles = Array.isArray(config.ticket.staffRoleId) ? config.ticket.staffRoleId : [config.ticket.staffRoleId];
                const hasPermission = allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId)) ||
                    interaction.member.permissions.has(PermissionsBitField.Flags.Administrator);

                if (!hasPermission) {
                    return interaction.editReply({ content: 'Bu komutu kullanmak için yetkiniz yok.' });
                }
            }

            // StatsManager'dan verileri çek (DB yerine JSON)
            const stats = StatsManager.getTicketLeaderboard();

            if (stats.length === 0) {
                return interaction.editReply({ content: 'Henüz herhangi bir ticket devralınmamış.' });
            }

            const { generateStatsImage } = require('../../utils/statsImageGenerator');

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
            // generateStatsImage artık title ve countLabel parametreleri alıyor
            const imageBuffer = await generateStatsImage(currentData, currentPage, interaction.client, 'EN FAZLA TICKETLA İLGİLENEN KULLANICILAR', 'claim');
            const attachment = new AttachmentBuilder(imageBuffer, { name: 'stats.png' });

            const message = await interaction.editReply({
                content: `**Ticket İstatistikleri - Sayfa ${currentPage}/${totalPages}**`,
                files: [attachment],
                components: generateComponents(currentPage)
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
                    const newImage = await generateStatsImage(newData, currentPage, interaction.client, 'EN FAZLA TICKETLA İLGİLENEN KULLANICILAR', 'claim');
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
            if (error.code === 10062 || error.code === 40060) return; // Sessizce yok say

            console.error('İstatistik hatası:', error);

            if (interaction.deferred || interaction.replied) {
                await interaction.editReply({ content: 'İstatistikler alınırken bir hata oluştu.' }).catch(() => { });
            } else {
                await interaction.reply({ content: 'İstatistikler alınırken bir hata oluştu.', ephemeral: true }).catch(() => { });
            }
        }
    }
};
