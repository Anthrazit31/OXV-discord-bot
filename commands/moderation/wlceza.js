const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config');
const PunishmentTimer = require('../../models/punishment_timer');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('wlceza')
        .setDescription('Kullanıcının whitelistini (Karakter-onay) geçici olarak alır')
        .addUserOption(option =>
            option.setName('kullanıcı')
                .setDescription('Ceza verilecek kullanıcı')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('süre')
                .setDescription('Ceza süresi (Örn: 3 gün, 12 saat, 1 saat)')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('sebep')
                .setDescription('Ceza sebebi')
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
        const durationStr = interaction.options.getString('süre');
        const reason = interaction.options.getString('sebep');
        const targetMember = await interaction.guild.members.fetch(targetUser.id);

        const karakterOnayRoleId = config.punishmentSystem.karakterOnayRole;
        const warningRoles = config.punishmentSystem.warningRoles;

        // Süre Ayrıştırma (Parse Duration)
        const durationMs = parseDuration(durationStr);
        if (!durationMs) {
            return interaction.editReply({ content: '❌ Geçersiz süre formatı! Örnek: `3 gün`, `12 saat`, `1 saat`' });
        }

        const endTime = new Date(Date.now() + durationMs);

        try {
            const rolesRemoved = [];

            // Whitelist (Karakter-onay) rolünü al
            if (targetMember.roles.cache.has(karakterOnayRoleId)) {
                await targetMember.roles.remove(karakterOnayRoleId);
                rolesRemoved.push(karakterOnayRoleId);
            }

            // Tüm x (uyarı) rollerini al
            for (const roleId of Object.values(warningRoles)) {
                if (targetMember.roles.cache.has(roleId)) {
                    await targetMember.roles.remove(roleId);
                    rolesRemoved.push(roleId);
                }
            }

            const Punishment = require('../../models/punishment'); // Model eklendi

            // --- CEZA ID OLUŞTURMA VE KAYIT ---
            const totalPunishments = await Punishment.countDocuments({ guildId: interaction.guild.id });
            const punishmentId = (totalPunishments + 1).toString();

            // Database'e kaydet (PunishmentTimer - Süreli ceza takibi)
            const punishmentTimer = new PunishmentTimer({
                guildId: interaction.guild.id,
                userId: targetUser.id,
                type: 'wl_ceza',
                endTime: endTime,
                rolesRemoved: rolesRemoved,
                active: true,
                punishmentId: punishmentId // ID'yi buraya da ekledik
            });
            await punishmentTimer.save();

            const newPunishment = new Punishment({
                guildId: interaction.guild.id,
                punishmentId: punishmentId,
                targetUserId: targetUser.id,
                targetUserTag: targetUser.tag,

                staffUserId: interaction.user.id,
                staffUserTag: interaction.user.tag,
                punishmentType: `WHITELIST CEZASI (${durationStr})`,
                reason: reason
            });
            await newPunishment.save();

            // Embed Oluştur (Modern Tasarım - Görsel 1)
            const logEmbed = new EmbedBuilder()
                .setColor('#2ecc71') // Yeşil bar
                .setAuthor({ name: 'Whitelist Ceza Sistemi', iconURL: interaction.guild.iconURL() })
                .setDescription(`✅ ${interaction.user} tarafından bir kişiye <t:${Math.floor(Date.now() / 1000)}:R> whitelist cezası verildi.`)
                .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
                .addFields(
                    { name: '📌 Ceza Türü', value: 'Whitelist Cezası', inline: false },
                    { name: '👤 Ceza Alan', value: `${targetUser}\n(${targetUser.id})`, inline: false },
                    { name: '🛡️ Ceza Veren', value: `${interaction.user}`, inline: false },
                    { name: '⏰ Süre', value: `**${durationStr}**`, inline: true },
                    { name: '⌛ Bitiş', value: `<t:${Math.floor(endTime.getTime() / 1000)}:R>`, inline: true },
                    { name: '📖 Sebep', value: `\`\`\`${reason}\`\`\``, inline: false },
                    { name: '🆔 Ceza ID', value: `\`#${punishmentId}\``, inline: true }
                )
                .setFooter({ text: `${config.branding.name} | Ceza Sistemi | ID: #${punishmentId}` })
                .setTimestamp();

            // Logger ile LOG
            const Logger = require('../../utils/logger');
            Logger.log(interaction.guild, 'wlPenalty', {
                color: config.colors.warning,
                title: `Whitelist Cezası (#${punishmentId})`,
                description: `${interaction.user} tarafından ${targetUser} kullanıcısının whitelist'i alındı.`,
                fields: [
                    { name: 'Ceza ID', value: `#${punishmentId}`, inline: true },
                    { name: 'Kullanıcı', value: `${targetUser}`, inline: true },
                    { name: 'Süre', value: durationStr, inline: true },
                    { name: 'Sebep', value: reason, inline: false }
                ]
            });

            await interaction.editReply({
                content: `✅ ${targetUser} kullanıcısının whitelist'i **${durationStr}** boyunca askıya alındı. (Ceza ID: #${punishmentId})`,
                embeds: [logEmbed]
            });

        } catch (error) {
            console.error('WL Ceza hatası:', error);
            await interaction.editReply({ content: '❌ İşlem gerçekleştirilirken bir hata oluştu.' });
        }
    }
};

/**
 * Süre dizgisini milisaniyeye çevirir.
 * @param {string} str - Örn: "3 gün", "12 saat"
 * @returns {number|null}
 */
function parseDuration(str) {
    // Regex priority: Longest words first to prevent partial matches (e.g., 'saniye' matching 's', 'saat' matching 's')
    // Fixed: 'saniye' must come before 'sa' to avoid 'sa' matching the start of 'saniye'
    const regex = /(\d+)\s*(saniye|sn|saat|sa|dakika|dk|gün|gun|g|m|s)/i;
    const match = str.match(regex);
    if (!match) return null;

    const value = parseInt(match[1]);
    const unit = match[2].toLowerCase();

    switch (unit) {
        case 'gün':
        case 'gun':
        case 'g':
            return value * 24 * 60 * 60 * 1000;
        case 'saat':
        case 'sa':
            return value * 60 * 60 * 1000;
        case 'dakika':
        case 'dk':
        case 'm':
            return value * 60 * 1000;
        case 'saniye':
        case 'sn':
        case 's':
            return value * 1000;
        default:
            return null;
    }
}
