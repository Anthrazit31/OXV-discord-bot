const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const WordList = require('../../models/WordList');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('istisnaekle')
        .setDescription('İstisna listesine yeni bir kelime ekler.')
        .addStringOption(option =>
            option.setName('kelime')
                .setDescription('İstisna yapılacak kelime')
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

        // Zaten var mı?
        const exists = await WordList.findOne({ word: word, type: 'exception' });
        if (exists) {
            return interaction.reply({ content: `**${word}** zaten istisna listesinde ekli.`, ephemeral: true });
        }

        // DB Ekle
        await WordList.create({
            word: word,
            type: 'exception',
            addedBy: interaction.user.id
        });

        // Cache Güncelle
        if (interaction.client.wordLists && interaction.client.wordLists.exceptions) {
            interaction.client.wordLists.exceptions.push(word);
        }

        const embed = new EmbedBuilder()
            .setColor(config.colors.success)
            .setDescription(`✅ **${word}** kelimesi başarıyla istisna listesine eklendi.`);

        await interaction.reply({ embeds: [embed] });
    }
};
