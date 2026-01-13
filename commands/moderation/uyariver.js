const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config');
const Punishment = require('../../models/punishment'); // Model eklendi

module.exports = {
    data: new SlashCommandBuilder()
        .setName('uyarıver')
        .setDescription('Kullanıcıya uyarı (x rolü) verir')
        .addUserOption(option =>
            option.setName('kullanıcı')
                .setDescription('Uyarı verilecek kullanıcı')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('miktar')
                .setDescription('Verilecek uyarı miktarı (x)')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(10))
        .addStringOption(option =>
            option.setName('sebep')
                .setDescription('Uyarı sebebi')
                .setRequired(true)),



    async execute(interaction) {
        await interaction.deferReply();

        // ... (Yetki kontrolleri aynı)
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
        const amountToAdd = interaction.options.getInteger('miktar');
        const reason = interaction.options.getString('sebep');
        const targetMember = await interaction.guild.members.fetch(targetUser.id);

        const warningRoles = config.punishmentSystem.warningRoles;
        const warningRoleIds = Object.values(warningRoles);

        let currentAmount = 0;
        for (const [key, roleId] of Object.entries(warningRoles)) {
            if (targetMember.roles.cache.has(roleId)) {
                currentAmount = parseInt(key.replace('x', ''));
                break;
            }
        }

        const newTotal = currentAmount + amountToAdd;
        const newKey = `${newTotal}x`;
        const newRoleId = warningRoles[newKey];

        if (newTotal > 10) {
            return interaction.editReply({ content: `❌ Kullanıcının toplam uyarı miktarı (${newTotal}x) 10x sınırını aşıyor. Lütfen \`/wlceza\` komutunu kullanın.` });
        }

        if (!newRoleId) {
            return interaction.editReply({ content: `❌ ${newKey} için bir rol yapılandırılmamış.` });
        }

        try {
            // Eski x rollerini temizle
            for (const roleId of warningRoleIds) {
                if (targetMember.roles.cache.has(roleId)) {
                    await targetMember.roles.remove(roleId);
                }
            }

            // Yeni rolü ekle
            await targetMember.roles.add(newRoleId);

            // --- CEZA ID OLUŞTURMA ---
            const totalPunishments = await Punishment.countDocuments({ guildId: interaction.guild.id });
            const punishmentId = (totalPunishments + 1).toString();

            // Veritabanına kaydet
            const newPunishment = new Punishment({
                guildId: interaction.guild.id,
                punishmentId: punishmentId,
                targetUserId: targetUser.id,
                targetUserTag: targetUser.tag,
                staffUserId: interaction.user.id,
                staffUserTag: interaction.user.tag,
                punishmentType: `UYARI (${amountToAdd}x)`,
                reason: reason
            });
            await newPunishment.save();

            // Embed Oluştur (Modern Tasarım)
            const logEmbed = new EmbedBuilder()
                .setColor('#f1c40f') // Sarı
                .setAuthor({ name: 'Kullanıcı Uyarıldı', iconURL: interaction.guild.iconURL() })
                .setDescription(`⚠️ ${targetUser} kullanıcısına <t:${Math.floor(Date.now() / 1000)}:R> uyarı verildi.`)
                .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
                .addFields(
                    { name: '📌 İşlem', value: 'Uyarı Verme', inline: false },
                    { name: '👤 Kullanıcı', value: `${targetUser}\n(${targetUser.id})`, inline: false },
                    { name: '🛡️ Yetkili', value: `${interaction.user}`, inline: false },
                    { name: '📊 Durum', value: `\`${currentAmount}x\` ➡️ \`${newTotal}x\` (+${amountToAdd}x)`, inline: true },
                    { name: '📝 Sebep', value: `\`\`\`${reason}\`\`\``, inline: false },
                    { name: '🆔 Ceza ID', value: `\`#${punishmentId}\``, inline: true }
                )
                .setTimestamp()
                .setFooter({ text: `${interaction.client.user.username} | Uyarı Sistemi | ID: #${punishmentId}` });

            // Logger ile LOG
            const Logger = require('../../utils/logger');
            Logger.log(interaction.guild, 'penalty', {
                color: config.colors.warning,
                title: 'Kullanıcı Uyarıldı',
                description: `⚠️ ${targetUser} kullanıcısına uyarı verildi.`,
                fields: [
                    { name: 'Kullanıcı', value: `${targetUser} (${targetUser.id})`, inline: false },
                    { name: 'Yetkili', value: `${interaction.user}`, inline: false },
                    { name: 'Durum', value: `\`${currentAmount}x\` ➡️ \`${newTotal}x\` (+${amountToAdd}x)`, inline: true },
                    { name: 'Sebep', value: `\`\`\`${reason}\`\`\``, inline: false },
                    { name: 'Ceza ID', value: `\`#${punishmentId}\``, inline: true }
                ],
                footer: { text: `ID: #${punishmentId}` }
            });

            await interaction.editReply({
                content: `✅ ${targetUser} kullanıcısına **${amountToAdd}x** uyarı verildi. Yeni toplam: **${newTotal}x** (Ceza ID: #${punishmentId})`,
                embeds: [logEmbed]
            });

        } catch (error) {
            console.error('Uyarı verme hatası:', error);
            await interaction.editReply({ content: '❌ Uyarı verilirken bir hata oluştu.' });
        }
    }
};
