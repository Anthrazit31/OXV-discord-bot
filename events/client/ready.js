const { Events, ActivityType, EmbedBuilder, ChannelType, PermissionFlagsBits } = require('discord.js');
const { joinVoiceChannel } = require('@discordjs/voice');
const PunishmentTimer = require('../../models/punishment_timer');
const config = require('../../config');
const fs = require('fs');
const path = require('path');
const Backup = require('../../commands/guard/backup');

let chalk;
try { chalk = require('chalk'); } catch { chalk = { green: (t) => t, yellow: (t) => t, red: (t) => t }; }

module.exports = {
    name: Events.ClientReady, // Updated from 'ready'
    once: true,
    async execute(client) {
        console.log(chalk.green(`LOG: ${client.user.tag} ismiyle giriş yapıldı!`));

        // Guard Cache Initialization
        client.guardCache = new Map();

        // 1. 24/7 Ses Kanalına Bağlan (Hemen başlat)
        // 1. 24/7 Ses Kanalına Bağlan (Hemen başlat)
        connectToVoice(client);

        // 2. Log Kanalları Kurulumu
        setupLogChannels(client); // Await opsiyonel, log kanalları hemen lazım değilse

        // 3. Invite Cache
        cacheInvites(client);

        // 4. Wordlist Yükleme (Arka planda çalışsın)
        loadWordLists(client);

        // 5. Presence
        client.user.setPresence({
            activities: [{ name: 'Ticket & Guard & Moderation & Logs', type: ActivityType.Watching }],
            status: 'online',
        });

        // 6. Döngüler
        startLoops(client);

        // 7. Update Checker
        const { checkUpdates } = require('../../utils/updateAnnouncer');
        checkUpdates(client);

        // 8. Stats Manager Init (Sync JSONs)
        const StatsManager = require('../../utils/statsManager');
        await StatsManager.init();
    },
};

// --- Helper Functions ---

async function connectToVoice(client) {
    console.log('[DEBUG] connectToVoice fonksiyonu çağrıldı ve çalışıyor.');
    if (config.voice && config.voice.voice247) {
        try {
            // Cache yerine fetch kullanıp kanalı garanti bulalım
            // Fetch timeout ekleyebiliriz ama default da iş görür.
            const channel = await client.channels.fetch(config.voice.voice247).catch(() => null);
            if (channel) {
                joinVoiceChannel({
                    channelId: channel.id,
                    guildId: channel.guild.id,
                    adapterCreator: channel.guild.voiceAdapterCreator,
                    selfDeaf: false,
                    selfMute: false
                });
                console.log(chalk.green(`[VOICE] 24/7 ses kanalına bağlanıldı: ${channel.name}`));
            } else {
                console.error(chalk.red('[VOICE] Belirtilen 24/7 ses kanalı bulunamadı (ID hatalı veya bot erişemiyor).'));
            }
        } catch (e) {
            console.error(chalk.red('[VOICE] Ses kanalına bağlanma hatası:'), e);
        }
    }
}

