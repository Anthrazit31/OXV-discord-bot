const { SlashCommandBuilder, PermissionsBitField, EmbedBuilder } = require('discord.js');
const Guard = require('../../models/guard');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sistem')
        .setDescription('Botun koruma ve sistemlerini aktif/deaktif eder.')
        .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
        .addStringOption(option =>
            option.setName('modul')
                .setDescription('Hangi sistemi yönetmek istiyorsunuz?')
                .setRequired(true)
                .addChoices(
                    { name: '🌐 TÜM SİSTEMLER (Master Switch)', value: 'all' },
                    { name: `${config.emojis.shield} Guard & Korumalar`, value: 'guard' },
                    { name: '🎫 Ticket Sistemi', value: 'ticket' },
                    { name: '⚖️ Moderasyon & Kayıt', value: 'moderation' },
                    { name: '👥 Ekip Sistemi', value: 'team' },
                    { name: '💬 Sohbet Filtreleri', value: 'chat' }
                ))
        .addStringOption(option =>
            option.setName('durum')
                .setDescription('Seçilen modülü açmak veya kapatmak için seçiniz.')
                .setRequired(true)
                .addChoices(
                    { name: 'Aktif (Aç)', value: 'on' },
                    { name: 'Deaktif (Kapat)', value: 'off' }
                )),
    execute: async (interaction, client) => {
        const guildId = interaction.guild.id;
        const modul = interaction.options.getString('modul');
        const durum = interaction.options.getString('durum');
        const isEnabled = durum === 'on';

        // GÜVENLİK KONTROLÜ: Sadece Bot Sahipleri
        if (!config.guard.botOwnerIds.includes(interaction.user.id)) {
            return interaction.reply({ content: '❌ Bu komutu sadece **Bot Sahipleri** kullanabilir.', ephemeral: true });
        }

        try {
            let guardSettings = await Guard.findOne({ guildId: guildId });
            if (!guardSettings) {
                guardSettings = new Guard({ guildId: guildId });
            }

            let responseMessage = '';

            // Modül seçimine göre güncelleme
            switch (modul) {
                case 'all':
                    guardSettings.systemEnabled = isEnabled;
                    responseMessage = isEnabled
                        ? '✅ **TÜM SİSTEMLER AKTİF!**\nBotun tüm özellikleri çalışacaktır.'
                        : '⛔ **TÜM SİSTEMLER DEAKTİF!**\nBotun (bu komut hariç) hiçbir özelliği çalışmayacaktır.';
                    break;
                case 'ticket':
                    guardSettings.ticketSystem = isEnabled;
                    responseMessage = isEnabled
                        ? '✅ **Ticket Sistemi AKTİF!**\nKullanıcılar destek talebi oluşturabilir.'
                        : '❌ **Ticket Sistemi KAPATILDI!**\nYeni destek talebi oluşturulamaz ve butonlar çalışmaz.';
                    break;
                case 'moderation':
                    guardSettings.moderationSystem = isEnabled;
                    responseMessage = isEnabled
                        ? '✅ **Moderasyon Sistemi AKTİF!**\nBan, Kick, Uyarı ve Kayıt komutları kullanılabilir.'
                        : '❌ **Moderasyon Sistemi KAPATILDI!**\nYetkili işlemleri devre dışı bırakıldı.';
                    break;
                case 'team':
                    guardSettings.teamSystem = isEnabled;
                    responseMessage = isEnabled
                        ? '✅ **Ekip Sistemi AKTİF!**\nEkip yönetim paneli kullanılabilir.'
                        : '❌ **Ekip Sistemi KAPATILDI!**\nEkip işlemleri devre dışı bırakıldı.';
                    break;
                case 'guard':
                    // Guard için genellikle channel, role, ban hepsini birden yönetmek mantıklı
                    guardSettings.channelGuard = isEnabled;
                    guardSettings.roleGuard = isEnabled;
                    guardSettings.banGuard = isEnabled;
                    // Anti-bot vs de eklenebilir ama şu anlık ana 3'lü yeterli
                    responseMessage = isEnabled
                        ? '✅ **Guard Korumaları AKTİF!**\nKanal, rol ve ban korumaları devrede.'
                        : '❌ **Guard Korumaları KAPATILDI!**\nSunucu korumasız durumda!';
                    break;
                case 'chat':
                    guardSettings.chatProtections = isEnabled;
                    responseMessage = isEnabled
                        ? '✅ **Sohbet Korumaları AKTİF!**\nKüfür, reklam ve spam engellenecek.'
                        : '❌ **Sohbet Korumaları KAPATILDI!**\nSohbet filtreleri devre dışı.';
                    break;
            }

            await guardSettings.save();

            // Cache güncelleme
            if (client.guardCache) {
                client.guardCache.set(guildId, guardSettings);
            }

            const embed = new EmbedBuilder()
                .setTitle('⚙️ Sistem Yapılandırması')
                .setDescription(responseMessage)
                .setColor(isEnabled ? config.colors.success : config.colors.error)
                .setTimestamp()
                .setFooter({ text: `${interaction.user.tag} tarafından güncellendi.` });

            await interaction.reply({ embeds: [embed] });

            // LOGLAMA
            /* ... Loglama kodu buraya eklenebilir ... */

        } catch (error) {
            console.error(error);
            await interaction.reply({ content: 'Bir hata oluştu.', ephemeral: true });
        }
    }
};
