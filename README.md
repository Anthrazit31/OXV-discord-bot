# 🤖 Miluwv Discord Bot - Profesyonel Moderasyon ve Guard Sistemi

**Miluwv**, Discord sunucularının güvenliğini ve yönetimini en üst seviyeye çıkarmak için tasarlanmış, **Node.js** tabanlı, açık kaynaklı ve modüler bir bottur. Klasik botların aksine, **Multi-Token (Çoklu Bot)** mimarisi sayesinde Discord'un "Rate Limit" (işlem kısıtlaması) engeline takılmadan devasa sunucuları yönetebilir.

Bu dokümantasyon, botu sıfırdan kurmak, yapılandırmak ve tüm özelliklerini sorunsuz kullanmak isteyenler için **adım adım bir rehber** niteliğindedir.

---

## � İçindekiler

1. [🚀 Özellikler](#-özellikler)
2. [�🛠️ Teknoloji & Altyapı](#-teknoloji--altyapı)
3. [📦 Kurulum Gereksinimleri](#-kurulum-gereksinimleri)
4. [📥 Adım Adım Kurulum](#-adım-adım-kurulum)
5. [⚙️ Detaylı Konfigürasyon (config.js)](#️-detaylı-konfigürasyon-configjs)
    - [Token Ayarları](#1-token-ayarları-ve-multi-bot-sistemi)
    - [Veritabanı (MongoDB)](#2-veritabanı-mongodb-bağlantısı)
    - [Guard & Güvenlik](#3-guard--güvenlik-ayarları)
    - [Log Sistemi](#4-log-sistemi-ve-webhooklar)
6. [🔄 Otomatik Güncelleme Sistemi](#-otomatik-güncelleme-sistemi-github-webhook)
7. [❓ Sık Alınan Hatalar ve Çözümleri](#-sık-alınan-hatalar-ve-çözümleri)

---

## 🚀 Özellikler

### 🛡️ Guard (Koruma) Sistemi
Sunucunuzu kötü niyetli saldırılara karşı korur.
*   **Anti-Raid:** Kısa sürede çok sayıda ban, kick veya rol silme işlemi yapan yetkililerin yetkisini otomatik alır.
*   **Whitelist:** Güvenli listedeki kullanıcılar (Sunucu Sahibi, Developer vb.) korumalardan etkilenmez.
*   **Anti-Bot:** Sunucuya izinsiz bot sokulmasını engeller.
*   **Rol/Kanal Koruma:** Silinen rolleri veya kanalları saniyeler içinde eski izinleriyle birlikte geri açar.

### 📝 Gelişmiş Loglama ve HTML Transcript
*   **Görsel Kanıtlar:** Silinen mesajlardaki resimler bot tarafından indirilir ve log dosyasına gömülür.
*   **HTML Çıktısı:** Kapatılan ticketlar veya silinen kanallar için tarayıcıda açılabilen, şık tasarımlı `.html` dosyaları oluşturur.
*   **Ses Takibi:** Kimin hangi ses kanalında ne kadar kaldığını (Giriş: 14:00 - Çıkış: 16:30 - Toplam: 2.5 Saat) hesaplar.

### ⚡ Multi-Token (Worker) Mimarisi
Büyük sunucularda tek bir botun tüm işlemleri yapması yavaştır ve Discord engeline takılır. Miluwv altyapısı şöyle çalışır:
*   **Main (Ana) Bot:** Komutları dinler, veritabanını yönetir.
*   **Worker (İşçi) Botlar:** Ana botun emriyle rol dağıtır, kanal açar, DM atar.
*   *Sonuç:* 1000 kişiye rol vermek tek botla 2 saat sürerken, 5 worker bot ile 20 dakika sürer.

### 🎫 Ticket (Destek) Sistemi
*   Kullanıcılar butonlu menüden "Destek", "Şikayet", "Ortaklık" gibi kategoriler seçebilir.
*   Her kategori için ayrı yetkili ekibi tanımlanabilir.

---

## �️ Teknoloji & Altyapı

*   **Platform:** Node.js (v16.9.0+)
*   **Dil:** Javascript (ES6+)
*   **Kütüphane:** Discord.js v14
*   **Veritabanı:** MongoDB (Mongoose)
*   **Resim İşleme:** Sharp & Canvas (Lider tabloları ve manipülasyon için)
*   **Ses:** FFmpeg & @discordjs/voice (Stabil müzik ve ses oynatma)
*   **Web Sunucu:** Express (Webhook dinleme için)

---

## � Kurulum Gereksinimleri

Kuruluma başlamadan önce bilgisayarınızda veya sunucunuzda (VDS) şunların yüklü olduğundan emin olun:

1.  **[Node.js](https://nodejs.org/en/download/)**: Önerilen sürüm v16 veya üzeridir (LTS sürümlerini tercih edin).
2.  **[Git](https://git-scm.com/downloads)**: Projeyi indirmek ve güncellemek için gereklidir.
3.  **[VS Code](https://code.visualstudio.com/)** (Önerilen): Kodları düzenlemek için.
4.  **FFmpeg**: Ses dosyalarını oynatmak için sisteminizde yüklü olmalıdır. (Botun içinde `ffmpeg-static` paketi var, ekstra kuruluma genelde gerek yoktur).

---

## 📥 Adım Adım Kurulum

### 1. Dosyaları İndirin
Masaüstünde boş bir yere sağ tıklayın ve "Git Bash Here" veya terminali açıp şu komutu yazın:

```bash
git clone https://github.com/Anthrazit31/Miluwv-discord-bot.git
```

### 2. Klasöre Girin ve Paketleri Kurun
```bash
cd Miluwv-discord-bot
npm install
```
*Bu işlem internet hızınıza bağlı olarak 1-2 dakika sürebilir. Eğer kırmızı hatalar alırsanız, bilgisayarınızda C++ Build Tools eksik olabilir ancak genelde sorunsuz kurulur.*

### 3. Ayarları Yapın
`config.js` dosyasını (aşağıda detaylı anlatılıyor) düzenleyin.

### 4. Botu Başlatın
```bash
node index.js
```
Veya klasör içindeki `start.bat` dosyasına çift tıklayın.

---

## ⚙️ Detaylı Konfigürasyon (`config.js`)

`config.js` dosyası botun beynidir. Her satırın ne işe yaradığını aşağıda açıkladık.

### 1. Token Ayarları ve Multi-Bot Sistemi
Discord Developer Portal'dan botlarınızı oluşturun.

```javascript
module.exports = {
    // Ana Bot (Komutları karşılayan bot)
    token: "MTExyMzMy...", 
    
    // Worker Botlar (İş yükünü paylaşan yardımcı botlar)
    // Buraya istediğiniz kadar bot tokeni ekleyebilirsiniz.
    // Ne kadar çok eklerseniz, işlemler o kadar hızlanır.
    tokens: [
        "MTExyMzMy...", // Ana botun tokenini buraya da yazın (ilk sıraya)
        "OTAyMz...",    // Yardımcı Bot 1
        "ODIzM..."      // Yardımcı Bot 2
    ],
    // ...
```

### 2. Veritabanı (MongoDB) Bağlantısı
Verilerinizin (roller, kayıtlar, cezalar) kaybolmaması için bir veritabanı şarttır.
1.  [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) sitesine üye olun (Ücretsiz).
2.  Yeni bir Cluster oluşturun.
3.  **Network Access** kısmından "Allow Access from Anywhere (0.0.0.0/0)" seçeneğini ekleyin (Çok önemli, yoksa bot bağlanamaz).
4.  Bağlantı kodunu (Connection String) kopyalayın.

```javascript
    mongoURI: "mongodb+srv://kullaniciadi:sifre@cluster0.mongodb.net/?retryWrites=true&w=majority",
```

### 3. Guard & Güvenlik Ayarları
Kimin sunucuda ne yapabileceğini belirleyin.

```javascript
    guard: {
        // Bot Sahipleri (Her yetkiye sahiptir, hiçbir kısıtlamaya takılmaz)
        botOwnerIds: ['ID_1', 'ID_2'],

        // Whitelist (Güvenli Liste)
        whitelist: {
            full: ['ID_3'], // Tam yetkili güvenli kişiler
            basic: ['ID_4'] // Temel korumalardan muaf (chat spam vb.)
        },

        // Limit Ayarları (1 dakika içinde yapılabilecek maksimum işlem)
        limit: {
            ban: 3,  // Bir yetkili 1 dakikada max 3 kişiyi banlayabilir.
            kick: 3, // 4. kişiyi atmaya çalışırsa yetkisi alınır.
            role: 10 // 1 dakikada max 10 rol silebilir/oluşturabilir.
        }
    }
```

### 4. Log Sistemi ve Webhooklar
Botun logları nereye atacağını belirleyin. İki yöntem vardır:
1.  **Kanal İsmi ile:** Sadece isim yazarsanız (`"mesaj-log"`), bot sunucuda bu isimde kanal arar. Yoksa oluşturur.
2.  **Webhook ile (Önerilen):** Kanalın Webhook URL'sini yapıştırırsanız bot çok daha hızlı log tutar.

```javascript
    logs: {
        channels: {
            // Sadece isim (Bot kanalı kendi açar/bulur)
            guardLog: { name: 'guard-log' }, 

            // Webhook (Daha performanslı)
            message: { name: 'mesaj-log', webhook: 'https://discord.com/api/webhooks/...' },
        }
    }
```

---

## 🔄 Otomatik Güncelleme Sistemi (GitHub Webhook)

Botunuzun GitHub'a her güncelleme geldiğinde otomatik olarak kendini güncellemesini istiyorsanız:

1.  Bu repoyu **Fork**layın (Kendi GitHub hesabınıza kopyalayın).
2.  Reponuzun **Settings** -> **Webhooks** menüsüne gidin.
3.  **Add webhook** deyin.
    *   **Payload URL:** `http://SUNUCU_IP_ADRESINIZ:3000/webhook` (Örn: http://185.123.45.67:3000/webhook)
    *   **Content type:** `application/json`
    *   **Secret:** `config.js` içindeki `webhookSecret` ile aynı şifreyi yazın.
4.  **Add webhook** butonuna basın.

Artık VS Code üzerinden `git push` attığınızda, sunucudaki botunuz otomatik olarak güncellenip yeniden başlayacaktır.

---

## ❓ Sık Alınan Hatalar ve Çözümleri

### 1. `Error: USED_DISALLOWED_INTENTS`
Botun Discord Developer Portal ayarları eksiktir.
*   **Çözüm:** Developer Portal -> Bot -> **Privileged Gateway Intents** altındaki 3 ayarı da (Presence, Server Members, Message Content) açın.

### 2. `MongooseServerSelectionError: connect ETIMEDOUT`
Bot veritabanına bağlanamıyor.
*   **Çözüm:** `config.js` içindeki `mongoURI` adresini kontrol edin ve MongoDB Atlas panelinden IP iznini (0.0.0.0/0) verdiğinize emin olun.

### 3. `ReferenceError: ffmpeg is not defined` veya Ses Çalmıyor
*   **Çözüm:** Botun bulunduğu klasörde `node_modules` klasörünün olduğundan ve `npm install` işleminin hatasız bittiğinden emin olun.

---

This documentation provides everything needed to run **Miluwv** successfully. 
*Developed by Anthrazit.*