const { AuditLogEvent, EmbedBuilder } = require('discord.js');
const config = require('../../config');
const { isGuardEnabled } = require('../../utils/protectionManager');

module.exports = {
    name: 'roleUpdate',
    async execute(oldRole, newRole) {
        if (!(await isGuardEnabled(newRole.client, newRole.guild.id, 'role'))) return;
        if (!config.guard || !config.guard.antiRole || !config.guard.antiRole.enabled) return;

        const guild = newRole.guild;
        if (!guild) return;

        // Anlık logu çek
        const fetchedLogs = await guild.fetchAuditLogs({
            limit: 1,
            type: AuditLogEvent.RoleUpdate,
        }).catch(() => null);

        if (!fetchedLogs) return;

        const updateLog = fetchedLogs.entries.first();
        if (!updateLog) return;

        // Hedef rol bu mu?
        if (updateLog.target.id !== newRole.id) return;

        const { executor, changes } = updateLog;

        // Whitelist kontrolü
        if (config.guard.botOwnerIds.includes(executor.id) ||
            config.guard.antiRole.whitelist.includes(executor.id) ||
            executor.id === guild.client.user.id) {
            return;
        }

        // --- İHLAL ---

        // Kritik değişiklikler: İsim, Renk, Yetkiler
        // (Position değişiklikleri çok spam yaratabilir, onları es geçebiliriz veya dahil edebiliriz. Şimdilik kritiklere odaklanalım)
        const isCritical = changes.some(c => ['name', 'color', 'permissions', 'hoist'].includes(c.key));

        if (!isCritical) return;

        // 1. Rolü eski haline getir
        try {
            await newRole.edit({
                name: oldRole.name,
                color: oldRole.color,
                hoist: oldRole.hoist,
                permissions: oldRole.permissions,
                mentionable: oldRole.mentionable,
                reason: 'Guard: İzinsiz değişiklik geri alındı'
            });
            console.log(`[GUARD] ${executor.tag} tarafından değiştirilen rol (${oldRole.name}) düzeltildi.`);
        } catch (err) {
            console.error('[GUARD] Rol düzeltme hatası:', err);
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
                    .setTitle(`${config.emojis.shield} Anti-Role Guard (Düzenleme)`)
                    .setDescription(`${executor} (**${executor.tag}**) bir rolü düzenlediği için cezalandırıldı.`)
                    .addFields(
                        { name: 'Düzenlenen Rol', value: `${oldRole.name}`, inline: true },
                        { name: 'İşlem', value: 'Değişiklik Geri Alındı & Yetkiler Alındı', inline: true }
                    )
                    .setTimestamp();

                logChannel.send({ embeds: [embed] });
            }
        }
    },
};
