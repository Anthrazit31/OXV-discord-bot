const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('dmduyuru')
        .setDescription('Belirlenen yetkili rollerine DM üzerinden duyuru yapar.')
        .addStringOption(option =>
            option.setName('mesaj')
                .setDescription('Gönderilecek duyuru metni')
                .setRequired(true)),

    async execute(interaction) {
        // 1. Yetki Kontrolü (Sadece Bot Owner)
        if (!config.guard.botOwnerIds.includes(interaction.user.id)) {
            return interaction.reply({ content: 'Bu komutu kullanma yetkiniz yok.', ephemeral: true });
        }

        const messageContent = interaction.options.getString('mesaj');
        const targetRoleIds = config.announcement.staffRoleIds;

        if (!targetRoleIds || targetRoleIds.length === 0) {
            return interaction.reply({ content: 'Config dosyasında "announcement.staffRoleIds" ayarlanmamış!', ephemeral: true });
        }

        await interaction.reply({ content: 'Kullanıcılar taranıyor ve mesaj gönderimi başlıyor...', ephemeral: true });

        try {
            // Tüm üyeleri çekelim (cache eksik olabilir)
            const members = await interaction.guild.members.fetch();

            // Hedef rollere sahip üyeleri filtrele
            const targetMembers = members.filter(member =>
                member.roles.cache.some(role => targetRoleIds.includes(role.id)) && !member.user.bot
            );

            if (targetMembers.size === 0) {
                return interaction.editReply({ content: 'Belirtilen rollere sahip hiç üye bulunamadı.' });
            }

            // Embed oluştur
            const embed = new EmbedBuilder()
                .setColor(config.colors.info)
                .setTitle('OXV ROLEPLAY DUYURU SISTEMI')
                .setDescription(messageContent)
                .setFooter({ text: `Mesajı atan yetkili: ${interaction.user.tag}`, iconURL: interaction.user.displayAvatarURL() })
                .setTimestamp();

            let successCount = 0;
            let failCount = 0;

            // DM Gönderimi
            for (const [id, member] of targetMembers) {
                try {
                    await member.send({ embeds: [embed] });
                    successCount++;
                } catch (e) {
                    failCount++;
                    //console.error(`DM gönderilemedi: ${member.user.tag} - ${e.message}`);
                }
            }

            await interaction.followUp({
                content: `Duyuru işlemi tamamlandı.\n✅ Başarılı: ${successCount}\n❌ Başarısız (DM Kapalı): ${failCount}`,
                ephemeral: true
            });

        } catch (error) {
            console.error(error);
            await interaction.followUp({ content: 'Bir hata oluştu.', ephemeral: true });
        }
    }
};
