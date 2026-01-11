const config = require('../config');
const { isGuardEnabled } = require('./protectionManager');

// Spam haritası (Memory) - Modül içinde tutulur
const spamMap = new Map();

/**
 * Mesaj içeriklerini kontrol eder ve gerekli işlemleri yapar.
 * @param {Message} message - Kontrol edilecek mesaj objesi
 * @param {Client} client - Discord client objesi
 * @returns {Promise<boolean>} - Eğer mesaj silindiyse veya işlem yapıldıysa true döner
 */
async function checkProtections(message, client) {
    if (message.author.bot) return false;
    if (!message.guild) return false;

    // GLOBAL SYSTEM & CHAT PROTECTION CHECK
    const isGlobalChatEnabled = await isGuardEnabled(client, message.guild.id, 'chat');
    if (!isGlobalChatEnabled) return false;

    // Yetki Kontrolleri
    // Yetki Kontrolleri
    const protections = config.protections;
    const isOwner = config.guard.botOwnerIds.includes(message.author.id);

    // Guard Whitelist (Basic) Kontrolü
    const guardWhitelist = config.guard?.whitelist?.basic || [];
    const isGuardWhitelisted = guardWhitelist.includes(message.author.id);

    // Custom Bypass Role Kontrolü
    let hasBypassRole = false;
    const bypassRoles = protections.bypassRole;
    if (bypassRoles) {
        const roles = Array.isArray(bypassRoles) ? bypassRoles : [bypassRoles];
        hasBypassRole = roles.some(roleId => message.member.roles.cache.has(roleId));
    }

    // Muafiyet Kontrolü (Owner OR Guard Whitelist OR Bypass Role)
    const isExempt = isOwner || isGuardWhitelisted || hasBypassRole;

    // 1. SPAM KORUMASI
    if (protections && protections.spam && protections.spam.enabled && !isExempt) {
        const now = Date.now();
        const userData = spamMap.get(message.author.id) || { count: 0, lastMessage: 0 };

        if (now - userData.lastMessage < protections.spam.time) {
            userData.count++;
            if (userData.count >= protections.spam.limit) {
                if (message.deletable) message.delete().catch(() => { });
                const tempMsg = await message.channel.send(`${message.author}, lütfen spam yapmayınız! (5 saniyede ${protections.spam.limit} mesaj)`);
                setTimeout(() => tempMsg.delete().catch(() => { }), 3000);
                return true;
            }
        } else {
            userData.count = 1;
            userData.lastMessage = now;
        }
        spamMap.set(message.author.id, userData);
    }

    // 2. LİNK KORUMASI
    if (protections && protections.links && protections.links.enabled && !isExempt) {
        const urlRegex = /(https?:\/\/[^\s]+)|(www\.[^\s]+)/gi;
        if (urlRegex.test(message.content)) {
            if (message.deletable) message.delete().catch(() => { });
            const tempMsg = await message.channel.send(`${message.author}, bu sunucuda link paylaşımı yasaktır!`);
            setTimeout(() => tempMsg.delete().catch(() => { }), 3000);
            return true;
        }
    }

    // 3. INVITE (DAVET) KORUMASI
    if (protections && protections.invites && protections.invites.enabled && !isExempt) {
        const inviteRegex = /(discord\.gg\/|discord\.com\/invite\/|discordapp\.com\/invite\/)[a-zA-Z0-9]+/gi;
        if (inviteRegex.test(message.content)) {
            if (message.deletable) message.delete().catch(() => { });
            const tempMsg = await message.channel.send(`${message.author}, bu sunucuda davet linki paylaşımı yasaktır!`);
            setTimeout(() => tempMsg.delete().catch(() => { }), 3000);
            return true;
        }
    }

    // 4. KÜFÜR FİLTRESİ
    if (protections && protections.profanity && protections.profanity.enabled && !isExempt) {
        const forbiddenWords = (client.wordLists && client.wordLists.forbidden) ? client.wordLists.forbidden : (protections.profanity.words || []);
        const exceptions = (client.wordLists && client.wordLists.exceptions) ? client.wordLists.exceptions : (protections.profanity.exceptions || []);

        // 1. Normalleştirme
        let cleanContent = message.content.toLowerCase()
            .replace(/0/g, 'o')
            .replace(/1/g, 'i')
            .replace(/3/g, 'e')
            .replace(/4/g, 'a')
            .replace(/5/g, 's')
            .replace(/7/g, 't')
            .replace(/@/g, 'a')
            .replace(/[^a-z0-9ğüşıöç ]/gi, '');

        const words = cleanContent.split(/\s+/);
        let detectedWord = null;

        // 2. Kontrol Mantığı
        const containsProfanity = words.some(word => {
            // A) İstisna Kontrolü (Tam Eşleşme) - ÖNCELİKLİ
            // Eğer kelime istisna listesinde varsa, güvenlidir.
            if (exceptions.includes(word)) return false;

            // B) Yasaklı Kelime Kontrolü
            // Eğer yasaklı kelime 3 harf veya daha kısaysa TAM EŞLEŞME (word === forbidden)
            // Eğer 4 harf veya daha uzunsa İÇİNDE GEÇİYOR MU (word.includes(forbidden))
            const foundForbidden = forbiddenWords.find(forbidden => {
                if (forbidden.length <= 3) {
                    return word === forbidden;
                } else {
                    return word.includes(forbidden);
                }
            });

            if (foundForbidden) {
                detectedWord = foundForbidden; // Loglamak için yakalanan kelimeyi kaydet
                return true;
            }
            return false;
        });

        if (containsProfanity) {
            if (message.deletable) message.delete().catch(() => { });
            const tempMsg = await message.channel.send(`${message.author}, lütfen kelimelerine dikkat et! ${config.emojis.warning}`);
            setTimeout(() => tempMsg.delete().catch(() => { }), 5000);

            // LOGLAMA (Sadece Küfür Log Kanalına)
            const Logger = require('./logger');
            Logger.log(message.guild, 'profanity', {
                color: config.colors.error,
                title: 'Küfür Tespit Edildi',
                content: `${message.author}, mesajınız **${detectedWord}** benzeri kullanımı nedeniyle silindi. ${config.emojis.warning}`,
                fields: [
                    { name: 'Kanal', value: `${message.channel}`, inline: true },
                    { name: 'Kullanıcı', value: `${message.author.tag}`, inline: true },
                    { name: 'Yakalanan Kelime', value: `||${detectedWord}||`, inline: true }, // Spoiler içinde
                    { name: 'Mesaj İçeriği', value: `\`\`\`${message.content}\`\`\``, inline: false }
                ],
                footer: { text: `User ID: ${message.author.id}` }
            });

            return true;
        }
    }

    // 5. CAPS KORUMASI
    if (protections && protections.caps && protections.caps.enabled && !isExempt) {
        const content = message.content.replace(/[^a-zA-ZçğıöşüÇĞİÖŞÜ]/g, '');
        if (content.length >= 5) {
            const upperCaseCount = content.split('').filter(char => char === char.toUpperCase()).length;
            const ratio = upperCaseCount / content.length;

            if (ratio > protections.caps.threshold) {
                if (message.deletable) message.delete().catch(() => { });
                const tempMsg = await message.channel.send(`${message.author}, lütfen büyük harf kullanımına dikkat ediniz! (%${protections.caps.threshold * 100} üzeri)`);
                setTimeout(() => tempMsg.delete().catch(() => { }), 3000);
                return true;
            }
        }
    }

    return false;
}

module.exports = checkProtections;
