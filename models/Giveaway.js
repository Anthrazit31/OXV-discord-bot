const mongoose = require('mongoose');

const giveawaySchema = new mongoose.Schema({
    guildId: { type: String, required: true },
    channelId: { type: String, required: true },
    messageId: { type: String, required: true },
    hostId: { type: String, required: true },
    prize: { type: String, required: true },
    winnerCount: { type: Number, default: 1 },
    endAt: { type: Date, required: true },
    ended: { type: Boolean, default: false },
    participants: { type: [String], default: [] }, // Array of User IDs
    winners: { type: [String], default: [] }
});

module.exports = mongoose.model('Giveaway', giveawaySchema);
