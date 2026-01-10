const { Events, AuditLogEvent, EmbedBuilder } = require('discord.js');
const config = require('../../config');
const Logger = require('../../utils/logger');

// Cache to prevent duplicate logs/operations in short timeframe
const recentActions = new Set();

module.exports = {
    name: Events.GuildMemberUpdate,
    async execute(oldMember, newMember) {
        // Güvenlik: Eğer bot yapmışsa yoksay (Kendi looptan kaçınmak için)

        const protectedRoles = config.guard.protectedRoles || [];

        // A. EKLENEN ROLLER
        const addedRoles = newMember.roles.cache.filter(role => !oldMember.roles.cache.has(role.id));
        const detectedAddedRoles = addedRoles.filter(role => protectedRoles.includes(role.id));

        // B. ÇIKARILAN ROLLER
        const removedRoles = oldMember.roles.cache.filter(role => !newMember.roles.cache.has(role.id));
        const detectedRemovedRoles = removedRoles.filter(role => protectedRoles.includes(role.id));

        if (detectedAddedRoles.size === 0 && detectedRemovedRoles.size === 0) return;

        const guild = newMember.guild;

        // Audit Log'u kontrol et: Kim verdi?
        setTimeout(async () => {
            const fetchLogs = await guild.fetchAuditLogs({
                limit: 1,
                type: AuditLogEvent.MemberRoleUpdate,
            });

            const log = fetchLogs.entries.first();
            if (!log) return;
            // Target check
            if (log.target.id !== newMember.id) return;

            const executor = log.executor;
            if (!executor) return;

            // Executor whitelistte mi?
            const isWhitelisted =
                config.guard.botOwnerIds.includes(executor.id) ||
                config.guard.whitelist.full.includes(executor.id);

            if (!isWhitelisted) {
                // 1. REVERT ADDITIONS (Remove them)
                if (detectedAddedRoles.size > 0) {
                    detectedAddedRoles.forEach(async (role) => {
                        try {
                            await newMember.roles.remove(role, 'Korumalı Rol - Yetkisiz Ekleme Geri Alındı');
                        } catch (err) { console.error(`Rol geri alma hatası: ${err}`); }
                    });
                }

                // 2. REVERT REMOVALS (Add them back)
                if (detectedRemovedRoles.size > 0) {
                    detectedRemovedRoles.forEach(async (role) => {
                        try {
                            await newMember.roles.add(role, 'Korumalı Rol - Yetkisiz Silme Geri Alındı');
                        } catch (err) { console.error(`Rol geri verme hatası: ${err}`); }
                    });
                }

                // 3. PUNISHMENT (Unregistered Role)
                if (executor.id !== guild.client.user.id) {
                    const executorMember = await guild.members.fetch(executor.id).catch(() => null);
                    if (executorMember) {
                        const unregisteredRole = config.roles.unregisteredRole;
                        if (unregisteredRole) {
                            try {
                                // Cezalandırma: Kayıtsız rolü ver (Diğer rolleri tutuyor şimdilik, istenirse set ile silinebilir)
                                await executorMember.roles.add(unregisteredRole, 'Guard: Korumalı Rol İhlali Cezası');
                                // İstenirse diğer yetki rollerini alabiliriz ama şimdilik sadece kayıtsız veriyoruz.
                            } catch (err) {
                                console.error(`Cezalandırma hatası: ${err}`);
                            }
                        }
                    }
                }

                // 4. Log Logic
                const key = `${executor.id}-${newMember.id}-${Date.now()}`;
                if (recentActions.has(key)) return;
                recentActions.add(key);
                setTimeout(() => recentActions.delete(key), 5000);

                const embed = new EmbedBuilder()
                    .setTitle(`${config.emojis.shield} Guard: Korumalı Rol İhlali`)
                    .setColor(config.colors.error)
                    .setDescription(`**${executor.tag}** kullanıcısı, **${newMember.user.tag}** üzerinde yetkisiz rol işlemi yaptı.`)
                    .addFields(
                        { name: 'Yetkili (Cezalandırıldı)', value: `${executor} (\`${executor.id}\`)`, inline: true },
                        { name: 'Hedef', value: `${newMember} (\`${newMember.id}\`)`, inline: true },
                        { name: 'Eklendi', value: detectedAddedRoles.size > 0 ? detectedAddedRoles.map(r => r.toString()).join(', ') : 'Yok', inline: false },
                        { name: 'Silindi', value: detectedRemovedRoles.size > 0 ? detectedRemovedRoles.map(r => r.toString()).join(', ') : 'Yok', inline: false },
                        { name: 'İşlem', value: 'Değişiklikler geri alındı ve yetkiliye Kayıtsız rolü verildi.', inline: false }
                    )
                    .setTimestamp();

                const guardLogWebhook = config.logs.channels.guardLog.webhook;
                if (guardLogWebhook) {
                    const { WebhookClient } = require('discord.js');
                    const webhookClient = new WebhookClient({ url: guardLogWebhook });
                    webhookClient.send({ embeds: [embed] }).catch(console.error);
                }
            }
        }, 1000);
    }
};
