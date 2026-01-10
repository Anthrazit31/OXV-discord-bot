const { SlashCommandBuilder, AttachmentBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');
const config = require('../../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('emojiupdate')
        .setDescription('Assets klasöründeki emojileri yükler ve config.js\'i günceller (Sadece Kurucu)'),

    async execute(interaction) {
        // 1. Yetki Kontrolü
        if (!config.guard.botOwnerIds.includes(interaction.user.id)) {
            return interaction.reply({ content: 'Bu komutu kullanmak için yetkiniz yok.', ephemeral: true });
        }

        await interaction.deferReply();

        const assetsDir = path.join(__dirname, '../../assets');

        if (!fs.existsSync(assetsDir)) {
            return interaction.editReply('Assets klasörü bulunamadı!');
        }

        const files = fs.readdirSync(assetsDir).filter(file => /\.(png|jpg|jpeg|gif)$/i.test(file));
        if (files.length === 0) {
            return interaction.editReply('Assets klasöründe resim dosyası bulunamadı.');
        }

        let logMessage = 'Emoji Yükleme Raporu\nFormat: Dosya Adı -> Yeni İsim -> Emoji ID\n----------------------------------------\n';
        let createdCount = 0;
        let errors = 0;

        const resultList = [];

        // YARDIMCI FONSİYON: İsim Temizleme
        const sanitizeName = (originalName) => {
            // 1. Öndeki sayıları ve tireleri kaldır (örn: "1234-ok" -> "ok")
            let name = originalName.replace(/^[0-9]+[-_.]*/, '');

            // 2. Eğer tamamen sayıysa veya boş kaldıysa orijinali kullan ama sayıları koru
            if (!name) name = originalName;

            // 3. Geçersiz karakterleri alt çizgi yap, sadece a-z, 0-9 ve _ kalsın
            name = name.replace(/[^a-zA-Z0-9_]/g, '_');

            // 4. Uzunluk kontrolü (Discord max 32)
            if (name.length > 32) {
                name = name.substring(0, 32);
            }

            // 5. Min uzunluk (Discord min 2)
            if (name.length < 2) {
                name += '_emj';
            }

            return name.toLowerCase();
        };

        for (const file of files) {
            const ext = path.extname(file);
            const originalName = path.basename(file, ext);
            const validName = sanitizeName(originalName); // Temizlenmiş isim
            const filePath = path.join(assetsDir, file);

            try {
                // Sunucuda bu İSİMLE (temizlenmiş) emoji var mı?
                let emoji = interaction.guild.emojis.cache.find(e => e.name === validName);

                if (!emoji) {
                    try {
                        emoji = await interaction.guild.emojis.create({ attachment: filePath, name: validName });
                        createdCount++;
                        logMessage += `[+] OLUŞTURULDU: ${file} -> ${validName} -> ${emoji.toString()}\n`;
                    } catch (err) {
                        logMessage += `[!] HATA (${file} -> ${validName}): ${err.message}\n`;
                        errors++;
                        continue;
                    }
                } else {
                    logMessage += `[=] MEVCUT: ${file} -> ${validName} -> ${emoji.toString()}\n`;
                }

                if (emoji) {
                    resultList.push({
                        file: originalName,
                        finalName: validName,
                        fullCode: emoji.toString(),
                        id: emoji.id
                    });
                }

            } catch (err) {
                console.error(`Emoji error ${file}:`, err);
                logMessage += `[!!!] KRİTİK HATA ${file}: ${err.message}\n`;
                errors++;
            }
        }

        // Kullanıcı için temiz liste (Config için hazır format)
        logMessage += `\n\n=== EMOJI LISTESI (Kopyalayıp geliştiriciye atın) ===\n`;
        resultList.forEach(item => {
            logMessage += `${item.file} : ${item.fullCode}\n`;
        });

        // Sonucu dosya olarak ver
        const buffer = Buffer.from(logMessage, 'utf-8');
        const attachment = new AttachmentBuilder(buffer, { name: 'emoji_ids.txt' });

        await interaction.editReply({
            content: `✅ İşlem Tamamlandı!\n🆕 Oluşturulan: ${createdCount}\n❌ Hatalar: ${errors}\n\n📄 Ekli dosyada **Dosya Adı : Emoji Kodu** listesi mevcuttur. Lütfen bu listeyi bana iletin.`,
            files: [attachment]
        });
    }
};
