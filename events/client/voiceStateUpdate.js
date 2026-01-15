const { joinVoiceChannel, createAudioPlayer, createAudioResource, StreamType } = require('@discordjs/voice');
const { ChannelType, PermissionFlagsBits, EmbedBuilder, AttachmentBuilder } = require('discord.js');
const config = require('../../config');
const path = require('path');
const fs = require('fs');
const ffmpegPath = require('ffmpeg-static');
const { spawn } = require('child_process');
let chalk;
try { chalk = require('chalk'); } catch { chalk = { blue: (t) => t, red: (t) => t, yellow: (t) => t }; }

// Mülakat odalarını takip etmek için Map (Opsiyonel cleanup için)
// const activeInterviews = new Map(); 

// Bot Koruma Durumu takibi (Döngüyü önlemek için)
const returningBots = new Set();

function createOggOpusStream(filePath) {
    const ffmpeg = spawn(ffmpegPath, [
        '-i', filePath,
        '-c:a', 'libopus',
        '-f', 'ogg',
        '-'
    ]);
    // Hata dinleyicileri ekleyelim ki süreç ölmesin
    ffmpeg.stderr.on('data', () => { }); // Logları yutabiliriz veya debug için açabiliriz
    ffmpeg.on('error', (err) => console.log('FFmpeg spawn error:', err));
    return ffmpeg.stdout;
}

