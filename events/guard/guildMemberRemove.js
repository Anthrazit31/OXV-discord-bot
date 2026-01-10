const { AuditLogEvent, EmbedBuilder } = require('discord.js');
const config = require('../../config');
const { isGuardEnabled } = require('../../utils/protectionManager');

module.exports = {
    name: 'guildMemberRemove',
    async execute(member) {
        if (!(await isGuardEnabled(member.client, member.guild.id, 'kick'))) return;
        if (!config.guard || !config.guard.antiKick && config.guard.limit.kick) return; // Anti-kick spesifik ayarı yoksa bile limit veya genel koruma mantığı

        const guild = member.guild;
        if (!guild) return;

        // Audit Log kontrolü (Kick mi ayrılma mı?)
        const fetchedLogs = await guild.fetchAuditLogs({
            limit: 1,
            type: AuditLogEvent.MemberKick,
        }).catch(() => null);

        if (!fetchedLogs) return;

        const kickLog = fetchedLogs.entries.first();
        if (!kickLog) return;

        const { executor, target } = kickLog;

        if (target.id !== member.id) return; // Son kick logu bu kişiye ait değil

        // Sadece son 5 saniyedeki işlemleri dikkate al (Eski logları okumasın)
        if (Date.now() - kickLog.createdTimestamp > 5000) return;

        // Whitelist kontrolü
        // Kick için ayrı bir whitelist tanımlamadık, botOwner veya genel whitelistleri kullanabiliriz
        if (config.guard.botOwnerIds.includes(executor.id) ||
            (config.guard.whitelist && config.guard.whitelist.basic.includes(executor.id)) ||
            executor.id === guild.client.user.id) {
            return;
        }

        // --- İHLAL ---

        // 1. Cezalandır
        const executorMember = await guild.members.fetch(executor.id).catch(() => null);
        if (executorMember) {
            try {
                const rolesToRemove = executorMember.roles.cache.filter(role => role.id !== guild.id && role.managed === false);
                await executorMember.roles.remove(rolesToRemove);

                if (config.roles && config.roles.unregisteredRole) {
                    await executorMember.roles.add(config.roles.unregisteredRole);
                }
                console.log(`[GUARD] ${executor.tag} tarafından izinsiz kick atıldı. Cezalandırıldı.`);
            } catch (err) {
                console.error('[GUARD] Kick cezalandırma hatası:', err);
            }
        }

        // 2. Logla
        const logChannelId = config.logs?.channels?.guardLog;
        if (logChannelId) {
            const logChannel = guild.channels.cache.find(c => c.name === logChannelId || c.id === logChannelId);
            if (logChannel) {
                const embed = new EmbedBuilder()
                    .setColor(config.colors.error)
                    .setTitle(`${config.emojis.shield} Anti-Kick Guard Tetiklendi`)
                    .setDescription(`${executor} (**${executor.tag}**) bir kullanıcıyı atmaya çalıştığı için cezalandırıldı.`)
                    .addFields(
                        { name: 'Atılan Kişi', value: `${target.tag} (${target.id})`, inline: true },
                        { name: 'İşlem', value: 'Yetkiler Alındı', inline: true }
                    )
                    .setTimestamp();

                logChannel.send({ embeds: [embed] });
            }
        }
    },
};
