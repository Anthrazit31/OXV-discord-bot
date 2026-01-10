const mongoose = require('mongoose');

const wordListSchema = new mongoose.Schema({
    word: { type: String, required: true },
    type: {
        type: String,
        required: true,
        enum: ['forbidden', 'exception']
    },
    addedAt: { type: Date, default: Date.now },
    addedBy: { type: String } // User ID finding the word
});

module.exports = mongoose.model('WordList', wordListSchema);
