const { AuditLogEvent, EmbedBuilder } = require('discord.js');
const config = require('../../config');
const mongoose = require('mongoose');
const { isGuardEnabled } = require('../../utils/protectionManager');

// Basit bir model veya map ile kanal verilerini tutabiliriz, ancak backup sistemi zaten var.
// Anlık koruma için Audit Log yeterli.

module.exports = {
    name: 'channelDelete',
    async execute(channel) {
        // Config kontrolü
        if (!(await isGuardEnabled(channel.client, channel.guild.id, 'channel'))) return;
        if (!config.guard || !config.guard.antiChannel || !config.guard.antiChannel.enabled) return;

        const guild = channel.guild;
        if (!guild) return;

        // Audit Log kontrolü
        const fetchedLogs = await guild.fetchAuditLogs({
            limit: 1,
            type: AuditLogEvent.ChannelDelete,
        }).catch(() => null);

        if (!fetchedLogs) return;

        const deletionLog = fetchedLogs.entries.first();
        if (!deletionLog) return;

        const { executor, target } = deletionLog;

        // Executor whitelist kontrolü
        if (config.guard.botOwnerIds.includes(executor.id) ||
            config.guard.antiChannel.whitelist.includes(executor.id) ||
            executor.id === guild.client.user.id) {
            return; // İzinli işlem
        }

        // --- İHLAL TESPİT EDİLDİ ---

        // 1. Kanalı tekrar oluştur
        try {
            await guild.channels.create({
                name: channel.name,
                type: channel.type,
                topic: channel.topic,
                parent: channel.parentId,
                permissionOverwrites: channel.permissionOverwrites.cache,
                rateLimitPerUser: channel.rateLimitPerUser,
                position: channel.position
            });
            console.log(`[GUARD] ${executor.tag} tarafından silinen kanal (${channel.name}) geri oluşturuldu.`);
        } catch (err) {
            console.error('[GUARD] Kanal geri oluşturma hatası:', err);
        }

        // 2. Cezalandır (Rolleri al -> Unregistered ver)
        const member = await guild.members.fetch(executor.id).catch(() => null);
        if (member) {
            try {
                // Rolleri al
                const rolesToRemove = member.roles.cache.filter(role => role.id !== guild.id && role.managed === false);
                await member.roles.remove(rolesToRemove);

                // Unregistered ver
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
                    .setTitle(`${config.emojis.shield} Anti-Channel Guard Tetiklendi`)
                    .setDescription(`${executor} (**${executor.tag}**) bir kanal sildiği için cezalandırıldı.`)
                    .addFields(
                        { name: 'Silinen Kanal', value: `${channel.name}`, inline: true },
                        { name: 'İşlem', value: 'Kanal Geri Açıldı & Yetkiler Alındı', inline: true }
                    )
                    .setTimestamp();

                logChannel.send({ embeds: [embed] });
            }
        }
    },
};
