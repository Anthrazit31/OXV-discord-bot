# 🤖 Miluwv Discord Bot

**Miluwv**, modern ve kapsamlı özelliklerle donatılmış, tamamen özelleştirilebilir bir Discord moderasyon ve yönetim botudur. Gelişmiş loglama sistemi, html transcript desteği, kayıt sistemi, koruma özellikleri ve daha fazlasını içerir.

## 🌟 Öne Çıkan Özellikler

### 📝 Gelişmiş Loglama ve Transcript Sistemi
- **HTML Transcript:** Silinen kanallar, kapatılan ticketlar ve `/clear` komutu için görsel (resim) destekli, şık tasarımlı HTML transcriptler oluşturur.
- **Kalıcı Görseller:** Silinen mesajlardaki görselleri otomatik indirip HTML içine gömer (Base64), böylece orijinal mesaj silinse bile kanıtlar kaybolmaz.
- **Detaylı Loglar:**
  - **Rol:** Rol veren/alan, hedef kullanıcı ve rol bilgisi.
  - **Ses:** Kullanıcıların seste kalma süreleri (Giriş -> Çıkış süresi).
  - **Davet:** Sunucuya giren kişiyi kimin davet ettiği.
  - **Komut:** Kimin, hangi kanalda, hangi komutu kullandığı.
  - **Whitelist:** Başvuru onay/ret durumları.

### 🛡️ Güvenlik ve Moderasyon
- **Guard Sistemi:** Rol, kanal, sunucu ve bot korumaları.
- **Whitelist:** Güvenli kullanıcılar için özel izin sistemi.
- **Ceza Sistemi:** Jail, Mute, Ban, Warn komutları.
- **Reklam/Küfür Engel:** Gelişmiş filtreleme.

### 🎫 Ticket ve Destek Sistemi
- **Menülü Ticket:** Kullanıcıların belirli kategorilerde (Destek, Şikayet vb.) talep açmasını sağlar.
- **Oto-Transcript:** Ticket kapatıldığında konuşma geçmişi otomatik olarak loglanır.

### 👥 Ekip ve Kayıt Yönetimi
- **Ekip Sistemi:** `/ekipekle`, `/ekipliste` gibi komutlarla sunucu içi ekipleri yönetin.
- **Kayıt:** Cinsiyet seçimli veya butonlu kayıt sistemi.

## 🚀 Kurulum

1. **Gereksinimler:** 
   - Node.js (v16.9.0 veya üstü)
   - Git

2. **Projeyi İndirin:**
   ```bash
   git clone https://github.com/Anthrazit31/Miluwv-discord-bot.git
   cd Miluwv-discord-bot
   ```

3. **Paketleri Yükleyin:**
   ```bash
   npm install
   ```

4. **Yapılandırma (`config.js`):**
   - `config.js` dosyasını açın ve Bot Token, Mongo URI, Sunucu ID ve diğer ayarları doldurun.
   - **Log Kanalları:** İlgili logların çalışması için `config.logs.channels` kısmındaki kanal isimlerini veya webhook URL'lerini ayarlayın.

5. **Botu Başlatın:**
   ```bash
   node index.js
   ```

## ⚙️ Yapılandırma (Config)

`config.js` dosyası botun beynidir. İşte önemli kısımlar:

- **`tokens`**: Bot tokeni ve Mongo bağlantı adresi.
- **`guild`**: Sunucu ID ve tag ayarları.
- **`roles`**: Yetkili, üye, kayıtsız gibi rol ID'leri.
- **`logs`**: Log kanallarının isimleri.
  - *İpucu:* Log kanallarını manuel oluşturmak yerine `config.js`'e isim yazıp botu başlatırsanız (veya `/logkur` kullanırsanız) otomatik kurulabilir.
  - *Önemli:* Transcript sistemi için `transcript` log kanalını ayarlamayı unutmayın.

## 📜 Komutlar

Botun tüm komutları `/` (slash) entegrasyonuna sahiptir.

| Komut | Açıklama |
|-------|----------|
| `/transcript` | (Owner) Belirtilen kanalın HTML dökümünü alır. |
| `/clear` | Mesajları siler ve silinenlerin dökümünü loglar. |
| `/rolal` / `/rolver` | Kullanıcıdan rol alır/verir ve detaylı loglar. |
| `/jail` / `/ban` | Ceza işlemleri. |
| `/ticket` | Ticket menüsünü gönderir. |
| `/ekipekle` | Yeni bir ekip oluşturur. |
| `/bot-güncelle` | (Owner) GitHub üzerinden botu günceller. |

## 🛠️ Teknolojiler

- **Discord.js v14:** Modern Discord API etkileşimi.
- **Mongoose:** MongoDB veritabanı yönetimi.
- **Sharp:** Görsel sıkıştırma ve işleme.
- **Axios:** Güvenilir HTTP istekleri.
- **Moment:** Tarih ve saat formatlama.

---
*Geliştirici: Anthrazit*