const { SlashCommandBuilder } = require('discord.js');
const Team = require('../../models/team');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ekipyasakla')
        .setDescription('Ekipteki tüm üyeleri sunucudan yasaklar')
        .addStringOption(option =>
            option.setName('ekip')
                .setDescription('Ekip adı')
                .setRequired(true)
                .setAutocomplete(true))
        .addStringOption(option =>
            option.setName('sebep')
                .setDescription('Yasaklama sebebi')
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

        // BlacklistStaffRole kontrolü
        if (config.moderation && config.moderation.blacklistStaffRole) {
            const allowedRoles = Array.isArray(config.moderation.blacklistStaffRole)
                ? config.moderation.blacklistStaffRole
                : [config.moderation.blacklistStaffRole];

            const hasPermission = allowedRoles.some(roleId => interaction.member.roles.cache.has(roleId));

            if (!hasPermission) {
                return interaction.editReply({ content: `${config.emojis.reject} Bu komutu kullanmak için BlacklistStaffRole yetkiniz yok.` });
            }
        }

        const teamName = interaction.options.getString('ekip').toLowerCase();
        const reason = interaction.options.getString('sebep');
        const team = await Team.findOne({ guildId: interaction.guild.id, teamName });

        if (!team) {
            return interaction.editReply({ content: `${config.emojis.reject} "${teamName}" adında bir ekip bulunamadı.` });
        }

        if (team.members.length === 0) {
            return interaction.editReply({ content: `${config.emojis.reject} Ekipte üye bulunmuyor.` });
        }

        let banCount = 0;
        let failCount = 0;

        for (const memberId of team.members) {
            try {
                await interaction.guild.members.ban(memberId, {
                    reason: `[EKİP YASAKLAMA] ${reason} | Ekip: ${teamName} | Yetkili: ${interaction.user.tag}`
                });
                banCount++;
            } catch (error) {
                failCount++;
            }
        }

        await interaction.editReply({
            content: `${config.emojis.reject} **${teamName}** ekibi yasaklandı!\n${config.emojis.warning2} Banlanan: ${banCount}, Başarısız: ${failCount}\n${config.emojis.gavel} Sebep: ${reason}`
        });
    }
};
