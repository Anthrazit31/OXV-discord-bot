const { ContextMenuCommandBuilder, ApplicationCommandType, PermissionFlagsBits } = require('discord.js');
const config = require('../../config');

module.exports = {
    data: new ContextMenuCommandBuilder()
        .setName('Whitelist Ekle')
        .setType(ApplicationCommandType.User)
        .setType(ApplicationCommandType.User),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });

        // Yetki Kontrolü
        let allowedRoles = [];
        if (config.team && config.team.staffRole) {
            allowedRoles = allowedRoles.concat(Array.isArray(config.team.staffRole) ? config.team.staffRole : [config.team.staffRole]);
        }

        const hasPermission = allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId)) ||
            (config.guard.masterRole && (Array.isArray(config.guard.masterRole) ? config.guard.masterRole.some(id => interaction.member.roles.cache.has(id)) : interaction.member.roles.cache.has(config.guard.masterRole)));

        if (!hasPermission && !interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return interaction.editReply({ content: '❌ Bu komutu kullanmak için yetkiniz yok.', ephemeral: true });
        }

        const targetUser = interaction.targetUser;
        const targetMember = await interaction.guild.members.fetch(targetUser.id);

        if (!config.moderation || !config.moderation.whitelistRole) {
            return interaction.editReply({ content: '❌ Whitelist rolü config dosyasında tanımlanmamış.' });
        }

        try {
            const whitelistRole = interaction.guild.roles.cache.get(config.moderation.whitelistRole);

            if (!whitelistRole) {
                return interaction.editReply({ content: '❌ Whitelist rolü bulunamadı. Config dosyasındaki ID\'yi kontrol edin.' });
            }

            // Belirtilen rolleri kaldır ve whitelist rolünü ver
            const rolesToRemove = config.moderation.whitelistRemoveRoles;

            // Array veya tek rol kontrolü
            if (rolesToRemove) {
                const roleArray = Array.isArray(rolesToRemove) ? rolesToRemove : [rolesToRemove];

                for (const roleId of roleArray) {
                    if (roleId && targetMember.roles.cache.has(roleId)) {
                        await targetMember.roles.remove(roleId);
                    }
                }
            }

            await targetMember.roles.add(whitelistRole.id);

            // İsim Değiştirme (Opsiyonel / Hata alabilir)
            let nameChangeStatus = '';
            try {
                await targetMember.setNickname('IC ISIM');
            } catch (err) {
                console.error('İsim değiştirme hatası:', err);
                nameChangeStatus = '\n⚠️ Botun yetkisi yetmediği için isim değişemedi.';
            }

            await interaction.editReply({
                content: `✅ ${targetUser} başarıyla whitelist'e eklendi.${nameChangeStatus}`
            });

            // LOG
            const { createLogEmbed } = require('../../utils/transcriptGenerator');
            const { WebhookClient } = require('discord.js');
            const logConfig = config.logs.channels.whitelist;

            if (logConfig && logConfig.webhook) {
                const webhookClient = new WebhookClient({ url: logConfig.webhook });
                const logEmbed = createLogEmbed(
                    'Whitelist Eklendi',
                    `${interaction.user} (\`${interaction.user.id}\`)`,
                    `${targetUser} (\`${targetUser.id}\`)`,
                    null, // Channel irrelevant
                    `Rol Verildi: ${whitelistRole.name}`
                ).setColor(config.colors.success);

                await webhookClient.send({
                    username: interaction.client.user.username,
                    avatarURL: interaction.client.user.displayAvatarURL(),
                    embeds: [logEmbed]
                });
            }

        } catch (error) {
            console.error('Whitelist Ekle hatası:', error);
            await interaction.editReply({
                content: '❌ Bir hata oluştu. Botun rol hiyerarşisini ve yetkilerini kontrol edin.'
            });
        }
    }
};