async function loadWordLists(client) {
    client.wordLists = { forbidden: [], exceptions: [] };
    const WordList = require('../../models/WordList');
    const mongoose = require('mongoose');

    // Wait for DB connection
    if (mongoose.connection.readyState !== 1) {
        console.log(chalk.yellow('[WORDLIST] Veritabanı bağlantısı bekleniyor...'));
        await new Promise(resolve => {
            const check = setInterval(() => {
                if (mongoose.connection.readyState === 1) {
                    clearInterval(check);
                    resolve();
                }
            }, 1000);
            // 30 saniye sonra pes et
            setTimeout(() => { clearInterval(check); resolve(); }, 30000);
        });
    }

    try {
        if (mongoose.connection.readyState !== 1) {
            console.error(chalk.red('[WORDLIST] Veritabanı bağlanamadı, wordlist yüklenemedi.'));
            return;
        }
        const allWords = await WordList.find({});

        const forbiddenPath = path.join(__dirname, '../../wordlists/yasakli.txt');
        const exceptionsPath = path.join(__dirname, '../../wordlists/istisna.txt');
        let migrationCount = 0;

        const dbForbiddenCount = allWords.filter(w => w.type === 'forbidden').length;
        const dbExceptionCount = allWords.filter(w => w.type === 'exception').length;

        console.log(chalk.yellow(`[WORDLIST] DB Durumu: ${dbForbiddenCount} yasaklı, ${dbExceptionCount} istisna.`));

        // --- Yasaklı Migration ---
        if (dbForbiddenCount === 0 && fs.existsSync(forbiddenPath)) {
            console.log(chalk.yellow('[WORDLIST] Yasaklı kelimeler veritabanına aktarılıyor (Bu işlem sürebilir)...'));
            const data = fs.readFileSync(forbiddenPath, 'utf8');
            const words = data.split('\n').map(l => l.trim()).filter(l => l.length > 0);

            const operations = words.map(w => ({
                updateOne: {
                    filter: { word: w, type: 'forbidden' },
                    update: { $set: { word: w, type: 'forbidden', addedBy: 'SYSTEM_MIGRATION' } },
                    upsert: true
                }
            }));

            if (operations.length > 0) {
                const chunkSize = 5000;
                for (let i = 0; i < operations.length; i += chunkSize) {
                    const chunk = operations.slice(i, i + chunkSize);
                    await WordList.bulkWrite(chunk);
                    console.log(chalk.green(`[WORDLIST] Yasaklı kelime chunk: ${i}/${operations.length}`));
                }
                migrationCount += operations.length;
            }
        }

        // --- İstisna Migration ---
        if (dbExceptionCount === 0 && fs.existsSync(exceptionsPath)) {
            console.log(chalk.yellow('[WORDLIST] İstisna kelimeler veritabanına aktarılıyor (Bu işlem sürebilir)...'));
            const data = fs.readFileSync(exceptionsPath, 'utf8');
            const words = data.split('\n').map(l => l.trim()).filter(l => l.length > 0);

            const operations = words.map(w => ({
                updateOne: {
                    filter: { word: w, type: 'exception' },
                    update: { $set: { word: w, type: 'exception', addedBy: 'SYSTEM_MIGRATION' } },
                    upsert: true
                }
            }));

            if (operations.length > 0) {
                const chunkSize = 5000;
                for (let i = 0; i < operations.length; i += chunkSize) {
                    const chunk = operations.slice(i, i + chunkSize);
                    await WordList.bulkWrite(chunk);
                    console.log(chalk.green(`[WORDLIST] İstisna kelime chunk: ${i}/${operations.length}`));
                }
                migrationCount += operations.length;
            }
        }

        // --- Memory'ye Yükle ---
        // Migration olduysa yeniden çek, olmadıysa mevcutu kullan
        if (migrationCount > 0) {
            console.log(chalk.green(`[WORDLIST] Migration tamamlandı.`));
            const newWords = await WordList.find({});
            client.wordLists.forbidden = newWords.filter(w => w.type === 'forbidden').map(w => w.word);
            client.wordLists.exceptions = newWords.filter(w => w.type === 'exception').map(w => w.word);
        } else {
            client.wordLists.forbidden = allWords.filter(w => w.type === 'forbidden').map(w => w.word);
            client.wordLists.exceptions = allWords.filter(w => w.type === 'exception').map(w => w.word);
        }

        console.log(chalk.green(`[WORDLIST] Yüklendi: ${client.wordLists.forbidden.length} yasaklı, ${client.wordLists.exceptions.length} istisna.`));

    } catch (e) {
        console.error('[WORDLIST] HATA:', e);
    }
}

