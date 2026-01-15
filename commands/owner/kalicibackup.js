const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const Backup = require('../../models/backup');
const config = require('../../config');
const { createBackup, loadBackup } = require('../guard/backup'); // Reuse existing logic if possible, or reimplement
// Note: commands/guard/backup.js exports execute, createBackup, loadBackup methods but they are part of the module.exports object.
// To reuse them, we might need to modify backup.js to export them properly or just copy the logic. 
// However, reusing 'createBackup' from another command file is cleaner if we can import it. 
// Let's check if backup.js exports them individually. It does NOT in previous view. It exports an object. 
// So we will likely need to duplicate 'createBackup' logic or require the file and call its methods if exported.
// Actually, looking at previous view of backup.js: module.exports = { ... createBackup(guild, type) ... }
// So we can require it.

const BackupCommand = require('../guard/backup');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kalicibackup')
        .setDescription('Kalıcı sunucu yedeği işlemleri (Sadece Bot Sahibi)')
        .addSubcommand(subcommand =>
            subcommand
                .setName('al')
                .setDescription('Kalıcı yedek alır (Varsa üzerine yazar)'))
        .addSubcommand(subcommand =>
            subcommand
                .setName('yukle')
                .setDescription('Kalıcı yedeği sunucuya yükler')),

    async execute(interaction) {
        // GÜVENLİK: Sadece Bot Sahibi
        if (!config.guard.botOwnerIds.includes(interaction.user.id)) {
            return interaction.reply({
                content: `${config.emojis.reject || '❌'} Bu komutu sadece **Bot Sahipleri** kullanabilir.`,
                ephemeral: true
            });
        }

        const subcommand = interaction.options.getSubcommand();
        const guild = interaction.guild;

        if (subcommand === 'al') {
            await interaction.deferReply({ ephemeral: true });

            try {
                // 1. Önceki Kalıcı Yedeği Sil (Varsa)
                // Kalıcı yedek tek bir tane olur ve botId + guildId bazlıdır.
                await Backup.deleteOne({
                    guildId: guild.id,
                    botId: interaction.client.user.id,
                    type: 'persistent'
                });

                // 2. Yeni Yedek Oluştur
                // Reuse logic from backup.js
                await BackupCommand.createBackup(guild, 'persistent');

                await interaction.editReply({
                    content: `${config.emojis.confirm || '✅'} **Kalıcı Yedek** başarıyla alındı ve eskisi varsa üzerine yazıldı.\nBu yedek otomatik silinmez.`
                });

            } catch (error) {
                console.error('Kalıcı Backup Al Hatası:', error);
                await interaction.editReply({ content: '❌ Yedek alınırken bir hata oluştu.' });
            }

        } else if (subcommand === 'yukle') {
            await interaction.deferReply({ ephemeral: true });

            try {
                // 1. Kalıcı Yedeği Bul
                const backup = await Backup.findOne({
                    guildId: guild.id,
                    botId: interaction.client.user.id,
                    type: 'persistent'
                });

                if (!backup) {
                    return interaction.editReply({ content: '❌ Bu sunucuya ait **kalıcı yedek** bulunamadı.' });
                }

                // 2. Yedeği Yükle
                // We need to pass valid interaction and ID to loadBackup
                // Check loadBackup signature: loadBackup(interaction, backupId)
                // It fetches backup inside. We can pass backup._id

                await BackupCommand.loadBackup(interaction, backup._id);

            } catch (error) {
                console.error('Kalıcı Backup Yükle Hatası:', error);
                await interaction.editReply({ content: '❌ Yedek yüklenirken bir hata oluştu.' });
            }
        }
    }
};
