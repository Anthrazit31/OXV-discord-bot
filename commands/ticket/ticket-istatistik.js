const { SlashCommandBuilder, EmbedBuilder, PermissionsBitField } = require('discord.js');
const Ticket = require('../../models/ticket');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ticketistatistik')
        .setDescription('Yetkililerin ticket devralma istatistiklerini gösterir.'),

    async execute(interaction) {
        // Yetki Kontrolü (Opsiyonel: Sadece yetkililer görebilir)
        // if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
        //     return interaction.reply({ content: 'Bu komutu kullanmak için yetkiniz yok.', ephemeral: true });
        // }

        await interaction.deferReply();

        try {
            // Veritabanından tüm ticketları çek (veya sadece claimedBy olanları)
            // Aggregation kullanarak gruplama yapabiliriz ama basitçe hepsini çekip JS ile de sayabiliriz (küçük ölçekte)
            // Büyük ölçek için aggregate daha iyi
            const stats = await Ticket.aggregate([
                { $match: { claimedBy: { $exists: true, $ne: null } } }, // Sadece devralınmışlar
                { $group: { _id: "$claimedBy", count: { $sum: 1 } } },   // Kişiye göre grupla ve say
                { $sort: { count: -1 } },                               // En çoktan en aza sırala
                { $limit: 10 }                                          // İlk 10 kişiyi al
            ]);

            if (stats.length === 0) {
                return interaction.editReply({ content: 'Henüz herhangi bir ticket devralınmamış.' });
            }

            const embed = new EmbedBuilder()
                .setColor(config.colors.primary || '#5865F2')
                .setTitle('📋 Ticket Yetkili İstatistikleri (Top 10)')
                .setThumbnail(interaction.guild.iconURL({ dynamic: true }))
                .setFooter({ text: `${interaction.guild.name} - İstatistikler`, iconURL: interaction.client.user.displayAvatarURL() })
                .setTimestamp();

            let description = '';

            // Sıralamayı oluştur
            for (let i = 0; i < stats.length; i++) {
                const stat = stats[i];
                const userId = stat._id;
                const count = stat.count;

                // Kullanıcı ismini bulmaya çalış
                let userString = `<@${userId}>`; // Varsayılan olarak etiket
                // Fetch etmeye gerek yok, etiket yeterli ve hızlı. 
                // İsterseniz fetch edip username yazdırabiliriz ama etiket daha şık durur.

                // Sıralama emojileri
                let rankEmoji = '🔹';
                if (i === 0) rankEmoji = '🥇';
                if (i === 1) rankEmoji = '🥈';
                if (i === 2) rankEmoji = '🥉';

                description += `${rankEmoji} **${i + 1}.** ${userString} \u200b \u200b **${count}** Ticket\n`;
            }

            embed.setDescription(description);

            await interaction.editReply({ embeds: [embed] });

        } catch (error) {
            console.error('İstatistik hatası:', error);
            await interaction.editReply({ content: 'İstatistikler alınırken bir hata oluştu.' });
        }
    }
};
