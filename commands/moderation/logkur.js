const { SlashCommandBuilder, PermissionsBitField, ChannelType, PermissionFlagsBits } = require('discord.js');
const mongoose = require('mongoose');
const LogConfig = require('../../models/LogConfig');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('logkur')
        .setDescription('Boş olsa bile tüm log kanallarını oluşturur ve kategoriyi kurar.')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addStringOption(option =>
            option.setName('webhook')
                .setDescription('Logların gönderileceği Webhook URL (Opsiyonel)')
                .setRequired(false)
        ),
    async execute(interaction) {
        const masterRoles = config.guard.masterRole;
        const hasMasterRole = masterRoles && (Array.isArray(masterRoles) ? masterRoles.some(id => interaction.member.roles.cache.has(id)) : interaction.member.roles.cache.has(masterRoles));
        if (!config.guard.botOwnerIds.includes(interaction.user.id) && !hasMasterRole) {
            return interaction.reply({ content: '❌ Bu komutu sadece bot sahipleri kullanabilir.', ephemeral: true });
        }

        await interaction.deferReply({ ephemeral: true });

        const webhookUrl = interaction.options.getString('webhook');
        const guild = interaction.guild;

        // 1. Webhook Kaydı (Varsa)
        if (webhookUrl) {
            // Basit bir URL doğrulama
            if (!webhookUrl.startsWith('http')) {
                return interaction.editReply({ content: 'Geçersiz Webhook URL!' });
            }

            try {
                await LogConfig.findOneAndUpdate(
                    { guildId: guild.id },
                    { webhookUrl: webhookUrl },
                    { upsert: true, new: true }
                );
                // Webhook kaydedildi mesajı en sonda verilecek veya süreç içinde eklenecek.
            } catch (error) {
                console.error('LogConfig save error:', error);
                return interaction.editReply({ content: 'Webhook veritabanına kaydedilirken bir hata oluştu.' });
            }
        }

        // 2. Kategori Kontrolü/Oluşturma
        let logCategory = guild.channels.cache.find(c => c.name === 'Loglar' && c.type === ChannelType.GuildCategory);

        if (!logCategory) {
            try {
                logCategory = await guild.channels.create({
                    name: 'Loglar',
                    type: ChannelType.GuildCategory,
                    permissionOverwrites: [
                        {
                            id: guild.id,
                            deny: [PermissionsBitField.Flags.ViewChannel],
                        },
                    ],
                });
            } catch (error) {
                console.error('Kategori oluşturma hatası:', error);
                return interaction.editReply({ content: 'Log kategorisi oluşturulamadı.' });
            }
        }

        // 3. Kanalların Oluşturulması
        const logChannels = config.logs.channels;
        const createdChannels = [];
        const existingChannels = [];

        for (const [key, channelConf] of Object.entries(logChannels)) {
            // Config string mi yoksa obje mi kontrol et
            let channelName = (typeof channelConf === 'object') ? channelConf.name : channelConf;

            // EĞER İSİM BOŞSA (Webhook modu) VE BU KOMUT ÇALIŞTIRILDIYSA:
            // Kanalın açılmasını zorla ve varsayılan isim ata.
            if (!channelName || channelName.length === 0) {
                // Varsayılan İsim Haritası
                const defaultNames = {
                    joinLeave: 'giris-cikis-log',
                    invite: 'davet-log',
                    voice: 'ses-log',
                    message: 'mesaj-log',
                    role: 'rol-log',
                    command: 'komut-log',
                    ban: 'ban-log',
                    kick: 'kick-log',
                    channel: 'oda-log',
                    team: 'ekip-log',
                    guardLog: 'guard-log',
                    voiceSupport: 'seslidestek-log',
                    suspicious: 'supheli-hesap-log',
                    interview: 'mulakat-log',
                    staffAction: 'yetkili-log',
                    nameChange: 'isim-log',
                    whitelist: 'whitelist-log',
                    blacklist: 'blacklist-log',
                    penalty: 'ceza-log',
                    wlPenalty: 'wlceza-log',
                    ticket: 'ticket-log',
                    staffTicket: 'yetkili-ticket-log',
                    yetkiliMulakat: 'yetkilimulakat',
                    clear: 'clear-log',
                    profanity: 'kufur-log'
                };
                channelName = defaultNames[key] || `${key}-log`; // Varsayılanı bulamazsa key-log yap
            }

            // Kanal zaten var mı kontrol et (Kategori içinde veya sunucuda aynı isimle)
            // Daha hassas kontrol için kategoriye bakmak mantıklı ama genelde isim unique olsun istenir.
            let channel = guild.channels.cache.find(c => c.name === channelName && c.parentId === logCategory.id);

            if (!channel) {
                try {
                    await guild.channels.create({
                        name: channelName,
                        type: ChannelType.GuildText,
                        parent: logCategory.id,
                        permissionOverwrites: [
                            {
                                id: guild.id,
                                deny: [PermissionsBitField.Flags.ViewChannel],
                            },
                        ],
                    });
                    createdChannels.push(channelName);
                } catch (error) {
                    console.error(`Kanal oluşturma hatası (${channelName}):`, error);
                }
            } else {
                existingChannels.push(channelName);
            }
        }

        let replyMessage = `✅ **İşlem Tamamlandı!**\n\n`;

        if (webhookUrl) {
            replyMessage += `🔗 **Webhook:** Ayarlandı ve kaydedildi.\n`;
        }

        if (createdChannels.length > 0) {
            replyMessage += `📂 **Oluşturulan Kanallar:**\n${createdChannels.map(c => `• ${c}`).join('\n')}\n`;
        } else {
            replyMessage += `📂 **Kanallar:** Tüm kanallar zaten mevcuttu.\n`;
        }

        await interaction.editReply({ content: replyMessage });
    },
};
