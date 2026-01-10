const { EmbedBuilder, AuditLogEvent } = require('discord.js');
const Logger = require('../../utils/logger');
const config = require('../../config');

module.exports = {
    name: 'roleUpdate',
    async execute(oldRole, newRole) {
        if (!newRole.guild) return;
        const guild = newRole.guild;

        // Değişiklik oldu mu?
        if (oldRole.name === newRole.name &&
            oldRole.color === newRole.color &&
            oldRole.permissions.bitfield === newRole.permissions.bitfield &&
            oldRole.hoist === newRole.hoist &&
            oldRole.mentionable === newRole.mentionable) return;

        // Audit Log'dan kim yaptı bulmaya çalış
        let executor = null;
        try {
            const fetchedLogs = await guild.fetchAuditLogs({
                limit: 1,
                type: AuditLogEvent.RoleUpdate,
            });
            const updateLog = fetchedLogs.entries.first();
            if (updateLog && updateLog.target.id === newRole.id &&
                Date.now() - updateLog.createdTimestamp < 5000) {
                executor = updateLog.executor;
            }
        } catch (e) { }

        const changes = [];
        if (oldRole.name !== newRole.name) changes.push(`**İsim:** \`${oldRole.name}\` -> \`${newRole.name}\``);
        if (oldRole.color !== newRole.color) changes.push(`**Renk:** \`${oldRole.hexColor}\` -> \`${newRole.hexColor}\``);
        if (oldRole.hoist !== newRole.hoist) changes.push(`**Ayrı Göster:** \`${oldRole.hoist}\` -> \`${newRole.hoist}\``);
        if (oldRole.mentionable !== newRole.mentionable) changes.push(`**Etiketlenebilir:** \`${oldRole.mentionable}\` -> \`${newRole.mentionable}\``);
        // İzinler çok uzun olabilir, sadece değiştiğini belirtelim veya detaylı analiz yapalım. Şimdilik özet.
        if (oldRole.permissions.bitfield !== newRole.permissions.bitfield) changes.push(`**Yetkiler Değiştirildi**`);

        Logger.log(guild, 'role', {
            color: config.colors.info,
            title: 'Rol Güncellendi',
            description: `${newRole} (${newRole.name}) rolü güncellendi.`,
            fields: [
                { name: 'Düzenleyen', value: executor ? `${executor}` : 'Bilinmiyor', inline: true },
                { name: 'Değişiklikler', value: changes.join('\n') || 'Bilinmeyen Değişiklik', inline: false }
            ],
            footer: { text: `Rol ID: ${newRole.id}` }
        });
    },
};
