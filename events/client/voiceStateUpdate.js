const { joinVoiceChannel, createAudioPlayer, createAudioResource, StreamType } = require('@discordjs/voice');
const config = require('../../config');
const path = require('path');
const fs = require('fs');
let chalk;
try { chalk = require('chalk'); } catch { chalk = { blue: (t) => t, red: (t) => t, yellow: (t) => t }; }

module.exports = {
    name: 'voiceStateUpdate',
    async execute(oldState, newState, client) {
        // Sadece Main Bot (client.user.id) için işlem yap, workerlar karışmasın
        if (!client.isMain) return;
        if (newState.member.id !== client.user.id) return;

        // Bot ses kanalından ayrıldıysa veya yeri değiştiyse
        // Eğer config.voice.voice247 kanalından AYRI bir kanala geçerse
        const targetChannelId = config.voice.voice247;

        // Eğer bot hedef kanalda değilse
        if (newState.channelId && newState.channelId !== targetChannelId) {
            console.log(chalk.yellow(`[VOICE PROTECTION] Bot ${newState.channel.name} kanalına çekildi! (Hedef: ${targetChannelId})`));

            // Koruma sesi çal
            if (config.voice && config.voice.protectionSound) {
                const soundPath = path.resolve(config.voice.protectionSound);

                if (fs.existsSync(soundPath)) {
                    // Yeni kanalda ses çalmak için player oluştur
                    // Zaten o kanala taşındığı için connection'ı yeniden kurmamıza gerek yok, 
                    // ama @discordjs/voice state'ini güncellememiz gerekebilir.
                    // En garantisi joinVoiceChannel ile o anki kanala adapter'ı set etmek.

                    try {
                        const connection = joinVoiceChannel({
                            channelId: newState.channelId,
                            guildId: newState.guild.id,
                            adapterCreator: newState.guild.voiceAdapterCreator,
                            selfDeaf: false,
                            selfMute: false
                        });

                        const player = createAudioPlayer();
                        const resource = createAudioResource(soundPath, {
                            inputType: StreamType.Arbitrary,
                            inlineVolume: true
                        });
                        // resource.volume.setVolume(1.0); // Ses seviyesi

                        player.play(resource);
                        connection.subscribe(player);

                        console.log(chalk.blue('[VOICE PROTECTION] Koruma sesi çalınıyor...'));

                        // Ses bitince veya kısa bir süre sonra botu geri eski kanalına taşıyabiliriz
                        // Ama şimdilik sadece ses çalmasını istiyoruz.
                    } catch (error) {
                        console.error('[VOICE PROTECTION] Ses çalma hatası:', error);
                    }
                } else {
                    console.error('[VOICE PROTECTION] Ses dosyası bulunamadı:', soundPath);
                }
            }
        }
    }
};
