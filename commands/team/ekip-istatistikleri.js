const { SlashCommandBuilder, EmbedBuilder, PermissionsBitField, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder, ComponentType } = require('discord.js');
const StatsManager = require('../../utils/statsManager');
const { generateStatsImage } = require('../../utils/statsImageGenerator');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ekipistatistikleri')
        .setDescription('Yetkili ekip oluşturma istatistiklerini gösterir.')
        .addUserOption(option =>
            option.setName('kullanici')
                .setDescription('Belirli bir yetkilinin istatistiklerini gösterir.')
                .setRequired(false)
        ),

    async execute(interaction) {
        try {
            await interaction.deferReply();

            // YETKİ KONTROLÜ
            if (config.ticket.staffRoleId) { // Genelde ekip ve ticket yetkilisi aynıdır veya config.team.staffRole vardır. İkisini de kontrol edelim.
                const allowedRoles = [];
                if (config.team && config.team.staffRole) {
                    if (Array.isArray(config.team.staffRole)) allowedRoles.push(...config.team.staffRole);
                    else allowedRoles.push(config.team.staffRole);
                }
                if (config.ticket && config.ticket.staffRoleId) {
                    if (Array.isArray(config.ticket.staffRoleId)) allowedRoles.push(...config.ticket.staffRoleId);
                    else allowedRoles.push(config.ticket.staffRoleId);
                }

                const hasPermission = allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId)) ||
                    interaction.member.permissions.has(PermissionsBitField.Flags.Administrator);

                if (!hasPermission && allowedRoles.length > 0) {
                    return interaction.editReply({ content: 'Bu komutu kullanmak için yetkiniz yok.' });
                }
            }

            const targetUser = interaction.options.getUser('kullanici');

            // --- KULLANICI DETAY MODU ---
            if (targetUser) {
                const userStats = StatsManager.getUserTeamStats(targetUser.id);

                if (!userStats || userStats.count === 0) {
                    return interaction.editReply({ content: `${targetUser} kullanıcısının herhangi bir ekip oluşturma kaydı yok.` });
                }

                const embed = new EmbedBuilder()
                    .setColor(config.colors.info)
                    .setTitle(`${targetUser.username} - Ekip İstatistikleri`)
                    .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
                    .setDescription(`Toplam oluşturulan ekip: **${userStats.count}**`)
                    .setFooter({ text: 'Son 10 Ekip Listeleniyor' });

                // Son 10 ekibi listele
                const lastTeams = userStats.teams.slice(-10).reverse(); // Sondan başa
                const teamList = lastTeams.map(t => {
                    return `• **${t.name}** (<t:${Math.floor(new Date(t.date).getTime() / 1000)}:R>)`;
                }).join('\n');

                embed.addFields({ name: 'Son Oluşturulan Ekipler', value: teamList || 'Bilgi yok' });

                return interaction.editReply({ embeds: [embed] });
            }

            // --- LİDER TABLOSU MODU ---
            const stats = StatsManager.getTeamLeaderboard();

            if (stats.length === 0) {
                return interaction.editReply({ content: 'Henüz herhangi bir ekip oluşturulmamış.' });
            }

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
                    .setEmoji('1461246440159576280')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page === 1);

                const nextBtn = new ButtonBuilder()
                    .setCustomId('stats_next')
                    .setEmoji('1461246431972298876')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page === totalPages);

                row.addComponents(prevBtn, nextBtn);
                return [row]; // Always return row
            };

            const refreshImage = async (page) => {
                const currentData = getPageData(page);
                return await generateStatsImage(currentData, page, interaction.client, 'EN FAZLA EKİP AÇAN YETKİLİLER', 'ekip');
            };

            const imageBuffer = await refreshImage(currentPage);
            const attachment = new AttachmentBuilder(imageBuffer, { name: 'team_stats.png' });

            const message = await interaction.editReply({
                content: `**Ekip Oluşturma İstatistikleri - Sayfa ${currentPage}/${totalPages}**`,
                files: [attachment],
                components: generateComponents(currentPage)
            });

            if (totalPages > 1) {
                const collector = message.createMessageComponentCollector({
                    componentType: ComponentType.Button,
                    time: 60000
                });

                collector.on('collect', async (i) => {
                    if (i.user.id !== interaction.user.id) return i.reply({ content: 'Bu butonları başkası kullanamaz.', ephemeral: true });

                    if (i.customId === 'stats_prev') {
                        if (currentPage > 1) currentPage--;
                    } else if (i.customId === 'stats_next') {
                        if (currentPage < totalPages) currentPage++;
                    }

                    await i.deferUpdate();

                    const newImage = await refreshImage(currentPage);
                    const newAttachment = new AttachmentBuilder(newImage, { name: 'team_stats.png' });

                    await interaction.editReply({
                        content: `**Ekip Oluşturma İstatistikleri - Sayfa ${currentPage}/${totalPages}**`,
                        files: [newAttachment],
                        components: generateComponents(currentPage)
                    });
                });

                collector.on('end', () => {
                    interaction.editReply({ components: [] }).catch(() => { });
                });
            }

        } catch (error) {
            if (error.code === 10062 || error.code === 40060) return;
            console.error('Ekip istatistik hatası:', error);
            await interaction.editReply({ content: 'İstatistikler alınırken hata oluştu.' }).catch(() => { });
        }
    }
};
