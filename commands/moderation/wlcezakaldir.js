const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config');
const PunishmentTimer = require('../../models/punishment_timer');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('wlcezakaldır')
        .setDescription('Kullanıcının whitelist cezasını manuel olarak kaldırır')
        .addUserOption(option =>
            option.setName('kullanıcı')
                .setDescription('Cezası kaldırılacak kullanıcı')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('sebep')
                .setDescription('Kaldırma sebebi')
                .setRequired(true)),

    async execute(interaction) {
        await interaction.deferReply();

        // Yetki kontrolü (Punishment Staff)
        if (config.moderation && config.moderation.punishmentStaffRole) {
            const allowedRoles = Array.isArray(config.moderation.punishmentStaffRole)
                ? config.moderation.punishmentStaffRole
                : [config.moderation.punishmentStaffRole];
            const hasPermission =
                allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId)) ||
                config.guard.botOwnerIds.includes(interaction.user.id) ||
                (config.guard.whitelist && config.guard.whitelist.full.includes(interaction.user.id)) ||
                (config.guard.masterRole && (Array.isArray(config.guard.masterRole) ? config.guard.masterRole.some(id => interaction.member.roles.cache.has(id)) : interaction.member.roles.cache.has(config.guard.masterRole)));

            if (!hasPermission) {
                return interaction.editReply({ content: '❌ Bu komutu kullanmak için yetkiniz yok.' });
            }
        }

        const targetUser = interaction.options.getUser('kullanıcı');
        const reason = interaction.options.getString('sebep');
        const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);

        // Aktif cezayı bul
        const punishment = await PunishmentTimer.findOne({
            guildId: interaction.guild.id,
            userId: targetUser.id,
            type: 'wl_ceza',
            active: true
        });

        if (!punishment) {
            return interaction.editReply({ content: `❌ ${targetUser} kullanıcısının aktif bir whitelist cezası bulunmuyor.` });
        }

        try {
            if (targetMember) {
                // Kaydedilen (alınan) rolleri geri ver
                if (punishment.rolesRemoved && punishment.rolesRemoved.length > 0) {
                    for (const roleId of punishment.rolesRemoved) {
                        const role = interaction.guild.roles.cache.get(roleId);
                        if (role && !targetMember.roles.cache.has(roleId)) {
                            await targetMember.roles.add(roleId).catch(() => { });
                        }
                    }
                }

                // Karakter onay rolünü (Whitelist) explicitly geri ver
                const karakterOnayRole = config.punishmentSystem.karakterOnayRole;
                if (karakterOnayRole && !targetMember.roles.cache.has(karakterOnayRole)) {
                    await targetMember.roles.add(karakterOnayRole).catch(() => { });
                }
            }

            // Cezayı veritabanında pasif yap
            punishment.active = false;
            await punishment.save();

            const Punishment = require('../../models/punishment');

            // Kullanıcının SON ceza ID'sini bulalım (Referans için)
            const lastPunishment = await Punishment.findOne({
                guildId: interaction.guild.id,
                targetUserId: targetUser.id,
                punishmentType: { $regex: 'WHITELIST CEZASI' }
            }).sort({ date: -1 });

            const refId = lastPunishment ? `#${lastPunishment.punishmentId}` : 'Bulunamadı';

            // Log Embed (Modern Tasarım - Yeşil)
            const logEmbed = new EmbedBuilder()
                .setColor('#2ecc71')
                .setAuthor({ name: 'Whitelist Cezası Kaldırıldı', iconURL: interaction.guild.iconURL() })
                .setDescription(`✅ ${interaction.user} tarafından ${targetUser} kullanıcısının whitelist cezası <t:${Math.floor(Date.now() / 1000)}:R> kaldırıldı.`)
                .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
                .addFields(
                    { name: '📌 İşlem', value: 'WL Cezası Kaldırma', inline: false },
                    { name: '👤 Kullanıcı', value: `${targetUser}\n(${targetUser.id})`, inline: false },
                    { name: '🛡️ Yetkili', value: `${interaction.user}`, inline: false },
                    { name: '📝 Sebep', value: `\`\`\`${reason}\`\`\``, inline: false },
                    { name: '🔗 Referans Ceza ID', value: `\`${refId}\``, inline: true }
                )
                .setFooter({ text: `${config.branding.name} | Ceza Sistemi | Ref ID: ${refId}` })
                .setTimestamp();

            // Log kanalına gönder
            const logChannel = interaction.guild.channels.cache.get(config.punishmentSystem.whitelistCezaLogChannel);
            if (logChannel) {
                await logChannel.send({ embeds: [logEmbed] });
            }

            await interaction.editReply({ content: `✅ ${targetUser} kullanıcısının whitelist cezası başarıyla kaldırıldı. (Ref Ceza ID: ${refId})` });

        } catch (error) {
            console.error('WL Ceza kaldırma hatası:', error);
            await interaction.editReply({ content: '❌ İşlem gerçekleştirilirken bir hata oluştu.' });
        }
    }
};
