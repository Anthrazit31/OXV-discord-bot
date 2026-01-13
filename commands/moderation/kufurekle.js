const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const WordList = require('../../models/WordList');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('küfürekle')
        .setDescription('Yasaklı kelime listesine yeni bir kelime ekler.')
        .addStringOption(option =>
            option.setName('kelime')
                .setDescription('Yasaklanacak kelime')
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
        const exists = await WordList.findOne({ word: word, type: 'forbidden' });
        if (exists) {
            return interaction.reply({ content: `**${word}** zaten yasaklı listede ekli.`, ephemeral: true });
        }

        // DB Ekle
        await WordList.create({
            word: word,
            type: 'forbidden',
            addedBy: interaction.user.id
        });

        // Cache Güncelle
        if (interaction.client.wordLists && interaction.client.wordLists.forbidden) {
            interaction.client.wordLists.forbidden.push(word);
        }

        const embed = new EmbedBuilder()
            .setColor(config.colors.success)
            .setDescription(`✅ **${word}** kelimesi başarıyla yasaklı listesine eklendi.`);

        await interaction.reply({ embeds: [embed] });
    }
};
