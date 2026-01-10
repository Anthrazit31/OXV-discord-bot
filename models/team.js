const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema({
    guildId: { type: String, required: true },
    teamName: { type: String, required: true },
    channelId: { type: String, required: true },
    roleId: { type: String }, // Ekip rolü ID
    createdBy: { type: String, required: true },
    members: [{ type: String }], // Üye ID listesi
    createdAt: { type: Date, default: Date.now }
});

// Aynı sunucuda aynı isimde iki ekip olmasın
teamSchema.index({ guildId: 1, teamName: 1 }, { unique: true });

module.exports = mongoose.model('Team', teamSchema);
