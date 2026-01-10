const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema({
    guildId: { type: String, required: true },
    userId: { type: String, required: true },
    channelId: { type: String, required: true },
    ticketId: { type: String, unique: true, required: true }, // camelCase ID
    status: { type: String, default: 'active' },
    type: { type: String, required: true },
    date: { type: Date, default: Date.now },
    closedBy: { type: String },
    closeReason: { type: String },
    claimedBy: { type: String } // Ticketı devralan yetkili ID'si
});

module.exports = mongoose.model('Ticket', ticketSchema);
