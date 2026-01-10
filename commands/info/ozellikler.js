const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config');
const Backup = require('../../models/backup');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('özellikler')
        .setDescription('Botun aktif koruma, log, moderasyon ve ekip sistemi durumunu gösterir.'),

    async execute(interaction) {
        await interaction.deferReply();

        const guard = config.guard || {};
        const logs = config.logs?.channels || {};
        const prots = config.protections || {};
        const mod = config.moderation || {};
        const team = config.team || {};

        const statusIcon = (enabled) => enabled ? '✅' : '❌';
        const roleIcon = (roleId) => roleId ? '✅' : '❌';

        // --- BACKUP DURUMU ---
        let backupStatus = '❌ Veri Yok';
        try {
            const lastAutoBackup = await Backup.findOne({ guildId: interaction.guild.id, type: 'auto' }).sort({ timestamp: -1 });
            if (lastAutoBackup) {
                const now = Date.now();
                const lastTime = new Date(lastAutoBackup.timestamp).getTime();
                const nextBackup = lastTime + (12 * 60 * 60 * 1000); // 12 saat

                if (nextBackup > now) {
                    backupStatus = `✅ Aktif\n⏳ Sonraki: <t:${Math.floor(nextBackup / 1000)}:R>`;
                } else {
                    backupStatus = `⚠️ Gecikmiş\n(Son: <t:${Math.floor(lastTime / 1000)}:R>)`;
                }
            } else {
                backupStatus = '❌ Henüz yedek alınmamış (İlk 12 saat sürebilir)';
            }
        } catch (e) {
            console.error(e);
            backupStatus = '⚠️ Hata';
        }

        // --- GUARD & KORUMA ---
        const guardList = [
            `**Anti-Ban:** ${statusIcon(guard.antiBan?.enabled)}`,
            `**Anti-Kick:** ${statusIcon(true)}`,
            `**Anti-Channel:** ${statusIcon(guard.antiChannel?.enabled)}`,
            `**Anti-Role:** ${statusIcon(guard.antiRole?.enabled)}`,
            `**Anti-Bot:** ${statusIcon(guard.antiBot?.enabled)}`,
            `**Anti-Server:** ${statusIcon(guard.antiServer?.enabled)}`,
            `**Spam Koruması:** ${statusIcon(prots.spam?.enabled)}`,
            `**Küfür Filtresi:** ${statusIcon(prots.profanity?.enabled)}`,
            `**Link Engel:** ${statusIcon(prots.links?.enabled)}`,
            `**Davet Engel:** ${statusIcon(prots.invites?.enabled)}`,
            `**Caps Koruması:** ${statusIcon(prots.caps?.enabled)}`
        ].join('\n');

        // --- MODERASYON & EKİP ---
        const modSystem = [
            `**Yetkili Rolü:** ${roleIcon(mod.punishmentStaffRole)}`,
            // `**Jail Rolü:** ${roleIcon(mod.jailRole)}`, // Config'de jailRole tanımlı değil
            `**Whitelist Rolü:** ${roleIcon(mod.whitelistRole)}`,
            `**Log Kanalı:** ${logs.penalty ? '✅' : (mod.punishmentChannel ? '✅ (Eski)' : '❌')}`
        ].join('\n');

        const teamSystem = [
            `**Kategori:** ${team.categoryId ? '✅' : '❌'}`,
            `**Yetkili Rolü:** ${roleIcon(team.staffRole)}`,
            `**Perm Rolleri:** ${team.permRoles && team.permRoles.length > 0 ? `✅ (${team.permRoles.length})` : '❌'}`
        ].join('\n');

        // --- LOGLAR ---
        // Sadece önemli olanları gösterelim, hepsi sığmayabilir
        const importantLogs = ['joinLeave', 'voice', 'message', 'role', 'command', 'ban', 'kick', 'guardLog', 'ticket'];
        const logStatus = importantLogs.map(key => {
            const val = logs[key];
            const name = typeof val === 'object' ? val.name : val;
            return `**${key}:** ${name ? '✅' : '❌'}`;
        }).join('\n');

        const embed = new EmbedBuilder()
            .setColor(config.colors.info)
            .setTitle(`${config.emojis.shield} Bot Sistem Durumu`)
            .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
            .setDescription('Aşağıda botun aktif olan sistemleri ve modülleri listelenmiştir.')
            .addFields(
                { name: '📥 Backup Sistemi', value: backupStatus, inline: false },
                { name: `${config.emojis.shield} Güvenlik ve Koruma`, value: guardList, inline: true },
                { name: '⚔️ Moderasyon', value: modSystem, inline: true },
                { name: '👥 Ekip Sistemi', value: teamSystem, inline: true },
                { name: '📝 Önemli Loglar', value: logStatus, inline: true }
            )
            .setFooter({ text: `${config.branding.name} - Sürüm 2.0 | ${interaction.user.tag} tarafından istendi`, iconURL: interaction.user.displayAvatarURL() })
            .setTimestamp();

        await interaction.editReply({ embeds: [embed] });
    }
};
