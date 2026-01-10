const { SlashCommandBuilder, PermissionsBitField, EmbedBuilder } = require('discord.js');
const Guard = require('../../models/guard');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('guardaktif')
        .setDescription('Kanal koruma sistemini aktif eder.')
        .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator),
    execute: async (interaction, client) => {
        const guildId = interaction.guild.id;

        try {
            // Find or create
            let guardSettings = await Guard.findOne({ guildId: guildId });
            if (!guardSettings) {
                guardSettings = new Guard({ guildId: guildId, channelGuard: true });
            } else {
                guardSettings.channelGuard = true;
            }
            await guardSettings.save();

            const embed = new EmbedBuilder()
                .setTitle('🛡️ Guard Sistemi')
                .setDescription('✅ **Kanal Koruma Sistemi Başarıyla Aktif Edildi!**\n\nArtık silinen kanallar otomatik olarak geri oluşturulacaktır.')
                .setColor(config.colors.success)
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });

            // LOGLAMA
            if (config.channels.guardLog) {
                try {
                    const logChannel = interaction.guild.channels.cache.get(config.channels.guardLog);
                    if (logChannel) {
                        const logEmbed = new EmbedBuilder()
                            .setTitle('🛡️ Guard Sistemi Log')
                            .setDescription(`${interaction.user} tarafından **Kanal Koruma Sistemi** __AKTİF__ edildi.`)
                            .setColor(config.colors.success)
                            .setTimestamp();
                        await logChannel.send({ embeds: [logEmbed] });
                    }
                } catch (err) {
                    console.error('Log gönderilemedi:', err);
                }
            }

        } catch (error) {
            console.error(error);
            await interaction.reply({ content: 'Bir hata oluştu.', ephemeral: true });
        }
    }
};
