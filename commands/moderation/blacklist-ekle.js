const { SlashCommandBuilder } = require('discord.js');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('blacklist-ekle')
        .setDescription('Kullanıcıyı blackliste ekler. (Tüm rollerini alır)')
        .addUserOption(option =>
            option.setName('kullanıcı')
                .setDescription('Blackliste alınacak kullanıcı')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('sebep')
                .setDescription('Blacklist sebebi')
                .setRequired(true)),

    async execute(interaction) {
        await interaction.deferReply();

        // Yetki kontrolü
        if (config.moderation && config.moderation.blacklistStaffRole) {
            const allowedRoles = Array.isArray(config.moderation.blacklistStaffRole)
                ? config.moderation.blacklistStaffRole
                : [config.moderation.blacklistStaffRole];

            const hasPermission = allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId));

            if (!hasPermission) {
                return interaction.editReply({ content: '❌ Bu komutu kullanmak için yetkiniz yok.' });
            }
        }

        const targetUser = interaction.options.getUser('kullanıcı');
        const reason = interaction.options.getString('sebep');
        const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);

        if (!targetMember) {
            return interaction.editReply({ content: '❌ Kullanıcı sunucuda bulunamadı.' });
        }

        // Hiyerarşi Kontrolü
        if (targetMember.id === interaction.guild.ownerId) {
            return interaction.editReply({ content: '❌ Sunucu sahibini blacklist\'e ekleyemezsiniz.', ephemeral: true });
        }

        if (interaction.member.id !== interaction.guild.ownerId && targetMember.roles.highest.position >= interaction.member.roles.highest.position) {
            return interaction.editReply({ content: '❌ Sizden daha yüksek veya aynı yetkiye sahip birini blacklist\'e ekleyemezsiniz.', ephemeral: true });
        }

        if (!targetMember.manageable) {
            return interaction.editReply({ content: '❌ Bu kullanıcının rolleri botun yetkisinin üzerinde.', ephemeral: true });
        }

        if (!config.moderation || !config.moderation.blacklistRole) {
            return interaction.editReply({ content: '❌ Blacklist rolü config dosyasında tanımlanmamış.' });
        }

        try {
            const blacklistRole = interaction.guild.roles.cache.get(config.moderation.blacklistRole);

            if (!blacklistRole) {
                return interaction.editReply({ content: '❌ Blacklist rolü bulunamadı. Config dosyasındaki ID\'yi kontrol edin.' });
            }

            // Tüm rolleri kaldır ve sadece blacklist rolünü ver
            // Botun kendi rolünden yüksek rolleri alamayabilir, bu yüzden try-catch önemlidir.
            // set() metodu tüm rolleri silip yenisini verdiği için pratiktir.

            await targetMember.roles.set([blacklistRole.id]);

            // Database Kayıt
            const Punishment = require('../../models/punishment');
            const newPunishment = new Punishment({
                guildId: interaction.guild.id,
                targetUserId: targetUser.id,
                targetUserTag: targetUser.tag,
                staffUserId: interaction.user.id,
                staffUserTag: interaction.user.tag,
                punishmentType: 'BLACKLIST',
                reason: reason
            });
            await newPunishment.save();

            // LOG: BLACKLIST ADD
            const Logger = require('../../utils/logger');
            Logger.log(interaction.guild, 'blacklist', {
                color: config.colors.error,
                title: 'Blacklist Eklendi',
                description: `${interaction.user} tarafından ${targetUser} blackliste eklendi.`,
                fields: [
                    { name: 'Kullanıcı', value: `${targetUser}`, inline: true },
                    { name: 'Sebep', value: reason, inline: true }
                ]
            });

            await interaction.editReply({
                content: `✅ ${targetUser} kullanıcısı başarıyla blackliste eklendi.\n📝 **Sebep:** ${reason}`
            });

            console.log(`[BLACKLIST] ${targetUser.tag} (${targetUser.id}) blackliste eklendi. İşlemi yapan: ${interaction.user.tag}. Sebep: ${reason}`);

        } catch (error) {
            console.error('Blacklist Ekle hatası:', error);
            await interaction.editReply({
                content: '❌ Roller düzenlenirken bir hata oluştu. Lütfen botun yetkilerini ve rol sırasını kontrol edin.'
            });
        }
    }
};
