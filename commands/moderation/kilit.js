const { SlashCommandBuilder, PermissionsBitField, EmbedBuilder } = require('discord.js');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kilit')
        .setDescription('Bulunduğunuz kanalı yazışmaya kapatır veya açar.')
        .addRoleOption(option =>
            option.setName('rol')
                .setDescription('Hangi rol için kilitleneceğini seçin (Boş bırakılırsa varsayılan ayar kullanılır)')
                .setRequired(false)
        ),
    // Folder bilgisi commandHandler tarafından eklenecek
    folder: 'moderation',
    execute: async (interaction, client) => {
        const channel = interaction.channel;
        const guild = interaction.guild;

        // 1. YETKİ KONTROLÜ
        const lockStaffRoles = config.moderation?.lockStaffRole || [];
        const allowedRoles = Array.isArray(lockStaffRoles) ? lockStaffRoles : [lockStaffRoles];

        const isAuthorized =
            interaction.member.permissions.has(PermissionsBitField.Flags.Administrator) ||
            config.guard.botOwnerIds.includes(interaction.user.id) ||
            (config.guard.whitelist && config.guard.whitelist.full.includes(interaction.user.id)) ||
            allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId)) ||
            (config.guard.masterRole && (Array.isArray(config.guard.masterRole) ? config.guard.masterRole.some(id => interaction.member.roles.cache.has(id)) : interaction.member.roles.cache.has(config.guard.masterRole)));

        if (!isAuthorized) {
            return interaction.reply({
                content: '❌ Bu komutu kullanmak için gerekli yetkiye sahip değilsiniz.',
                ephemeral: true
            });
        }

        // 2. KİLİT DURUMU TESPİTİ
        // Öncelik: 1. Komutla Seçilen Rol -> 2. Config'deki Rol
        const selectedRole = interaction.options.getRole('rol');
        const configRoleId = config.moderation?.lockTargetRole;

        let targetRole = null;

        if (selectedRole) {
            targetRole = selectedRole;
        } else if (configRoleId) {
            const role = guild.roles.cache.get(configRoleId);
            if (role) targetRole = role;
        }

        if (!targetRole) {
            return interaction.reply({
                content: '❌ **HATA:** Kilitlenecek bir rol bulunamadı!\nLütfen ya `/kilit rol:@Rol` şeklinde bir rol seçin ya da Config dosyasından `lockTargetRole` ayarını yapın.\n(Güvenlik gereği @everyone otomatik kilitlenmez)',
                ephemeral: true
            });
        }

        // KULLANICI İSTEĞİ: Eğer hedef rol odada yoksa (göremiyorsa) komut çalışmasın
        const permissions = channel.permissionsFor(targetRole);
        if (!permissions.has(PermissionsBitField.Flags.ViewChannel)) {
            return interaction.reply({
                content: `❌ **${targetRole.name}** rolü bu kanalı zaten göremiyor, kilitlemeye gerek yok.`,
                ephemeral: true
            });
        }

        const currentOverwrites = channel.permissionOverwrites.cache.get(targetRole.id);

        // SendMessages izni Explicit Deny mı?
        const isLocked = currentOverwrites && currentOverwrites.deny.has(PermissionsBitField.Flags.SendMessages);

        let embed;

        try {
            if (isLocked) {
                // --- KİLİT AÇMA (UNLOCK) ---
                // 1. Hedef Rolü Aç
                await channel.permissionOverwrites.edit(targetRole, { SendMessages: null });

                // 2. Yetkili rollerin override'ını da temizle
                for (const roleId of allowedRoles) {
                    const roleInGuild = guild.roles.cache.get(roleId);
                    if (roleInGuild) {
                        await channel.permissionOverwrites.edit(roleInGuild, { SendMessages: null });
                    }
                }

                embed = new EmbedBuilder()
                    .setTitle('🔓 Kanal Kilidi Açıldı')
                    .setDescription(`Bu kanal **${interaction.user}** tarafından tekrar **${targetRole.name}** rolüne açılmıştır.`)
                    .setColor(config.colors.success)
                    .setTimestamp();

            } else {
                // --- KİLİTLEME (LOCK) ---
                // 1. Hedef Rolü Kapat
                await channel.permissionOverwrites.edit(targetRole, {
                    SendMessages: false
                });

                // 2. Yetkili rollere izin ver (Bypass)
                for (const roleId of allowedRoles) {
                    const roleInGuild = guild.roles.cache.get(roleId);
                    if (roleInGuild) {
                        await channel.permissionOverwrites.edit(roleInGuild, {
                            SendMessages: true
                        });
                    }
                }

                embed = new EmbedBuilder()
                    .setTitle('🔒 Kanal Kilitlendi')
                    .setDescription(`Bu kanal **${interaction.user}** tarafından geçici süreliğine **${targetRole.name}** rolüne kapatılmıştır.`)
                    .setColor(config.colors.error)
                    .setTimestamp();
            }

            await interaction.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Kilit hatası:', error);
            await interaction.reply({ content: 'Kanal izinleri düzenlenirken bir hata oluştu.', ephemeral: true });
        }
    }
};
