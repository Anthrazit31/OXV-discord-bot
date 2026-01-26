# 🤖 Miluwv Discord Bot - Advanced Guard & Moderation System

**Miluwv**, modern ve kapsamlı özelliklerle donatılmış, tamamen özelleştirilebilir bir Discord moderasyon ve yönetim botudur. Çoklu token desteği (multi-bot), gelişmiş loglama sistemi, HTML transcript desteği ve güçlü Guard (koruma) özellikleri ile sunucunuzu güvenle yönetin.

---

## 🛠️ Teknolojiler & Altyapı

Bu proje, yüksek performans ve ölçeklenebilirlik için modern teknolojiler kullanılarak geliştirilmiştir.

*   **Çekirdek Dil:** [Node.js](https://nodejs.org/) (JavaScript) - Asenkron ve hızlı yapı.
*   **Veritabanı:** [MongoDB](https://www.mongodb.com/) - Mongoose ODM ile veri modelleme.
*   **Discord API:** [Discord.js v14](https://discord.js.org/) - En güncel API entegrasyonu.
*   **Görsel İşleme:** [Sharp](https://sharp.pixelplumbing.com/) & [Canvas](https://github.com/Automattic/node-canvas) - Yüksek performanslı görsel manipülasyonu.
*   **Medya:** [FFmpeg](https://ffmpeg.org/) - Stabil ses (Ogg/Opus) akışı.
*   **Web Sunucu:** [Express.js](https://expressjs.com/) - Webhook dinleyici ve GitHub Auto-Update sistemi.

---

## 🌟 Öne Çıkan Özellikler

### 🛡️ Guard & Güvenlik
*   **Çok Katmanlı Koruma:** Sunucu, Rol, Kanal ve Bot korumaları.
*   **Whitelist Sistemi:** `Basic`, `Full` ve `Bypass` yetki seviyeleri ile güvenli kullanıcı yönetimi.
*   **Anti-Raid:** Sağ tık ban, kick ve rol silme limitleri.

### 📝 Gelişmiş Loglama
*   **HTML Transcript:** Silinen kanalların veya ticketların sohbet geçmişini (resimler dahil) HTML dosyası olarak kaydeder.
*   **Detaylı Denetim:** Kimin kimi davet ettiğinden, ses kanalında ne kadar kaldığına kadar her şey loglanır.

### ⚡ Multi-Token (Worker) Sistemi
*   Bot, tek bir token yerine birden fazla "Worker Bot" ile çalışabilir.
*   Bu sayede rol dağıtma, kanal açma gibi işlemlerde Discord Rate Limit sınırlarına takılmaz ve işlem hızı 5 katına çıkar.

### 🔄 Auto-Update
*   GitHub entegrasyonu sayesinde projeye `push` atıldığında bot otomatik güncellenir ve yeniden başlar.

---

## 🚀 Kurulum Rehberi

Botu kendi sunucunuzda çalıştırmak için aşağıdaki adımları takip edin.

### 1. Gereksinimler
*   **Node.js**: v16.9.0 veya daha yeni bir sürüm.
*   **MongoDB**: Bir MongoDB veritabanı (Atlas veya yerel).
*   **Git**: Dosyaları indirmek için.

### 2. Projeyi İndirin
```bash
git clone https://github.com/Anthrazit31/Miluwv-discord-bot.git
cd Miluwv-discord-bot
```

### 3. Paketleri Yükleyin
```bash
npm install
```

### 4. Yapılandırma (`config.js`)
Proje ana dizinindeki `config.js` dosyasını açın ve aşağıdaki önemli alanları düzenleyin.

#### 🔑 Token Ayarları
```javascript
module.exports = {
    token: "ANA_BOT_TOKENI", // Ana işlem botu
    tokens: [
        "ANA_BOT_TOKENI",
        "WORKER_BOT_1_TOKENI", // Yardımcı botlar (isteğe bağlı)
        "WORKER_BOT_2_TOKENI"
    ],
    mongoURI: "MONGODB_BAGLANTI_ADRESI", // örn: mongodb+srv://...
    guildId: "SUNUCU_ID",
    // ...
```

#### 🛡️ Guard ve Yetki Ayarları
Bot sahiplerini ve güvenli kullanıcıları ekleyin:
```javascript
    guard: {
        botOwnerIds: ['SAHIP_ID_1', 'SAHIP_ID_2'], // Botun tam sahipleri
        whitelist: {
            full: ['GUVENLI_ID_1'], // Korumadan muaf kullanıcılar
            basic: ['GUVENLI_ID_2']
        },
        // ...
    }
```

#### 📜 Log Kanalları
Botun log tutacağı kanalları belirleyin. Eğer kanal ID'si yazmazsanız, bot bu kanalları **kendi oluşturabilir** ( `/logkur` komutu ile).
```javascript
    logs: {
        channels: {
            message: { name: 'mesaj-log' }, // Kanal ismi
            voice: { name: 'ses-log' },
            guardLog: { name: 'guard-log' }
        }
    }
```

### 5. Başlatma
Botu başlatmak için:
```bash
node index.js
```
*Veya Windows kullanıyorsanız `start.bat` dosyasına çift tıklayarak otomatik restart özellikli başlatabilirsiniz.*

---

## ⚠️ Sorun Giderme (Troubleshooting)

### `MongooseServerSelectionError: connect ETIMEDOUT`
*   **Sebep:** Bot veritabanına bağlanamıyor.
*   **Çözüm:** `mongoURI` adresinizin doğru olduğundan ve IP adresinizin MongoDB Atlas üzerinde izinli (Network Access -> Add IP Address -> 0.0.0.0/0) olduğundan emin olun.

### `DiscordAPIError: Missing Access / Missing Permissions`
*   **Sebep:** Botun sunucuda yeterli yetkisi yok veya rolü işlemin altında.
*   **Çözüm:** Botun rolünü (ve Worker botların rollerini) rol listesinin **en tepesine** taşıyın ve `Administrator` (Yönetici) yetkisi verin.

### `Used disallowed intents`
*   **Sebep:** Discord Developer Portal'da "Privileged Gateway Intents" kapalı.
*   **Çözüm:** Developer Portal -> Bot -> **Presence Intent**, **Server Members Intent** ve **Message Content Intent** seçeneklerini açın.

---

## 📜 Komut Listesi

Botun tüm komutları Slash (/) komutudur.

| Komut | Kategori | Açıklama |
|-------|----------|----------|
| `/sistem` | Owner | Botun koruma ve log sistemlerini yönetir. |
| `/logkur` | Owner | Gerekli tüm log kanallarını otomatik kurar. |
| `/kalicibackup` | Owner | Sunucunun kalıcı yedeğini alır. |
| `/backup` | Owner | Sunucuyu alınan yedeğe geri döndürür. |
| `/rolal` / `/rolver` | Moderasyon | Kullanıcıya rol verir/alır (Detaylı loglu). |
| `/jail` / `/ban` | Moderasyon | Kullanıcıyı cezalandırır. |
| `/ticket` | Ticket | Ticket oluşturma panelini gönderir. |
| `/ekipekle` | Ekip | Yeni bir ekip ve rolleri oluşturur. |
| `/çekiliş` | Genel | Çekiliş başlatır. |
| `/sunucu-aktif` | Genel | Sunucunun aktif olduğunu duyurur (Görsel destekli). |

---

Developed with ❤️ by **Anthrazit**