const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../../config');
const Logger = require('../../utils/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('yetkilimülakatonay')
        .setDescription('Yetkili mülakat onay komutu')
        .addUserOption(option =>
            option.setName('user')
                .setDescription('Onaylanacak kullanıcı')
                .setRequired(true)),

    async execute(interaction) {
        // Yetki Kontrolü: StaffRoleId
        const staffRoleId = config.ticket.staffRoleId;
        if (!interaction.member.roles.cache.has(staffRoleId)) {
            return interaction.reply({ content: '❌ Bu komutu kullanmak için yetkiniz yok.', ephemeral: true });
        }

        const targetUser = interaction.options.getUser('user');
        // Rol vermek için member object'ine ihtiyacımız var
        const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);

        if (!targetMember) {
            return interaction.reply({ content: '❌ Kullanıcı sunucuda bulunamadı.', ephemeral: true });
        }

        // Log Kanalı (Mevcut whitelist logu)
        const logChannelId = config.moderation.whitelistLogChannel;
        const logChannel = interaction.guild.channels.cache.get(logChannelId);

        if (!logChannel) {
            return interaction.reply({ content: '❌ Whitelist Log kanalı bulunamadı.', ephemeral: true });
        }

        try {
            // Rol Verme İşlemi
            const yetkilimulakatonay = config.moderation.yetkilimulakatonay;
            if (yetkilimulakatonay) {
                await targetMember.roles.add(yetkilimulakatonay); // Typo düzeltildi: iyetkilimulakatonay -> yetkilimulakatonay
            } else {
                console.warn('Config dosyasında yetkilimulakatonay (rol ID) bulunamadı.');
            }

            // Log Gönderimi 1: Whitelist Onay Şablonu (Kullanıcıya bildirim gibi)
            await logChannel.send({
                content: `${targetUser} Yetkili başvurunuz onaylanmıştır. <#1453488312835637321> kanalını takip ederek, en yakın zamanda mülakata giriniz.`
            });

            // Log Gönderimi 2: Yeni "yetkilimulakat" Logu (Kimin kime işlem yaptığı)
            // Logger class'ını require etmemiz lazım, ancak dosyanın başında require edilmemiş olabilir.
            // Dosyanın başına require ekleyip tüm içeriği değiştirmek yerine, burada dinamik require veya replace ile en üste ekleyebiliriz.
            // Ancak bu replace_file_content sadece bu bloğu değiştirecek. Dosya başına require eklememiz gerek.
            // Şimdilik Logger'ı globalden veya dosya başından alıyormuş gibi varsayalım ama almadık.
            // O yüzden bu tool call'dan sonra bir tane daha tool call ile en başa require ekleyeceğim.

            // Logger Logic
            Logger.log(interaction.guild, 'yetkiliMulakat', {
                color: config.colors.success,
                title: 'Yetkili Mülakat Onayı',
                description: `${interaction.user} tarafından ${targetUser} kullanıcısına mülakat onayı verildi.`,
                fields: [
                    { name: 'Yetkili', value: `${interaction.user.tag}`, inline: true },
                    { name: 'Kullanıcı', value: `${targetUser.tag}`, inline: true },
                    { name: 'Rol', value: yetkilimulakatonay ? `<@&${yetkilimulakatonay}>` : 'Bulunamadı', inline: true }
                ]
            });

            await interaction.reply({ content: `✅ ${targetUser} kullanıcısına mülakat rolü verildi ve loglar gönderildi.`, ephemeral: true });

        } catch (error) {
            console.error('Yetkili Mülakat Onay hatası:', error);
            await interaction.reply({ content: '❌ Bir hata oluştu.', ephemeral: true });
        }
    }
};
