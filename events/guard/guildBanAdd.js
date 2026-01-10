const { AuditLogEvent, EmbedBuilder } = require('discord.js');
const config = require('../../config');
const { isGuardEnabled } = require('../../utils/protectionManager');

module.exports = {
    name: 'guildBanAdd',
    async execute(ban) {
        if (!(await isGuardEnabled(ban.client, ban.guild.id, 'ban'))) return;
        if (!config.guard || !config.guard.antiBan || !config.guard.antiBan.enabled) return;

        const guild = ban.guild;
        if (!guild) return;

        const fetchedLogs = await guild.fetchAuditLogs({
            limit: 1,
            type: AuditLogEvent.MemberBanAdd,
        }).catch(() => null);

        if (!fetchedLogs) return;

        const banLog = fetchedLogs.entries.first();
        if (!banLog) return; // Logu bulamadık

        const { executor, target } = banLog;

        if (target.id !== ban.user.id) return; // Son log bu ban değil

        // Whitelist kontrolü
        if (config.guard.botOwnerIds.includes(executor.id) ||
            config.guard.antiBan.whitelist.includes(executor.id) ||
            executor.id === guild.client.user.id) {
            return;
        }

        // --- İHLAL ---

        // 1. Unban at
        try {
            await guild.members.unban(target.id, 'Guard: İzinsiz ban');
            console.log(`[GUARD] ${executor.tag} tarafından atılan ban (${target.tag}) kaldırıldı.`);
        } catch (err) {
            console.error('[GUARD] Unban hatası:', err);
        }

        // 2. Cezalandır
        const member = await guild.members.fetch(executor.id).catch(() => null);
        if (member) {
            try {
                const rolesToRemove = member.roles.cache.filter(role => role.id !== guild.id && role.managed === false);
                await member.roles.remove(rolesToRemove);

                if (config.roles && config.roles.unregisteredRole) {
                    await member.roles.add(config.roles.unregisteredRole);
                }
                console.log(`[GUARD] ${executor.tag} cezalandırıldı (Roller alındı).`);
            } catch (err) {
                console.error('[GUARD] Üye cezalandırma hatası:', err);
            }
        }

        // 3. Logla
        const logChannelId = config.logs?.channels?.guardLog;
        if (logChannelId) {
            const logChannel = guild.channels.cache.find(c => c.name === logChannelId || c.id === logChannelId);
            if (logChannel) {
                const embed = new EmbedBuilder()
                    .setColor(config.colors.error)
                    .setTitle(`${config.emojis.shield} Anti-Ban Guard Tetiklendi`)
                    .setDescription(`${executor} (**${executor.tag}**) bir kullanıcıyı yasaklamaya çalıştığı için cezalandırıldı.`)
                    .addFields(
                        { name: 'Banlanan (Kurtarılan)', value: `${target.tag} (${target.id})`, inline: true },
                        { name: 'İşlem', value: 'Ban Kaldırıldı & Yetkiler Alındı', inline: true }
                    )
                    .setTimestamp();

                logChannel.send({ embeds: [embed] });
            }
        }
    },
};
