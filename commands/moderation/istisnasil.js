const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const WordList = require('../../models/WordList');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('istisnasil')
        .setDescription('İstisna listesinden bir kelimeyi siler.')
        .addStringOption(option =>
            option.setName('kelime')
                .setDescription('Silinecek kelime')
                .setRequired(true)),
    async execute(interaction) {
        // YETKİ KONTROLÜ
        const isOwner = config.guard.botOwnerIds.includes(interaction.user.id);
        const managerRoleId = config.protections.profanity.managerRole;
        const hasManagerRole = managerRoleId && interaction.member.roles.cache.has(managerRoleId);
        const masterRoles = config.guard.masterRole;
        const hasMasterRole = masterRoles && (Array.isArray(masterRoles) ? masterRoles.some(id => interaction.member.roles.cache.has(id)) : interaction.member.roles.cache.has(masterRoles));

        if (!isOwner && !hasManagerRole && !hasMasterRole) {
            return interaction.reply({ content: 'Bu komutu kullanma yetkiniz yok.', ephemeral: true });
        }

        const word = interaction.options.getString('kelime').toLowerCase();

        // DB Sil
        const result = await WordList.findOneAndDelete({ word: word, type: 'exception' });

        if (!result) {
            return interaction.reply({ content: `**${word}** istisna listesinde bulunamadı.`, ephemeral: true });
        }

        // Cache Güncelle
        if (interaction.client.wordLists && interaction.client.wordLists.exceptions) {
            interaction.client.wordLists.exceptions = interaction.client.wordLists.exceptions.filter(w => w !== word);
        }

        const embed = new EmbedBuilder()
            .setColor(config.colors.success)
            .setDescription(`🗑️ **${word}** kelimesi istisna listesinden silindi.`);

        await interaction.reply({ embeds: [embed] });
    }
};
