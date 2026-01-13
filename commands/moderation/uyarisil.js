const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('uyarısil')
        .setDescription('Kullanıcının uyarısını (x rolünü) azaltır veya siler')
        .addUserOption(option =>
            option.setName('kullanıcı')
                .setDescription('Uyarısı silinecek kullanıcı')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('miktar')
                .setDescription('Silinecek uyarı miktarı (x)')
                .setRequired(true)
                .setMinValue(1))
        .addStringOption(option =>
            option.setName('sebep')
                .setDescription('Uyarı silme sebebi')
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
        const amountToRemove = interaction.options.getInteger('miktar');
        const reason = interaction.options.getString('sebep');
        const targetMember = await interaction.guild.members.fetch(targetUser.id);

        const warningRoles = config.punishmentSystem.warningRoles;
        const warningRoleIds = Object.values(warningRoles);

        // Mevcut x miktarını bul
        let currentAmount = 0;
        for (const [key, roleId] of Object.entries(warningRoles)) {
            if (targetMember.roles.cache.has(roleId)) {
                currentAmount = parseInt(key.replace('x', ''));
                break;
            }
        }

        if (currentAmount === 0) {
            return interaction.editReply({ content: `❌ ${targetUser} üzerinde aktif bir uyarı bulunmuyor.` });
        }

        const newTotal = Math.max(0, currentAmount - amountToRemove);
        const newKey = `${newTotal}x`;
        const newRoleId = warningRoles[newKey];

        try {
            // Tüm x rollerini temizle
            for (const roleId of warningRoleIds) {
                if (targetMember.roles.cache.has(roleId)) {
                    await targetMember.roles.remove(roleId);
                }
            }

            // Eğer yeni toplam 0'dan büyükse yeni rolü ekle
            if (newTotal > 0 && newRoleId) {
                await targetMember.roles.add(newRoleId);
            }

            // Embed Oluştur (Modern Tasarım)
            const Punishment = require('../../models/punishment');

            // Kullanıcının SON ceza ID'sini bulalım (Referans için)
            const lastPunishment = await Punishment.findOne({
                guildId: interaction.guild.id,
                targetUserId: targetUser.id,
                punishmentType: { $regex: 'UYARI' } // Uyarı içeren son işlem
            }).sort({ date: -1 });

            const refId = lastPunishment ? `#${lastPunishment.punishmentId}` : 'Bulunamadı';

            // Embed Oluştur (Modern Tasarım)
            const logEmbed = new EmbedBuilder()
                .setColor('#2ecc71') // Yeşil
                .setAuthor({ name: 'Uyarı Kaldırıldı', iconURL: interaction.guild.iconURL() })
                .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
                .setDescription(`✅ ${interaction.user} tarafından ${targetUser} kullanıcısının uyarısı <t:${Math.floor(Date.now() / 1000)}:R> silindi.`)
                .addFields(
                    { name: '📌 İşlem', value: 'Uyarı Silme (Unwarn)', inline: false },
                    { name: '👤 Kullanıcı', value: `${targetUser}\n(${targetUser.id})`, inline: false },
                    { name: '🛡️ Yetkili', value: `${interaction.user}`, inline: false },
                    { name: '📊 Durum', value: `\`${currentAmount}x\` ➡️ \`${newTotal}x\` (-${amountToRemove}x)`, inline: true },
                    { name: '📝 Sebep', value: `\`\`\`${reason}\`\`\``, inline: false },
                    { name: '🔗 Referans Ceza ID', value: `\`${refId}\``, inline: true }
                )
                .setTimestamp()
                .setFooter({ text: `${interaction.client.user.username} | Uyarı Sistemi | Ref ID: ${refId}` });

            // Log kanalına gönder
            // Logger ile LOG
            // Logger ile LOG
            const Logger = require('../../utils/logger');
            try {
                await Logger.log(interaction.guild, 'penalty', {
                    color: config.colors.success,
                    title: 'Uyarı Silindi',
                    description: `✅ ${targetUser} kullanıcısından uyarı silindi.`,
                    fields: [
                        { name: 'Kullanıcı', value: `${targetUser} (${targetUser.id})`, inline: false },
                        { name: 'Yetkili', value: `${interaction.user}`, inline: false },
                        { name: 'Durum', value: `\`${currentAmount}x\` ⬇️ \`${newTotal}x\` (-${amountToRemove}x)`, inline: true },
                        { name: 'Ref Ceza ID', value: `\`${refId}\``, inline: true }
                    ],
                    footer: { text: `Ref ID: ${refId}` }
                });
                console.log('[UyarıSil] Log gönderildi.');
            } catch (err) {
                console.error('[UyarıSil] Log gönderme hatası:', err);
            }

            await interaction.editReply({
                content: `✅ ${targetUser} kullanıcısından **${amountToRemove}x** uyarı silindi. Yeni toplam: **${newTotal}x** (Ref Ceza ID: ${refId})`
            });

        } catch (error) {
            console.error('Uyarı silme hatası:', error);
            await interaction.editReply({ content: '❌ Uyarı silinirken bir hata oluştu.' });
        }
    }
};