module.exports = {
    name: 'voiceStateUpdate',
    async execute(oldState, newState, client) {

        // --- BOT PROTECTION LOGIC ---
        // Sadece Main Bot (client.user.id) için işlem yap
        // (client.isMain kontrolü clientManager'dan gelen client objesinde varsa çalışır, 
        // yoksa sadece ID kontrolü yeterli)

        if (oldState.member && oldState.member.id === client.user.id) {

            // Eğer config'de 24/7 kanalı ayarlı değilse işlem yapma
            if (!config.voice || !config.voice.voice247) return;

            const targetChannelId = config.voice.voice247;

            // Eğer bot şu an geri dönme sürecindeyse, yeni eventleri yoksay
            if (returningBots.has(client.user.id)) {
                // Eğer hedef kanala vardıysa, set'ten çıkar
                if (newState.channelId === targetChannelId) {
                    returningBots.delete(client.user.id);
                    console.log(chalk.green('[VOICE] Bot güvenli kanala başarıyla ulaştı, koruma durumu sıfırlandı.'));

                    // Geri dönüşte "ciddiyet.mp3" çal (Disconnect Sound özelliği buraya entegre)
                    if (config.voice.disconnectSound) {
                        const soundPath = path.resolve(config.voice.disconnectSound);
                        if (fs.existsSync(soundPath)) {
                            try {
                                const connection = joinVoiceChannel({
                                    channelId: newState.channelId,
                                    guildId: newState.guild.id,
                                    adapterCreator: newState.guild.voiceAdapterCreator,
                                    selfDeaf: false,
                                    selfMute: false
                                });
                                const player = createAudioPlayer();
                                const stream = createOggOpusStream(soundPath);
                                const resource = createAudioResource(stream, { inputType: StreamType.OggOpus });
                                player.play(resource);
                                connection.subscribe(player);
                            } catch (e) {
                                console.error('[VOICE] Disconnect sound error:', e);
                            }
                        }
                    }
                }
                return;
            }

            // 1. Durum: Bot kanaldan düştü (Disconnect) -> Auto Reconnect
            if (!newState.channelId) {
                // Disconnect durumunda da returningBots listesine ekleyelim ki,
                // geri bağlandığında "ben geldim" (ciddiyet.mp3) çalsın.
                returningBots.add(client.user.id);

                const channel = oldState.guild.channels.cache.get(targetChannelId);
                if (channel) {
                    console.log(chalk.yellow('[VOICE] Bot disconnected. Attempting auto-reconnect...'));
                    setTimeout(() => {
                        try {
                            joinVoiceChannel({
                                channelId: channel.id,
                                guildId: channel.guild.id,
                                adapterCreator: channel.guild.voiceAdapterCreator,
                                selfDeaf: false,
                                selfMute: false
                            });
                            console.log(chalk.green(`[VOICE] Reconnected to ${channel.name}`));
                        } catch (e) {
                            console.error('[VOICE] Auto-reconnect failed:', e);
                        }
                    }, 5000);
                }
                return;
            }

            // 2. Durum: Bot başka bir kanala taşındı (Move) -> Protection
            if (newState.channelId !== targetChannelId) {
                console.log(chalk.yellow(`[VOICE PROTECTION] Bot ${newState.channel.name} kanalına çekildi! (Hedef: ${targetChannelId})`));

                // Koruma moduna al
                returningBots.add(client.user.id);

                // Koruma sesi çal
                if (config.voice && config.voice.protectionSound) {
                    const soundPath = path.resolve(config.voice.protectionSound);

                    if (fs.existsSync(soundPath)) {
                        try {
                            const connection = joinVoiceChannel({
                                channelId: newState.channelId,
                                guildId: newState.guild.id,
                                adapterCreator: newState.guild.voiceAdapterCreator,
                                selfDeaf: false,
                                selfMute: false
                            });

                            const player = createAudioPlayer();

                            // FIX: Using ffmpeg to stream OggOpus directly to avoid opusscript crash
                            const stream = createOggOpusStream(soundPath);
                            const resource = createAudioResource(stream, {
                                inputType: StreamType.OggOpus,
                                inlineVolume: true
                            });

                            player.play(resource);
                            connection.subscribe(player);

                            console.log(chalk.blue('[VOICE PROTECTION] Koruma sesi çalınıyor...'));

                            // Sesi çaldıktan sonra geri taşı
                            setTimeout(async () => {
                                try {
                                    const currentMember = await newState.guild.members.fetch(client.user.id);
                                    if (currentMember.voice.channelId && currentMember.voice.channelId !== targetChannelId) {
                                        const targetChannel = newState.guild.channels.cache.get(targetChannelId);
                                        if (targetChannel) {
                                            joinVoiceChannel({
                                                channelId: targetChannel.id,
                                                guildId: targetChannel.guild.id,
                                                adapterCreator: targetChannel.guild.voiceAdapterCreator,
                                                selfDeaf: false,
                                                selfMute: false
                                            });
                                        }
                                        await currentMember.voice.setChannel(targetChannelId);
                                        console.log(chalk.green('[VOICE] Bot güvenli kanalına geri döndü.'));
                                    }
                                } catch (err) {
                                    console.error('[VOICE] Geri taşıma hatası:', err);
                                } finally {
                                    setTimeout(() => { returningBots.delete(client.user.id); }, 2000);
                                }
                            }, 5000); // 5 saniyede geri al

                        } catch (error) {
                            console.error('[VOICE PROTECTION] Ses çalma hatası:', error);
                        }
                    } else {
                        console.error('[VOICE PROTECTION] Ses dosyası bulunamadı:', soundPath);
                    }
                }
            }
        } // End Bot Protection Logic


        // --- INTERVIEW ROOM LOGIC (Using client object agnostic if possible, but mostly main bot) ---
        // Sadece main bot eventleri işlesin, workerlar mülakat odası açmaya çalışmasın (duplicate prevent)
        if (client.isMain === false) return; // Eğer isMain property'si set edilmişse.

        // Hedef Kanal (Mülakat Bekleme Odası)
        const triggerChannelId = config.channels.interviewTrigger;

        // Sadece hedef kanala GİRİŞ veya TAŞINMA durumunda çalış
        if (newState.channelId === triggerChannelId && oldState.channelId !== triggerChannelId) {
            const member = newState.member;
            const guild = newState.guild;

            // Botlar tetiklemesin
            if (member.user.bot) return;

            try {
                // Kategori: Bekleme odasının olduğu kategori
                const triggerChannel = guild.channels.cache.get(triggerChannelId);
                const parentId = triggerChannel ? triggerChannel.parentId : null;

                // Staff Rolü
                const staffRoleId = config.roles.registerStaffRole;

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
                                PermissionFlagsBits.Stream,
                                PermissionFlagsBits.SendMessages,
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
                let embeds = [];
                let files = [];
                const bannerPath = path.join(__dirname, '../../assets/banner.png');

                if (fs.existsSync(bannerPath)) {
                    const attachment = new AttachmentBuilder(bannerPath, { name: 'banner.png' });
                    files.push(attachment);

                    const embed = new EmbedBuilder()
                        .setColor(config.colors.info)
                        .setDescription(`Merhaba ${member}, mülakat odasına hoşgeldin. En yakın zamanda müsait olan <@&${staffRoleId}> yetkililerimiz seninle ilgilenecektir. Bu süreç boyunca altta bulunan bilgileri doldurunuz.`)
                        .addFields(
                            { name: `${config.emojis.paper} Form`, value: '```\nISIM:\nYAŞ:\nSTEAM PROFIL:\n```', inline: false }
                        )
                        .setImage('attachment://banner.png')
                        .setFooter({ text: `${config.branding.name} - Mülakat Sistemi` });
                    embeds.push(embed);
                } else {
                    const embed = new EmbedBuilder()
                        .setColor(config.colors.info)
                        .setDescription(`Merhaba ${member}, mülakat odasına hoşgeldin. En yakın zamanda müsait olan <@&${staffRoleId}> yetkililerimiz seninle ilgilenecektir.`)
                        .addFields(
                            { name: `${config.emojis.paper} Form`, value: '```\nISIM:\nYAŞ:\nSTEAM PROFIL:\n```', inline: false }
                        )
                        .setFooter({ text: `${config.branding.name} - Mülakat Sistemi` });
                    embeds.push(embed);
                }

                // Sesli kanalın kendi chatine mesaj at
                await newChannel.send({
                    content: `<@&${staffRoleId}> | ${member}`,
                    embeds: embeds,
                    files: files
                });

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
