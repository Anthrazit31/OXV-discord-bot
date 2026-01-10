const { ChannelType, PermissionFlagsBits, EmbedBuilder, AttachmentBuilder } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus } = require('@discordjs/voice');
const config = require('../../config');
const path = require('path');

// Mülakat odalarını takip etmek için Map (Opsiyonel cleanup için)
// const activeInterviews = new Map(); 

// Bot Koruma Durumu takibi (Döngüyü önlemek için)
const returningBots = new Set();

module.exports = {
    name: 'voiceStateUpdate',
    async execute(oldState, newState, client) {
        // Bot Protection Logic (Bot başka odaya çekilirse)
        if (oldState.member && oldState.member.id === client.user.id) {

            // Eğer config'de 24/7 kanalı ayarlı değilse işlem yapma
            if (!config.voice || !config.voice.voice247) return;

            const targetChannelId = config.voice.voice247;

            // Eğer bot şu an geri dönme sürecindeyse, yeni eventleri yoksay
            if (returningBots.has(client.user.id)) {
                // Eğer hedef kanala vardıysa, set'ten çıkar
                if (newState.channelId === targetChannelId) {
                    returningBots.delete(client.user.id);
                    console.log('[VOICE] Bot güvenli kanala başarıyla ulaştı, koruma durumu sıfırlandı.');
                }
                return;
            }

            // 1. Durum: Bot kanaldan düştü (Disconnect) -> Auto Reconnect
            if (!newState.channelId) {
                const channel = oldState.guild.channels.cache.get(targetChannelId);
                if (channel) {
                    console.log('[VOICE] Bot disconnected. Attempting auto-reconnect...');
                    setTimeout(() => {
                        try {
                            joinVoiceChannel({
                                channelId: channel.id,
                                guildId: channel.guild.id,
                                adapterCreator: channel.guild.voiceAdapterCreator,
                            });
                            console.log(`[VOICE] Reconnected to ${channel.name}`);
                        } catch (e) {
                            console.error('[VOICE] Auto-reconnect failed:', e);
                        }
                    }, 5000);
                }
                return;
            }

            // 2. Durum: Bot başka bir kanala taşındı (Move) -> Protection
            if (newState.channelId !== targetChannelId) {
                console.log(`[VOICE] Bot izinsiz taşındı! (Hedef: ${newState.channel.name})`);

                // Koruma moduna al
                returningBots.add(client.user.id);

                // Ses çal (cekmebenioc.mp3)
                try {
                    // Mevcut bağlantıda kal veya yeniden bağlan (zaten oradayız ama connection objesi lazım)
                    const connection = joinVoiceChannel({
                        channelId: newState.channelId,
                        guildId: newState.guild.id,
                        adapterCreator: newState.guild.voiceAdapterCreator,
                    });

                    const player = createAudioPlayer();
                    // Config'den sesi al, yoksa varsayılan assets/cekmebenioc.mp3
                    const soundFile = config.voice.protectionSound || './assets/cekmebenioc.mp3';
                    const soundPath = path.join(__dirname, '../../', soundFile);

                    const resource = createAudioResource(soundPath);
                    player.play(resource);
                    connection.subscribe(player);

                    console.log(`[VOICE] Uyarı sesi çalınıyor: ${soundFile}`);

                    // 5 Saniye sonra geri dön
                    setTimeout(async () => {
                        try {
                            // Hala aynı kanalda mı kontrol et (belki biri geri taşıdı)
                            const currentMember = await newState.guild.members.fetch(client.user.id);

                            // Eğer hala yanlış odadaysa (veya herhangi bir odadaysa) geri çek
                            if (currentMember.voice.channelId && currentMember.voice.channelId !== targetChannelId) {

                                // Önce ses bağlantısını güvenli kanala taşı (Discord.js Voice)
                                const targetChannel = newState.guild.channels.cache.get(targetChannelId);
                                if (targetChannel) {
                                    joinVoiceChannel({
                                        channelId: targetChannel.id,
                                        guildId: targetChannel.guild.id,
                                        adapterCreator: targetChannel.guild.voiceAdapterCreator,
                                    });
                                }

                                // Sonra üyeyi taşı (API level move)
                                await currentMember.voice.setChannel(targetChannelId);
                                console.log('[VOICE] Bot güvenli kanalına geri döndü.');
                            } else if (currentMember.voice.channelId === targetChannelId) {
                                console.log('[VOICE] Bot zaten güvenli kanalda.');
                            }

                        } catch (err) {
                            console.error('[VOICE] Geri taşıma hatası:', err);
                            // Hata olsa bile koruma modundan çık ki tekrar deneyebilsin
                        } finally {
                            // Set'ten sil (biraz gecikmeli sil ki event spam olmasın)
                            setTimeout(() => {
                                returningBots.delete(client.user.id);
                            }, 2000);
                        }
                    }, 5000); // 5 saniye

                } catch (e) {
                    console.error('[VOICE] Protection logic error:', e);
                    returningBots.delete(client.user.id);
                }
            }
        }

        // Kanal Değişikliği / Giriş Kontrolü
        if (oldState.channelId === newState.channelId) return;

        // Voice Greeting Logic
        if (config.voice && config.voice.voiceGreeting && newState.channelId === config.voice.voiceGreeting) {

            // Greetings Listesi Kontrolü
            const greetings = config.voice.greetings || [];
            const userGreeting = greetings.find(g => g.id === newState.member.id);

            // Eğer listede varsa
            if (userGreeting && !newState.member.user.bot) {
                try {
                    const connection = joinVoiceChannel({
                        channelId: newState.channelId,
                        guildId: newState.guild.id,
                        adapterCreator: newState.guild.voiceAdapterCreator,
                    });

                    const player = createAudioPlayer();
                    const soundPath = path.join(__dirname, '../../', userGreeting.sound);

                    const resource = createAudioResource(soundPath);
                    player.play(resource);
                    connection.subscribe(player);
                } catch (e) {
                    console.error('[VOICE] Greeting error:', e);
                }
            }
        }

        // Hedef Kanal (Mülakat Bekleme Odası)
        const triggerChannelId = config.channels.interviewTrigger;

        // Sadece hedef kanala GİRİŞ veya TAŞINMA durumunda çalış
        if (newState.channelId === triggerChannelId) {
            const member = newState.member;
            const guild = newState.guild;

            // Kayıtsız Üye Kontrolü (Opsiyonel: Sadece kayıtsızlar için mi? User 'kayıtsız üyeler' dedi)
            // Ancak yetkililer test için girebilir, onlara da açması sorun olmaz.
            // Yine de rol kontrolü ekleyebiliriz.
            /* 
            const unregisteredRole = config.roles.unregisteredRole;
            if (unregisteredRole && !member.roles.cache.has(unregisteredRole)) {
                 // Yetkili değilse ve kayıtsız değilse belki işlem yapmayız?
                 // Şu anlık herkes için açalım.
            }
            */

            try {
                // Kategori: Bekleme odasının olduğu kategori
                const triggerChannel = guild.channels.cache.get(triggerChannelId);
                const parentId = triggerChannel ? triggerChannel.parentId : null;

                // Staff Rolü
                const staffRoleId = config.roles.registerStaffRole; // StaffRole

                // Mülakat Odası Oluştur
                const channelName = `Mülakat | ${member.displayName}`;

                const newChannel = await guild.channels.create({
                    name: channelName,
                    type: ChannelType.GuildVoice,
                    parent: parentId,
                    permissionOverwrites: [
                        {
                            id: guild.id, // @everyone
                            deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect]
                        },
                        {
                            id: member.id, // Kullanıcı
                            allow: [
                                PermissionFlagsBits.ViewChannel,
                                PermissionFlagsBits.Connect,
                                PermissionFlagsBits.Speak,
                                PermissionFlagsBits.Stream, // Ekran paylaşımı gerekebilir
                                PermissionFlagsBits.SendMessages, // 
                                PermissionFlagsBits.ReadMessageHistory
                            ]
                        },
                        {
                            id: staffRoleId, // Yetkili
                            allow: [
                                PermissionFlagsBits.ViewChannel,
                                PermissionFlagsBits.Connect,
                                PermissionFlagsBits.Speak,
                                PermissionFlagsBits.MuteMembers,
                                PermissionFlagsBits.DeafenMembers,
                                PermissionFlagsBits.MoveMembers,
                                PermissionFlagsBits.SendMessages,
                                PermissionFlagsBits.ReadMessageHistory
                            ]
                        }
                    ]
                });

                // Kullanıcıyı yeni odaya taşı
                await member.voice.setChannel(newChannel);

                // Embed Hazırla
                const bannerPath = path.join(__dirname, '../../assets/banner.png');
                const attachment = new AttachmentBuilder(bannerPath, { name: 'banner.png' });

                const embed = new EmbedBuilder()
                    .setColor(config.colors.info)
                    .setDescription(`Merhaba ${member}, mülakat odasına hoşgeldin. En yakın zamanda müsait olan <@&${staffRoleId}> yetkililerimiz seninle ilgilenecektir. Bu süreç boyunca altta bulunan bilgileri doldurunuz.`)
                    .addFields(
                        { name: `${config.emojis.paper} Form`, value: '```\nISIM:\nYAŞ:\nSTEAM PROFIL:\n```', inline: false }
                    )
                    .setImage('attachment://banner.png')
                    .setFooter({ text: `${config.branding.name} - Mülakat Sistemi` });

                // Sesli kanalın kendi chatine mesaj at (Voice Text Channel)
                // Not: Sesli kanalların text chat'i artık var ama her sunucuda aktif olmayabilir veya botun görebilmesi gerekir.
                // ChannelType.GuildVoice artık text-capable.
                await newChannel.send({
                    content: `<@&${staffRoleId}> | ${member}`,
                    embeds: [embed],
                    files: [attachment]
                });

                // Temizlik için Active Interviews Listesine ekle (İleride gerekirse)
                // activeInterviews.set(member.id, newChannel.id);

            } catch (error) {
                console.error('Mülakat odası oluşturma hatası:', error);
            }

        }

        // Çıkış Kontrolü (Oda Silme)
        // Eğer kullanıcı kendi mülakat odasından çıktıysa ve oda boş kaldıysa sil.
        if (oldState.channel && oldState.channel.name.startsWith('Mülakat |')) {
            if (oldState.channel.members.size === 0) {
                try {
                    await oldState.channel.delete();
                } catch (e) {
                    console.error('Mülakat odası silme hatası:', e);
                }
            }
        }
    }
};
