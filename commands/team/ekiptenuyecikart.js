const { SlashCommandBuilder } = require('discord.js');
const Team = require('../../models/team');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ekiptenüyeçıkart')
        .setDescription('Ekipten üye çıkarır')
        .addStringOption(option =>
            option.setName('ekip')
                .setDescription('Ekip adı')
                .setRequired(true)
                .setAutocomplete(true))
        .addUserOption(option =>
            option.setName('üye')
                .setDescription('Çıkarılacak üye')
                .setRequired(true)),

    async autocomplete(interaction) {
        const focusedValue = interaction.options.getFocused().toLowerCase();
        const teams = await Team.find({ guildId: interaction.guild.id });

        const filtered = teams
            .filter(team => team.teamName.includes(focusedValue))
            .slice(0, 25);

        await interaction.respond(
            filtered.map(team => ({ name: team.teamName, value: team.teamName }))
        );
    },

    async execute(interaction) {
        await interaction.deferReply();

        // Yetki kontrolü
        if (config.team && config.team.staffRole) {
            const allowedRoles = Array.isArray(config.team.staffRole)
                ? config.team.staffRole
                : [config.team.staffRole];

            const hasPermission = allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId));

            if (!hasPermission) {
                return interaction.editReply({ content: `${config.emojis.reject} Bu komutu kullanmak için yetkiniz yok.` });
            }
        }

        const teamName = interaction.options.getString('ekip').toLowerCase();
        const targetUser = interaction.options.getUser('üye');
        const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);

        const team = await Team.findOne({ guildId: interaction.guild.id, teamName });

        if (!team) {
            return interaction.editReply({ content: `${config.emojis.reject} "${teamName}" adında bir ekip bulunamadı.` });
        }

        // Üye mi kontrol et
        if (!team.members.includes(targetUser.id)) {
            return interaction.editReply({ content: `${config.emojis.reject} ${targetUser} bu ekipte değil.` });
        }

        try {
            // Database'den çıkar
            team.members = team.members.filter(id => id !== targetUser.id);
            await team.save();

            // Ekip rolünü al
            if (team.roleId && targetMember) {
                await targetMember.roles.remove(team.roleId);
            }

            await interaction.editReply({
                content: `${config.emojis.confirm} ${targetUser} **${teamName}** ekibinden çıkarıldı.`
            });

        } catch (error) {
            console.error('Ekipten üye çıkarma hatası:', error);
            await interaction.editReply({
                content: `${config.emojis.reject} Üye çıkarılırken bir hata oluştu.`
            });
        }
    }
};