async function setupLogChannels(client) {
    if (!config.logs || !config.logs.channels) return;

    for (const [guildId, guild] of client.guilds.cache) {
        try {
            const needsPhysicalChannel = Object.values(config.logs.channels).some(conf => {
                if (typeof conf === 'string') return conf.length > 0;
                return conf.name && conf.name.length > 0;
            });

            if (!needsPhysicalChannel) continue;

            let categoryId = config.logs.categoryId;
            let category = guild.channels.cache.get(categoryId);

            if (!category && categoryId === 'LOG_CATEGORY_ID') {
                category = guild.channels.cache.find(c => c.name === config.branding.logCategoryName && c.type === ChannelType.GuildCategory);
                if (!category) {
                    try {
                        category = await guild.channels.create({
                            name: config.branding.logCategoryName,
                            type: ChannelType.GuildCategory,
                            permissionOverwrites: [{ id: guild.id, deny: [PermissionFlagsBits.ViewChannel] }]
                        });
                        console.log(chalk.green(`[SETUP] Log kategorisi oluşturuldu: ${category.name}`));
                    } catch (e) { console.error('Kategori hatası:', e); continue; }
                }
            }
            if (!category) continue;
            for (const [key, channelConf] of Object.entries(config.logs.channels)) {
                const channelName = (typeof channelConf === 'object') ? channelConf.name : channelConf;
                if (!channelName) continue;
                let channel = guild.channels.cache.find(c => c.name === channelName && c.parentId === category.id);
                if (!channel) {
                    try {
                        channel = await guild.channels.create({
                            name: channelName,
                            type: ChannelType.GuildText,
                            parent: category.id,
                            topic: `Otomatik log: ${key}`,
                            permissionOverwrites: [{ id: guild.id, deny: [PermissionFlagsBits.ViewChannel] }]
                        });
                        console.log(chalk.green(`[SETUP] Log kanalı oluşturuldu: ${channel.name}`));
                    } catch (e) { console.error(`Log kanal hatası (${channelName}):`, e); }
                }
            }
        } catch (error) { console.error(`Log kurulum hatası (${guild.name}):`, error); }
    }
}

async function cacheInvites(client) {
    client.invites = new Map();
    for (const [guildId, guild] of client.guilds.cache) {
        try {
            const invites = await guild.invites.fetch();
            const inviteCodeUses = new Map();
            invites.each(inv => inviteCodeUses.set(inv.code, inv.uses));
            client.invites.set(guildId, inviteCodeUses);
            console.log(chalk.green(`[INVITE] ${guild.name} için ${invites.size} davet cachelendi.`));
        } catch (err) { console.log(chalk.red(`[INVITE] ${guild.name} davetleri çekilemedi.`)); }
    }
}

function startLoops(client) {
    // Backup
    setInterval(async () => {
        for (const [id, guild] of client.guilds.cache) {
            try { await Backup.createBackup(guild, 'auto'); } catch (err) { console.error(`Backup Err:`, err); }
        }
    }, 12 * 60 * 60 * 1000);

    // Punishment
    setInterval(async () => {
        const now = new Date();
        const expiredPunishments = await PunishmentTimer.find({ endTime: { $lte: now }, active: true, type: 'wl_ceza' });
        for (const punishment of expiredPunishments) {
            try {
                const guild = client.guilds.cache.get(punishment.guildId);
                if (!guild) continue;
                const member = await guild.members.fetch(punishment.userId).catch(() => null);
                if (member) {
                    for (const roleId of punishment.rolesRemoved) {
                        if (!member.roles.cache.has(roleId)) await member.roles.add(roleId).catch(() => { });
                    }
                    const karakterOnayRole = config.punishmentSystem.karakterOnayRole;
                    if (karakterOnayRole && !member.roles.cache.has(karakterOnayRole)) member.roles.add(karakterOnayRole).catch(() => { });

                    const logChannel = guild.channels.cache.get(config.punishmentSystem.whitelistCezaLogChannel);
                    if (logChannel) {
                        const embed = new EmbedBuilder()
                            .setColor('#3498db')
                            .setDescription(`${config.emojis.scribbleWarning} ${member} süresi dolduğu için cezası kalktı.`)
                            .setFooter({ text: config.branding.name });
                        logChannel.send({ content: `<@${member.id}>`, embeds: [embed] });
                    }
                }
                await PunishmentTimer.updateOne({ _id: punishment._id }, { $set: { active: false } });
                console.log(chalk.yellow(`[SYSTEM] ${punishment.userId} ceza bitti.`));
            } catch (e) { console.error('Ceza kaldırma hatası:', e); }
        }
    }, 60000);
}
