const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config');
const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('clear')
        .setDescription('Belirtilen sayıda mesajı siler.')
        .addIntegerOption(option =>
            option.setName('sayı')
                .setDescription('Silinecek mesaj sayısı (1-100)')
                .setMinValue(1)
                .setMaxValue(100)
                .setRequired(true)),

    async execute(interaction) {
        // Yetki Kontrolü: PunishmentStaffRole
        let allowedRoles = [];
        if (config.moderation && config.moderation.punishmentStaffRole) {
            allowedRoles = Array.isArray(config.moderation.punishmentStaffRole)
                ? config.moderation.punishmentStaffRole
                : [config.moderation.punishmentStaffRole];
        }

        const hasPermission =
            allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId)) ||
            config.guard.botOwnerIds.includes(interaction.user.id) ||
            (config.guard.whitelist && config.guard.whitelist.full.includes(interaction.user.id)) ||
            (config.guard.masterRole && (Array.isArray(config.guard.masterRole) ? config.guard.masterRole.some(id => interaction.member.roles.cache.has(id)) : interaction.member.roles.cache.has(config.guard.masterRole)));

        if (!hasPermission && !interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({ content: '❌ Bu komutu kullanmak için yetkiniz yok.', ephemeral: true });
        }

        const amount = interaction.options.getInteger('sayı');

        try {
            // Önce mesajları çekelim (bulkDelete return değerini de kullanabiliriz ama fetch ile garantiye alalım, veya direk delete dondurur)
            // bulkDelete returns the deleted messages as a Collection.
            const dateBeforeDelete = Date.now();
            const deletedMessages = await interaction.channel.bulkDelete(amount, true);

            await interaction.reply({ content: `✅ ${deletedMessages.size} mesaj silindi.`, ephemeral: true });

            // Transcript oluştur
            if (deletedMessages.size > 0) {
                const { generateTranscript, createLogEmbed } = require('../../utils/transcriptGenerator');
                const { AttachmentBuilder, WebhookClient } = require('discord.js');

                const html = await generateTranscript(interaction.channel, deletedMessages);
                const buffer = Buffer.from(html, 'utf-8');
                const attachment = new AttachmentBuilder(buffer, { name: `transcript-clear-${interaction.channel.name}.html` });

                // Log kanalını bul (Clear Log)
                const logConfig = config.logs.channels.clear;

                const embed = createLogEmbed(
                    '🗑️ Mesaj Temizleme (Clear)',
                    `${interaction.user} (\`${interaction.user.id}\`)`,
                    `Kanal: ${interaction.channel} (\`${interaction.channel.id}\`)`,
                    interaction.channel.toString(),
                    `Silinen Mesaj Sayısı: ${deletedMessages.size}`,
                    `İşlem Tarihi: <t:${Math.floor(dateBeforeDelete / 1000)}:R>`
                );

                if (logConfig && logConfig.webhook) {
                    const webhookClient = new WebhookClient({ url: logConfig.webhook });
                    await webhookClient.send({
                        username: interaction.client.user.username,
                        avatarURL: interaction.client.user.displayAvatarURL(),
                        embeds: [embed],
                        files: [attachment]
                    });
                } else if (logConfig && logConfig.name) {
                    const logChannel = interaction.guild.channels.cache.find(c => c.name === logConfig.name);
                    if (logChannel) {
                        await logChannel.send({ embeds: [embed], files: [attachment] });
                    }
                } else {
                    // Fallback Logger
                    Logger.log(interaction.guild, 'clear', {
                        color: config.colors.warning,
                        title: 'Mesaj Temizleme (Clear)',
                        description: `${interaction.user} tarafından ${interaction.channel} kanalında mesaj temizliği yapıldı.`,
                        fields: [
                            { name: 'Yetkili', value: `${interaction.user.tag}`, inline: true },
                            { name: 'Kanal', value: `${interaction.channel.name}`, inline: true },
                            { name: 'Silinen Miktar', value: `${deletedMessages.size}`, inline: true }
                        ]
                    });
                }
            } else {
                await interaction.followUp({ content: 'Silinecek mesaj bulunamadı (14 günden eski olabilir).', ephemeral: true });
            }

        } catch (error) {
            console.error('Clear hatası:', error);
            // Eğer yanıt verilmediyse
            if (!interaction.replied) {
                await interaction.reply({ content: '❌ Mesajlar silinirken hata oluştu (14 günden eski mesajlar toplu silinemez).', ephemeral: true });
            } else {
                await interaction.followUp({ content: '❌ Mesajlar silinirken hata oluştu.', ephemeral: true });
            }
        }
    }
};
