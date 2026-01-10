const mongoose = require('mongoose');

const logConfigSchema = new mongoose.Schema({
    guildId: { type: String, required: true, unique: true },
    webhookUrl: { type: String, default: null }
});

module.exports = mongoose.model('LogConfig', logConfigSchema);
