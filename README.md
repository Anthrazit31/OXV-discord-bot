<div align="center">
  <img src="./assets/mutluadam.png" alt="Bot Logo" width="120" />

  # 🤖 Miluwv Discord Bot
  
  **Gelişmiş Moderasyon, Guard ve Çoklu-Bot (Multi-Token) Yönetim Sistemi**

  [![Node.js Version](https://img.shields.io/badge/node.js-v16.9%2B-green?style=for-the-badge&logo=node.js)](https://nodejs.org/)
  [![Discord.js](https://img.shields.io/badge/discord.js-v14-5865F2?style=for-the-badge&logo=discord)](https://discord.js.org/)
  [![Database](https://img.shields.io/badge/MongoDB-Mongoose-47A248?style=for-the-badge&logo=mongodb)](https://www.mongodb.com/)
  [![License](https://img.shields.io/badge/license-ISC-blue?style=for-the-badge)](./LICENSE)
  [![Maintenance](https://img.shields.io/badge/Maintained%3F-yes-green.svg?style=for-the-badge)](https://github.com/Anthrazit31/Miluwv-discord-bot/graphs/commit-activity)

  <p align="center">
    <a href="#-özellikler">Özellikler</a> •
    <a href="#-kurulum">Kurulum</a> •
    <a href="#-yapılandırma-configjs">Yapılandırma</a> •
    <a href="#-proje-yapısı">Proje Yapısı</a> •
    <a href="#-sorun-giderme">Destek</a>
  </p>
</div>

---

## 🚀 Özellikler

| Kategori | Özellikler |
| :--- | :--- |
| **🛡️ Guard & Güvenlik** | • **Anti-Raid:** Toplu ban/kick/rol silme koruması.<br>• **Anti-Bot:** Yetkisiz bot girişlerini engeller.<br>• **Whitelist:** Güvenli kullanıcılar için 3 katmanlı izin sistemi (Basic, Full, Bypass). |
| **📝 Loglama & Transcript** | • **HTML Transcript:** Ticket ve kanal silinmelerinde görsel destekli (resimli) HTML dökümü.<br>• **Ses Takibi:** Kimin hangi kanalda ne kadar kaldığını hesaplar.<br>• **Detaylı Log:** Davet, mesaj silme, rol işlemi ve daha fazlası. |
| **⚡ Altyapı** | • **Multi-Token (Worker):** Ana bot yükünü hafifleten, rate-limit'e takılmadan işlem yapan yardımcı botlar.<br>• **Auto-Update:** GitHub'a push atıldığında botu otomatik güncelleyen Webhook sistemi.<br>• **Reliability:** MongoDB bağlantı hatalarında otomatik yeniden başlatan akıllı mekanizma. |
| **🎫 Sistemler** | • **Ticket:** Kategori bazlı, butonlu gelişmiş destek sistemi.<br>• **Ekip Yönetimi:** Sunucu içi ekipler için otomatik rol ve kanal kurulumu.<br>• **Kayıt:** Cinsiyet seçimli modern kayıt arayüzü. |

---

## 📦 Kurulum

Bu projeyi yerel makinenizde veya VDS üzerinde çalıştırmak için aşağıdaki adımları izleyin.

### Gereksinimler
- **Node.js**: v16.9.0 veya üzeri.
- **Git**: Dosyaları klonlamak için.
- **FFmpeg**: Ses özellikleri için gereklidir (Genellikle dahil gelir).

### 📥 Adım 1: Projeyi Klonlayın
Terminale şu komutu yazın:
```bash
git clone https://github.com/Anthrazit31/Miluwv-discord-bot.git
cd Miluwv-discord-bot
```

### 📦 Adım 2: Bağımlılıkları Yükleyin
```bash
npm install
```

### ⚙️ Adım 3: Yapılandırma (`config.js`)
`config.js` dosyasını açın ve gerekli alanları doldurun.

#### 🔑 Token ve Veritabanı
```javascript
module.exports = {
    // Ana Bot Tokeni
    token: "MTE...", 
    // Multi-Bot Sistemi (Ana bot + Yardımcı Botlar)
    tokens: [
        "MTE...", // Ana Bot
        "OTAy...", // Worker 1
        "ODIz..."  // Worker 2
    ],
    // MongoDB Bağlantı Adresi
    mongoURI: "mongodb+srv://..."
};
```

#### 🛡️ Guard Ayarları
```javascript
    guard: {
        botOwnerIds: ['ID_1'], // Bot sahipleri (Full Erişim)
        whitelist: {
            full: ['ID_2'], // Güvenli Kullanıcılar
            basic: ['ID_3'] // Temel Korumadan Muaf
        },
        limit: {
            ban: 3, // 1 dakikada max 3 ban
            kick: 3
        }
    }
```

### ▶️ Adım 4: Başlatma
Botu başlatmak için:
```bash
node index.js
```
*Windows kullanıcıları klasördeki `start.bat` dosyasına tıklayarak otomatik-restart özelliğiyle başlatabilir.*

---

## 📂 Proje Yapısı

Proje, modüler ve sürdürülebilir bir yapıya sahiptir.

```
Miluwv-discord-bot/
├── 📂 commands/         # Slash komutları (Kategorize edilmiş)
│   ├── 📂 guard/        # Koruma komutları
│   ├── 📂 moderation/   # Moderasyon (Ban, Kick, Rol)
│   └── ...
├── 📂 events/           # Event dinleyicileri
│   ├── 📂 client/       # Ready, InteractionCreate vb.
│   └── 📂 logs/         # Loglama eventleri
├── 📂 handlers/         # Komut ve Event yükleyicileri
├── 📂 models/           # Mongoose (Veritabanı) şemaları
├── 📂 utils/            # Yardımcı fonksiyonlar
│   ├── clientManager.js # Multi-Token yönetim sistemi
│   ├── webhookServer.js # GitHub Auto-Update altyapısı
│   └── ...
├── config.js            # Tüm ayarların bulunduğu dosya
└── index.js             # Ana başlatıcı dosya
```

---

## ❓ Sorun Giderme

<details>
<summary><strong>🚫 MongoDB Bağlantı Hatası (ETIMEDOUT)</strong></summary>

> `config.js` dosyasındaki `mongoURI` adresini kontrol edin. MongoDB Atlas kullanıyorsanız "Network Access" bölümünden IP adresinize (veya 0.0.0.0/0) izin verdiğinizden emin olun.
</details>

<details>
<summary><strong>⚠️ DiscordAPIError: Missing Access</strong></summary>

> Botun sunucudaki rolü, işlem yapmaya çalıştığı rolün veya kullanıcının rolünün altında kalıyor. Bot rolünü en üste taşıyın.
</details>

<details>
<summary><strong>🔄 Bot Sürekli Yeniden Başlıyor</strong></summary>

> `start.bat` kullanıyorsanız ve kodda bir hata varsa bot sürekli çöker ve yeniden başlar. Konsoldaki hata çıktısını okuyun.
</details>

---

## 🤝 Katkıda Bulunma

1. Bu depoyu Forklayın.
2. Yeni bir dal (branch) oluşturun (`git checkout -b feature/YeniOzellik`).
3. Değişikliklerinizi commit edin (`git commit -m 'Yeni özellik eklendi'`).
4. Dalınıza Push edin (`git push origin feature/YeniOzellik`).
5. Bir Pull Request oluşturun.

---

<div align="center">
  Developed with ❤️ by <a href="https://github.com/Anthrazit31">Anthrazit</a>
</div>