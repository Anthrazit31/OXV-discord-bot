const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('rolal')
        .setDescription('Belirtilen kullanıcıdan rol alır. (Hiyerarşi kuralları geçerlidir!)')
        .addUserOption(option =>
            option.setName('kullanici')
                .setDescription('Rolü alınacak kullanıcı')
                .setRequired(true))
        .addRoleOption(option =>
            option.setName('rol')
                .setDescription('Alınacak rol')
                .setRequired(true)),
    async execute(interaction) {
        const targetUser = interaction.options.getMember('kullanici');
        const targetRole = interaction.options.getRole('rol');
        const executor = interaction.member;

        // 1. YETKİ KONTROLÜ
        const roleStaffRoles = config.moderation.roleStaffRole || [];
        const isBotOwner = config.guard.botOwnerIds.includes(executor.id);
        const masterRoles = config.guard.masterRole;
        const hasMasterRole = masterRoles && (Array.isArray(masterRoles) ? masterRoles.some(id => executor.roles.cache.has(id)) : executor.roles.cache.has(masterRoles));

        // Rol dizisi kontrolü
        const allowedRoles = Array.isArray(roleStaffRoles) ? roleStaffRoles : [roleStaffRoles];
        const hasManagerRole = allowedRoles.some(r => executor.roles.cache.has(r));

        if (!isBotOwner && !hasManagerRole && !hasMasterRole) {
            return interaction.reply({
                content: '❌ Bu komutu kullanmak için (Rol Staff) yetkisine sahip değilsiniz.',
                ephemeral: true
            });
        }

        // 2. HİYERARŞİ KONTROLÜ (KULLANICI vs ROL)
        // Bot Owner değilse ve Master Role yoksa, almaya çalıştığı rol kendininkinden düşük olmalı.
        if (!isBotOwner && !hasMasterRole) {
            if (targetRole.position >= executor.roles.highest.position) {
                return interaction.reply({
                    content: '❌ Kendi rolünüzden daha yüksek veya eşit bir rolü başkasından alamazsınız!',
                    ephemeral: true
                });
            }
        }

        // 3. HİYERARŞİ KONTROLÜ (BOT vs ROL)
        const botMember = interaction.guild.members.me;
        if (targetRole.position >= botMember.roles.highest.position) {
            return interaction.reply({
                content: '❌ Bu rol benim yetkimin üzerinde, bu yüzden alamam.',
                ephemeral: true
            });
        }

        // 4. Managed Role Kontrolü
        if (targetRole.managed) {
            return interaction.reply({
                content: '❌ Bu rol bir entegrasyon veya sistem rolü, elle alınamaz.',
                ephemeral: true
            });
        }

        // 5. KORUNAN ROL KONTROLÜ
        const protectedRoles = config.guard.protectedRoles || [];
        const isWhitelisted = config.guard.whitelist.full.includes(executor.id) || config.guard.botOwnerIds.includes(executor.id) || hasMasterRole;

        if (protectedRoles.includes(targetRole.id) && !isWhitelisted) {
            return interaction.reply({
                content: '❌ **Bu rol özel korumalıdır!** Sadece Whitelist üyeleri bu rolü alabilir.',
                ephemeral: true
            });
        }

        // İŞLEM
        try {
            // Kullanıcıda bu rol var mı?
            if (!targetUser.roles.cache.has(targetRole.id)) {
                return interaction.reply({
                    content: '❌ Kullanıcıda zaten bu rol yok.',
                    ephemeral: true
                });
            }

            await targetUser.roles.remove(targetRole);

            const embed = new EmbedBuilder()
                .setColor(config.colors.warning) // Rol alma işlemi olduğu için sarı/turuncu tonları
                .setAuthor({ name: interaction.guild.name, iconURL: interaction.guild.iconURL() })
                .setDescription(`${targetUser} kullanıcısından ${targetRole} rolü alındı.`)
                .setFooter({ text: `Yetkili: ${executor.displayName}` })
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });

            // LOG
            const logConfig = config.logs.channels.role;
            if (logConfig && logConfig.webhook) {
                const { createLogEmbed } = require('../../utils/transcriptGenerator');
                const { WebhookClient } = require('discord.js');
                const webhookClient = new WebhookClient({ url: logConfig.webhook });

                const logEmbed = createLogEmbed(
                    'Rol Alındı',
                    `${executor} (\`${executor.id}\`)`,
                    `${targetUser} (\`${targetUser.id}\`)`,
                    null,
                    `Alınan Rol: ${targetRole.name} (\`${targetRole.id}\`)`
                ).setColor(config.colors.warning);

                await webhookClient.send({
                    username: interaction.client.user.username,
                    avatarURL: interaction.client.user.displayAvatarURL(),
                    embeds: [logEmbed]
                });
            }

        } catch (error) {
            console.error(error);
            await interaction.reply({
                content: '❌ Rol alınırken bir hata oluştu.',
                ephemeral: true
            });
        }
    },
};
