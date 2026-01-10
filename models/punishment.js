const mongoose = require('mongoose');

const punishmentSchema = new mongoose.Schema({
    guildId: { type: String, required: true },

    // Cezayı alan kişi
    targetUserId: { type: String, required: true },
    targetUserTag: { type: String },

    // Cezayı veren yetkili
    staffUserId: { type: String, required: true },
    staffUserTag: { type: String },

    // Ceza detayları
    punishmentType: { type: String, required: true }, // FORCE_BAN, UYARI, KICK, vs
    reason: { type: String },

    // Tarih
    date: { type: Date, default: Date.now },

    // Ceza ID (Sıralı)
    punishmentId: { type: String, unique: true }
});

module.exports = mongoose.model('Punishment', punishmentSchema);
