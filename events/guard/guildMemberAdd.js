const { AuditLogEvent, EmbedBuilder } = require('discord.js');
const config = require('../../config');
const moment = require('moment');
const { isGuardEnabled } = require('../../utils/protectionManager');

module.exports = {
    name: 'guildMemberAdd',
    async execute(member) {
        const guild = member.guild;

        // ----------------------------------------------------------------
        // 1. ANTI-BOT GUARD
        // ----------------------------------------------------------------
        if (!(await isGuardEnabled(member.client, guild.id, 'bot'))) return;
        if (member.user.bot && config.guard && config.guard.antiBot && config.guard.antiBot.enabled) {
            // Botu kim ekledi?
            const fetchedLogs = await guild.fetchAuditLogs({
                limit: 1,
                type: AuditLogEvent.BotAdd,
            }).catch(() => null);

            if (fetchedLogs) {
                const botAddLog = fetchedLogs.entries.first();
                if (botAddLog && botAddLog.target.id === member.id) {
                    const executor = botAddLog.executor;

                    // Whitelist kontrolü
                    if (!config.guard.botOwnerIds.includes(executor.id) &&
                        !config.guard.antiBot.whitelist.includes(executor.id)) {

                        // İZİNSİZ BOT!

                        // 1. Botu at
                        await member.kick('Guard: İziniz bot girişi');

                        // 2. Ekleyeni cezalandır
                        const executorMember = await guild.members.fetch(executor.id).catch(() => null);
                        if (executorMember) {
                            try {
                                const rolesToRemove = executorMember.roles.cache.filter(role => role.id !== guild.id && role.managed === false);
                                await executorMember.roles.remove(rolesToRemove);

                                if (config.roles && config.roles.unregisteredRole) {
                                    await executorMember.roles.add(config.roles.unregisteredRole);
                                }
                                console.log(`[GUARD] ${executor.tag} izinsiz bot (${member.user.tag}) eklediği için cezalandırıldı.`);
                            } catch (err) {
                                console.error('Anti-Bot ceza hatası:', err);
                            }
                        }

                        // 3. Logla
                        const guardLogId = config.logs?.channels?.guardLog;
                        if (guardLogId) {
                            const logChannel = guild.channels.cache.find(c => c.name === guardLogId || c.id === guardLogId);
                            if (logChannel) {
                                const embed = new EmbedBuilder()
                                    .setColor(config.colors.error)
                                    .setTitle('🛡️ Anti-Bot Guard Tetiklendi')
                                    .setDescription(`${executor} (**${executor.tag}**) izinsiz bir bot eklediği için cezalandırıldı.`)
                                    .addFields(
                                        { name: 'Atılan Bot', value: `${member.user.tag} (${member.id})`, inline: true },
                                        { name: 'İşlem', value: 'Bot Atıldı & Yetkiler Alındı', inline: true }
                                    )
                                    .setTimestamp();
                                logChannel.send({ embeds: [embed] });
                            }
                        }
                        return; // Bot atıldı, daha fazla işlem yapma
                    }
                }
            }
        }

        // ----------------------------------------------------------------
        // 2. SUSPICIOUS ACCOUNT LOG (Şüpheli Hesap)
        // ----------------------------------------------------------------
        // Hesap yaşı kontrolü (Örn: 7 günden yeni hesaplar)
        const accountAge = Date.now() - member.user.createdTimestamp;
        const sevenDays = 7 * 24 * 60 * 60 * 1000;

        if (accountAge < sevenDays) {
            const suspiciousLogId = config.logs?.channels?.suspicious;
            if (suspiciousLogId) {
                const logChannel = guild.channels.cache.find(c => c.name === suspiciousLogId || c.id === suspiciousLogId);
                if (logChannel) {
                    const createdDate = moment(member.user.createdAt).format('DD/MM/YYYY HH:mm:ss');
                    const embed = new EmbedBuilder()
                        .setColor(config.colors.warning)
                        .setTitle('⚠️ Şüpheli Hesap Tespiti')
                        .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
                        .setDescription(`${member} (**${member.user.tag}**) sunucuya katıldı ancak hesabı yeni.`)
                        .addFields(
                            { name: 'Hesap Oluşturulma', value: `${createdDate}`, inline: true },
                            { name: 'Hesap Yaşı', value: `${Math.floor(accountAge / (1000 * 60 * 60 * 24))} gün`, inline: true }
                        )
                        .setTimestamp();
                    logChannel.send({ embeds: [embed] });
                }
            }
        }
    },
};
