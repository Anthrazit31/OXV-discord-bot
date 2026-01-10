const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const Punishment = require('../../models/punishment');
const config = require('../../config');
const moment = require('moment');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('blacklist-info')
        .setDescription('Kullanıcının blacklist nedenini gösterir (Varsa)')
        .addUserOption(option =>
            option.setName('kullanıcı')
                .setDescription('Bilgisi istenecek kullanıcı')
                .setRequired(true)),
    async execute(interaction) {
        await interaction.deferReply();

        const targetUser = interaction.options.getUser('kullanıcı');
        const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);

        // Blacklist rolü kontrolü
        if (config.moderation && config.moderation.blacklistRole && targetMember) {
            if (!targetMember.roles.cache.has(config.moderation.blacklistRole)) {
                return interaction.editReply({ content: `ℹ️ ${targetUser} kullanıcısı blacklist'te değil.` });
            }
        }

        // DB'den son BLACKLIST kaydını çek
        const record = await Punishment.findOne({
            guildId: interaction.guild.id,
            targetUserId: targetUser.id,
            punishmentType: 'BLACKLIST'
        }).sort({ createdAt: -1 });

        if (!record) {
            return interaction.editReply({
                content: `⚠️ ${targetUser} kullanıcısında Blacklist rolü var, ancak veritabanında kayıtlı bir sebep bulunamadı (Bot öncesi veya manuel verilmiş olabilir).`
            });
        }

        const embed = new EmbedBuilder()
            .setColor(config.colors.error)
            .setTitle('Blacklist Bilgisi')
            .setThumbnail(targetUser.displayAvatarURL())
            .addFields(
                { name: 'Kullanıcı', value: `${record.targetUserTag} (${record.targetUserId})`, inline: false },
                { name: 'Yetkili', value: `<@${record.staffUserId}>`, inline: true },
                { name: 'Tarih', value: `<t:${Math.floor(new Date(record.createdAt).getTime() / 1000)}:F>`, inline: true },
                { name: 'Sebep', value: `\`\`\`${record.reason}\`\`\``, inline: false }
            );

        await interaction.editReply({ embeds: [embed] });
    }
};
