const mongoose = require('mongoose');

const punishmentTimerSchema = new mongoose.Schema({
    guildId: { type: String, required: true },
    userId: { type: String, required: true },
    type: { type: String, enum: ['wl_ceza'], required: true },
    startTime: { type: Date, default: Date.now },
    endTime: { type: Date, required: true },
    rolesRemoved: [{ type: String }], // Ceza sırasında alınan roller (Karakter-onay vb.)
    active: { type: Boolean, default: true },
    punishmentId: { type: String }
});

module.exports = mongoose.model('PunishmentTimer', punishmentTimerSchema);
