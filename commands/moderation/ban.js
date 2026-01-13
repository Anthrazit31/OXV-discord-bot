const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../../config');
const Punishment = require('../../models/punishment');
const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Bir kullanıcıyı sunucudan yasaklar.')
        .addUserOption(option =>
            option.setName('kullanici')
                .setDescription('Yasaklanacak kullanıcı')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('sebep')
                .setDescription('Yasaklama sebebi')
                .setRequired(true)),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });

        // 1. YETKİ KONTROLÜ
        if (!config.moderation || !config.moderation.banKickStaffRole) {
            return interaction.editReply({ content: '❌ Yasaklama yetkisi config dosyasında tanımlanmamış.' });
        }

        const allowedRoles = Array.isArray(config.moderation.banKickStaffRole)
            ? config.moderation.banKickStaffRole
            : [config.moderation.banKickStaffRole];

        const hasPermission =
            allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId)) ||
            config.guard.botOwnerIds.includes(interaction.user.id) ||
            (config.guard.whitelist && config.guard.whitelist.full.includes(interaction.user.id)) ||
            (config.guard.masterRole && (Array.isArray(config.guard.masterRole) ? config.guard.masterRole.some(id => interaction.member.roles.cache.has(id)) : interaction.member.roles.cache.has(config.guard.masterRole)));

        if (!hasPermission) {
            return interaction.editReply({ content: '❌ Bu komutu kullanmak için yetkiniz yok.' });
        }

        const targetUser = interaction.options.getUser('kullanici');
        const reason = interaction.options.getString('sebep');
        const punishmentType = 'BAN';

        try {
            const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
            const punishmentChannel = interaction.guild.channels.cache.get(config.moderation.punishmentChannel);

            // 2. HİYERARŞİ KONTROLÜ
            if (targetMember) {
                const authorHighestRole = interaction.member.roles.highest.position;
                const targetHighestRole = targetMember.roles.highest.position;

                if (targetHighestRole >= authorHighestRole) {
                    return interaction.editReply({
                        content: '❌ Kendinizden üst veya aynı yetkideki bir kişiyi yasaklayamazsınız.'
                    });
                }

                if (!targetMember.bannable) {
                    return interaction.editReply({
                        content: '❌ Bu kullanıcıyı yasaklayamıyorum (yetkim yetmiyor olabilir).'
                    });
                }
            }

            // 3. YASAKLAMA İŞLEMİ
            await interaction.guild.members.ban(targetUser.id, {
                reason: `${reason} | Yetkili: ${interaction.user.tag}`
            });
            console.log(`[BAN] ${targetUser.tag} sunucudan yasaklandı.`);

            // 4. LOGGER KAYDI
            Logger.log(interaction.guild, 'penalty', {
                color: config.colors.error,
                title: 'Ceza İşlemi Uygulandı',
                description: `${targetUser} kullanıcısına ceza işlemi uygulandı.`,
                fields: [
                    { name: 'Ceza Alan', value: `${targetUser.tag} (${targetUser.id})`, inline: true },
                    { name: 'Yetkili', value: `${interaction.user.tag}`, inline: true },
                    { name: 'Tür', value: punishmentType, inline: true },
                    { name: 'Sebep', value: reason, inline: false }
                ]
            });

            // 5. DATABASE KAYDI
            const totalPunishments = await Punishment.countDocuments({ guildId: interaction.guild.id });
            const punishmentId = (totalPunishments + 1).toString();

            const newPunishment = new Punishment({
                guildId: interaction.guild.id,
                punishmentId: punishmentId,
                targetUserId: targetUser.id,
                targetUserTag: targetUser.tag,
                staffUserId: interaction.user.id,
                staffUserTag: interaction.user.tag,
                punishmentType: punishmentType,
                reason: reason
            });
            await newPunishment.save();

            // 6. CEZA KANALINA MESAJ (EMBED + BUTON)
            if (punishmentChannel) {
                const punishmentEmbed = new EmbedBuilder()
                    .setColor('#2f3136')
                    .setAuthor({
                        name: targetUser.username,
                        iconURL: targetUser.displayAvatarURL({ dynamic: true })
                    })
                    .setDescription(` ${config.emojis.moderator} **${interaction.user}** tarafından bir kişi sunucuda <t:${Math.floor(Date.now() / 1000)}:R> yasaklandı.`)
                    .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
                    .addFields(
                        { name: '🚫 Ceza Türü:', value: punishmentType, inline: false },
                        { name: `${config.emojis.member} Yasaklanan:`, value: `${config.emojis.member} <@${targetUser.id}>\n(${targetUser.id})`, inline: false },
                        { name: `${config.emojis.shield} Yasaklayan:`, value: `${config.emojis.moderator} <@${interaction.user.id}>`, inline: false },
                        { name: `${config.emojis.error} Sebep:`, value: reason, inline: false },
                        { name: '🆔 Ceza ID:', value: `\`#${punishmentId}\``, inline: true }
                    )
                    .setFooter({ text: `${interaction.client.user.username} | Ceza Sistemi | ID: #${punishmentId}` })
                    .setTimestamp();

                const idButton = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId(`punishment_id_${punishmentId}`)
                        .setLabel(` Ceza ID: #${punishmentId}`)
                        .setStyle(ButtonStyle.Danger)
                        .setDisabled(true)
                );

                await punishmentChannel.send({
                    embeds: [punishmentEmbed],
                    components: [idButton]
                });
            } else {
                console.warn('[BAN] Ceza log kanalı bulunamadı.');
            }

            await interaction.editReply({
                content: `✅ ${targetUser} başarıyla yasaklandı! (Ceza ID: #${punishmentId})`
            });

        } catch (error) {
            console.error('Ban komutu hatası:', error);
            await interaction.editReply({
                content: '❌ Yasaklama işlemi sırasında bir hata oluştu.'
            });
        }
    }
};
