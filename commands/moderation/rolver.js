const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('rolver')
        .setDescription('Belirtilen kullanıcıya rol verir. (Hiyerarşi kuralları geçerlidir!)')
        .addUserOption(option =>
            option.setName('kullanici')
                .setDescription('Rol verilecek kullanıcı')
                .setRequired(true))
        .addRoleOption(option =>
            option.setName('rol')
                .setDescription('Verilecek rol')
                .setRequired(true)),
    async execute(interaction) {
        const targetUser = interaction.options.getMember('kullanici');
        const targetRole = interaction.options.getRole('rol');
        const executor = interaction.member;

        // 1. YETKİ KONTROLÜ
        // Config'deki roleStaffRole'e sahip mi VEYA Bot Owner mı?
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
        // Eğer Bot Owner değilse ve Master Role yoksa, vermeye çalıştığı rol kendininkinden düşük olmalı.
        if (!isBotOwner && !hasMasterRole) {
            if (targetRole.position >= executor.roles.highest.position) {
                return interaction.reply({
                    content: '❌ Kendi rolünüzden daha yüksek veya eşit bir rolü başkasına veremezsiniz!',
                    ephemeral: true
                });
            }
        }

        // 3. HİYERARŞİ KONTROLÜ (BOT vs ROL)
        // Botun vermeye çalıştığı rol, botun kendi en yüksek rolünden düşük olmalı.
        const botMember = interaction.guild.members.me;
        if (targetRole.position >= botMember.roles.highest.position) {
            return interaction.reply({
                content: '❌ Bu rol benim yetkimin üzerinde, bu yüzden veremem. (Rolümü yükseltin)',
                ephemeral: true
            });
        }

        // 4. Managed Role Kontrolü
        if (targetRole.managed) {
            return interaction.reply({
                content: '❌ Bu rol bir entegrasyon veya sistem rolü (örn. Booster), elle verilemez.',
                ephemeral: true
            });
        }

        // 5. KORUNAN ROL KONTROLÜ
        const protectedRoles = config.guard.protectedRoles || [];
        const isWhitelisted = config.guard.whitelist.full.includes(executor.id) || config.guard.botOwnerIds.includes(executor.id) || hasMasterRole;

        if (protectedRoles.includes(targetRole.id) && !isWhitelisted) {
            return interaction.reply({
                content: '❌ **Bu rol özel korumalıdır!** Sadece Whitelist üyeleri bu rolü verebilir.',
                ephemeral: true
            });
        }

        // İŞLEM
        try {
            await targetUser.roles.add(targetRole);

            const embed = new EmbedBuilder()
                .setColor(config.colors.success)
                .setAuthor({ name: interaction.guild.name, iconURL: interaction.guild.iconURL() })
                .setDescription(`${targetUser} kullanıcısına ${targetRole} rolü verildi.`)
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
                    'Rol Verildi',
                    `${executor} (\`${executor.id}\`)`,
                    `${targetUser} (\`${targetUser.id}\`)`,
                    null,
                    `Verilen Rol: ${targetRole.name} (\`${targetRole.id}\`)`
                ).setColor(config.colors.success);

                await webhookClient.send({
                    username: interaction.client.user.username,
                    avatarURL: interaction.client.user.displayAvatarURL(),
                    embeds: [logEmbed]
                });
            }

        } catch (error) {
            console.error(error);
            await interaction.reply({
                content: '❌ Rol verilirken bir hata oluştu.',
                ephemeral: true
            });
        }
    },
};
