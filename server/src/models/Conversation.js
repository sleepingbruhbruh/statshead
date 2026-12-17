const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    // Optional visualizations built from tool results (see tools/index.js).
    table: { type: mongoose.Schema.Types.Mixed, default: undefined },
    chart: { type: mongoose.Schema.Types.Mixed, default: undefined },
    lastUpdated: { type: Date, default: undefined },
  },
  { _id: false, timestamps: { createdAt: true, updatedAt: false } }
);

// Owned by a signed-in user or, without an account, by a guest id.
const conversationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    guestId: { type: String, index: true },
    title: { type: String, default: 'New conversation', maxlength: 120 },
    messages: { type: [messageSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Conversation', conversationSchema);
