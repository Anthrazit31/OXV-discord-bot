const mongoose = require('mongoose');

const backupSchema = new mongoose.Schema({
    guildId: { type: String, required: true },
    botId: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    type: { type: String, enum: ['auto', 'manual', 'persistent'], default: 'auto' },
    data: {
        roles: [{
            id: String,
            name: String,
            color: Number,
            hoist: Boolean,
            permissions: String,
            position: Number,
            mentionable: Boolean
        }],
        channels: [{
            id: String,
            name: String,
            type: { type: Number },
            parentId: String,
            permissionOverwrites: [{
                id: String,
                type: { type: Number },
                allow: String,
                deny: String
            }],
            rateLimitPerUser: Number,
            topic: String,
            position: Number
        }],
        members: [{ // Önemli rollerin yedeği için
            id: String,
            roles: [String]
        }]
    }
});

module.exports = mongoose.model('Backup', backupSchema);
