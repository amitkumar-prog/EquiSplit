
const mongoose = require("mongoose");

const participantSchema = new mongoose.Schema({
    index: {
        type: Number,
        required: true
    },
    name: {
        type: String,
        required: true
    },
    amount: {
        type: Number,
        required: true
    },
    paid: {
        type: Boolean,
        default: false
    }
});

const billSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true
    },
    totalAmount: {
        type: Number,
        required: true
    },
    currency: {
        type: String,
        default: "INR"
    },
    participants: [participantSchema]
}, {
    timestamps: true
});

module.exports = mongoose.model("Bill", billSchema);
