const { SlashCommandBuilder } = require('discord.js');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('seslidestekver')
        .setDescription('Kullanıcıya Sesli Destek rolünü verir.')
        .addUserOption(option =>
            option.setName('kullanıcı')
                .setDescription('Rol verilecek kullanıcı (Tekli)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('toplu_idler')
                .setDescription('Birden fazla ID (Boşluk veya virgülle ayırın)')
                .setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply();

        // Yetki kontrolü (Register Staff veya Punishment Staff kullanabilir diyelim, genelde destek ekibi register staff olur)
        // Kullanıcı isteğinde belirtilmemiş ama genelde staff rolü istenir. Config'deki registerStaffRole mantıklı bir seçim.
        if (config.roles && config.roles.registerStaffRole) {
            const allowedRoles = [config.roles.registerStaffRole];
            // İsteğe bağlı punishment staff da eklenebilir
            if (config.moderation && config.moderation.punishmentStaffRole) {
                if (Array.isArray(config.moderation.punishmentStaffRole)) {
                    allowedRoles.push(...config.moderation.punishmentStaffRole);
                } else {
                    allowedRoles.push(config.moderation.punishmentStaffRole);
                }
            }

            const hasPermission = allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId));
            if (!hasPermission) {
                return interaction.editReply({ content: '❌ Bu komutu kullanmak için yetkiniz yok.' });
            }
        }

        const roleId = config.moderation.voiceSupportRole;
        if (!roleId) {
            return interaction.editReply({ content: '❌ Config dosyasında `voiceSupportRole` ayarlanmamış.' });
        }

        const role = interaction.guild.roles.cache.get(roleId);
        if (!role) {
            return interaction.editReply({ content: '❌ Yapılandırılmış Sesli Destek rolü sunucuda bulunamadı.' });
        }

        const singleUser = interaction.options.getUser('kullanıcı');
        const bulkIds = interaction.options.getString('toplu_idler');

        if (!singleUser && !bulkIds) {
            return interaction.editReply({ content: '❌ Lütfen en az bir üye seçin veya ID listesi girin.' });
        }

        const targetIds = new Set();
        if (singleUser) targetIds.add(singleUser.id);
        if (bulkIds) {
            const ids = bulkIds.split(/[,\s]+/).filter(id => /^\d{17,19}$/.test(id));
            ids.forEach(id => targetIds.add(id));
        }

        if (targetIds.size === 0) {
            return interaction.editReply({ content: '❌ Geçerli bir kullanıcı ID\'si bulunamadı.' });
        }

        const result = {
            success: [],
            failed: [],
            alreadyHas: []
        };

        for (const userId of targetIds) {
            try {
                const member = await interaction.guild.members.fetch(userId).catch(() => null);
                if (!member) {
                    result.failed.push(`${userId} (Sunucuda yok)`);
                    continue;
                }

                if (member.roles.cache.has(roleId)) {
                    result.alreadyHas.push(`<@${userId}>`);
                    continue;
                }

                await member.roles.add(roleId);
                result.success.push(`<@${userId}>`);

            } catch (error) {
                console.error(`Rol verme hatası (${userId}):`, error);
                result.failed.push(userId);
            }
        }

        let replyMsg = `🎤 **Sesli Destek Rolü Verme İşlemi**\n`;
        if (result.success.length > 0) replyMsg += `✅ **Verildi:** ${result.success.join(', ')}\n`;
        if (result.alreadyHas.length > 0) replyMsg += `⚠️ **Zaten Var:** ${result.alreadyHas.join(', ')}\n`;
        if (result.failed.length > 0) replyMsg += `❌ **Başarısız:** ${result.failed.join(', ')}\n`;

        if (replyMsg.length > 1900) {
            const buffer = Buffer.from(replyMsg, 'utf-8');
            await interaction.editReply({ content: '✅ İşlem tamamlandı. Detaylar dosyada.', files: [{ attachment: buffer, name: 'sonuc.txt' }] });
        } else {
            await interaction.editReply({ content: replyMsg });
        }

        // LOG: SESLI DESTEK VERME
        const Logger = require('../../utils/logger');
        if (result.success.length > 0) {
            Logger.log(interaction.guild, 'voiceSupport', {
                color: config.colors.success,
                title: 'Sesli Destek Rolü Verildi',
                description: `${interaction.user} tarafından ${result.success.length} üyeye sesli destek rolü verildi.`,
                fields: [
                    { name: 'Üyeler', value: result.success.join(', ').slice(0, 1024) || 'Liste Çok Uzun', inline: false }
                ]
            });
        }
    }
};
