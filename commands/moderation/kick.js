const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../../config');
const Punishment = require('../../models/punishment');
const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Bir kullanıcıyı sunucudan atar.')
        .addUserOption(option =>
            option.setName('kullanici')
                .setDescription('Atılacak kullanıcı')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('sebep')
                .setDescription('Atılma sebebi')
                .setRequired(true)),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });

        // 1. YETKİ KONTROLÜ
        if (!config.moderation || !config.moderation.banKickStaffRole) {
            return interaction.editReply({ content: '❌ Yetki ayarı config dosyasında tanımlanmamış (banKickStaffRole).' });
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
        const punishmentType = 'KICK';

        try {
            const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
            const punishmentChannel = interaction.guild.channels.cache.get(config.moderation.punishmentChannel);

            if (!targetMember) {
                return interaction.editReply({ content: '❌ Kullanıcı sunucuda bulunamadı.' });
            }

            // 2. HİYERARŞİ KONTROLÜ
            const authorHighestRole = interaction.member.roles.highest.position;
            const targetHighestRole = targetMember.roles.highest.position;

            if (targetHighestRole >= authorHighestRole) {
                return interaction.editReply({
                    content: '❌ Kendinizden üst veya aynı yetkideki bir kişiyi atamazsınız.'
                });
            }

            if (!targetMember.kickable) {
                return interaction.editReply({
                    content: '❌ Bu kullanıcıyı atamıyorum (yetkim yetmiyor olabilir).'
                });
            }

            // 3. KICK İŞLEMİ
            await targetMember.kick(`${reason} | Yetkili: ${interaction.user.tag}`);
            console.log(`[KICK] ${targetUser.tag} sunucudan atıldı.`);

            // 4. LOGGER KAYDI
            Logger.log(interaction.guild, 'penalty', {
                color: config.colors.warning,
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
                    .setColor('#f1c40f') // Kick için sarı/turuncu tonu
                    .setAuthor({
                        name: targetUser.username,
                        iconURL: targetUser.displayAvatarURL({ dynamic: true })
                    })
                    .setDescription(` ${config.emojis.moderator} **${interaction.user}** tarafından bir kişi sunucudan <t:${Math.floor(Date.now() / 1000)}:R> atıldı.`)
                    .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
                    .addFields(
                        { name: '🚫 Ceza Türü:', value: punishmentType, inline: false },
                        { name: '👤 Atılan:', value: `${config.emojis.member} <@${targetUser.id}>\n(${targetUser.id})`, inline: false },
                        { name: `${config.emojis.shield} Atan:`, value: `${config.emojis.moderator} <@${interaction.user.id}>`, inline: false },
                        { name: `${config.emojis.error} Sebep:`, value: reason, inline: false },
                        { name: '🆔 Ceza ID:', value: `\`#${punishmentId}\``, inline: true }
                    )
                    .setFooter({ text: `${interaction.client.user.username} | Ceza Sistemi | ID: #${punishmentId}` })
                    .setTimestamp();

                const idButton = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId(`punishment_id_${punishmentId}`)
                        .setLabel(` Ceza ID: #${punishmentId}`)
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(true)
                );

                await punishmentChannel.send({
                    embeds: [punishmentEmbed],
                    components: [idButton]
                });
            } else {
                console.warn('[KICK] Ceza log kanalı bulunamadı.');
            }

            await interaction.editReply({
                content: `✅ ${targetUser} başarıyla sunucudan atıldı! (Ceza ID: #${punishmentId})`
            });

        } catch (error) {
            console.error('Kick komutu hatası:', error);
            await interaction.editReply({
                content: '❌ Atma işlemi sırasında bir hata oluştu.'
            });
        }
    }
};
