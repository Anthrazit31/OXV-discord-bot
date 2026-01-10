const mongoose = require('mongoose');

const guardSchema = new mongoose.Schema({
    guildId: { type: String, required: true, unique: true },
    systemEnabled: { type: Boolean, default: true }, // TÜM SİSTEMİ KAPATIR/AÇAR

    // Alt Sistemler
    ticketSystem: { type: Boolean, default: true },
    moderationSystem: { type: Boolean, default: true },
    teamSystem: { type: Boolean, default: true },

    chatProtections: { type: Boolean, default: true }, // Sohbet korumaları (küfür, spam vs.)
    channelGuard: { type: Boolean, default: true }, // Varsayılan olarak açık
    roleGuard: { type: Boolean, default: true },
    banGuard: { type: Boolean, default: true }
});

module.exports = mongoose.model('Guard', guardSchema);
