const { AuditLogEvent, EmbedBuilder } = require('discord.js');
const config = require('../../config');
const { isGuardEnabled } = require('../../utils/protectionManager');

module.exports = {
    name: 'roleDelete',
    async execute(role) {
        if (!(await isGuardEnabled(role.client, role.guild.id, 'role'))) return;
        if (!config.guard || !config.guard.antiRole || !config.guard.antiRole.enabled) return;

        const guild = role.guild;
        if (!guild) return;

        const fetchedLogs = await guild.fetchAuditLogs({
            limit: 1,
            type: AuditLogEvent.RoleDelete,
        }).catch(() => null);

        if (!fetchedLogs) return;

        const deletionLog = fetchedLogs.entries.first();
        if (!deletionLog) return;

        const { executor } = deletionLog;

        // Whitelist kontrolü
        if (config.guard.botOwnerIds.includes(executor.id) ||
            config.guard.antiRole.whitelist.includes(executor.id) ||
            executor.id === guild.client.user.id) {
            return;
        }

        // --- İHLAL ---

        // 1. Rolü geri oluştur
        try {
            const newRole = await guild.roles.create({
                name: role.name,
                color: role.color,
                hoist: role.hoist,
                permissions: role.permissions,
                position: role.position,
                mentionable: role.mentionable,
                reason: 'Guard: Silinen rol geri açıldı'
            });
            console.log(`[GUARD] ${executor.tag} tarafından silinen rol (${role.name}) geri oluşturuldu.`);
        } catch (err) {
            console.error('[GUARD] Rol geri oluşturma hatası:', err);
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
                console.log(`[GUARD] ${executor.tag} cezalandırıldı.`);
            } catch (err) {
                console.error('[GUARD] Rol cezalandırma hatası:', err);
            }
        }

        // 3. Logla
        const logChannelId = config.logs?.channels?.guardLog;
        if (logChannelId) {
            const logChannel = guild.channels.cache.find(c => c.name === logChannelId || c.id === logChannelId);
            if (logChannel) {
                const embed = new EmbedBuilder()
                    .setColor(config.colors.error)
                    .setTitle(`${config.emojis.shield} Anti-Role Guard (Silme)`)
                    .setDescription(`${executor} (**${executor.tag}**) bir rolü sildiği için cezalandırıldı.`)
                    .addFields(
                        { name: 'Silinen Rol', value: `${role.name}`, inline: true },
                        { name: 'İşlem', value: 'Rol Geri Açıldı & Yetkiler Alındı', inline: true }
                    )
                    .setTimestamp();

                logChannel.send({ embeds: [embed] });
            }
        }
    },
};
