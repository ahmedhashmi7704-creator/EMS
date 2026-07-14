

const mongoose = require('mongoose');


const conversationSchema = new mongoose.Schema({
  type:        { type: String, enum: ['direct', 'group'], default: 'direct' },
  name:        { type: String, trim: true },          // groups only
  description: { type: String, trim: true },          // groups only
  avatar:      { type: String, default: '' },          // groups only – base64 or URL

  participants: [{
    userId:   { type: mongoose.Schema.Types.ObjectId, required: true },
    userType: { type: String, enum: ['admin', 'employee'], required: true },
    joinedAt: { type: Date, default: Date.now },
    // per-participant: when did they last read this conversation?
    lastRead: { type: Date, default: null },
    // soft-leave: participant hides the conversation from their list
    hidden:   { type: Boolean, default: false },
  }],

  createdBy:     { type: mongoose.Schema.Types.ObjectId, required: true },
  createdByType: { type: String, enum: ['admin', 'employee'], required: true },

  lastMessage: {
    text:      { type: String, default: '' },
    senderId:  mongoose.Schema.Types.ObjectId,
    senderName:{ type: String, default: '' },
    sentAt:    { type: Date, default: null },
    type:      { type: String, default: 'text' },   // 'text'|'image'|'file'
  },

  lastActivity: { type: Date, default: Date.now, index: true },
  isArchived:   { type: Boolean, default: false },
}, { timestamps: true });

conversationSchema.index({ 'participants.userId': 1, lastActivity: -1 });

/* ── Message ─────────────────────────────────────────────────────────────── */
const messageSchema = new mongoose.Schema({
  conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },

  senderType:  { type: String, enum: ['admin', 'employee'], required: true },
  senderId:    { type: mongoose.Schema.Types.ObjectId, required: true },
  senderModel: { type: String, enum: ['Admin', 'Employee'], required: true }, // for dynamic populate

  // Content
  text:      { type: String, trim: true, maxlength: 8000, default: '' },
  type:      { type: String, enum: ['text', 'image', 'file'], default: 'text' },

  // File / image attachment
  attachment: {
    filename:    { type: String, default: '' },
    originalName:{ type: String, default: '' },
    mimeType:    { type: String, default: '' },
    size:        { type: Number, default: 0 },    // bytes
    data:        { type: String, default: '' },   // base64 — for files ≤ 8 MB
    url:         { type: String, default: '' },   // alias/thumbnail URL if needed
  },

  // Edit history
  edited:    { type: Boolean, default: false },
  editedAt:  { type: Date,    default: null  },
  editHistory:[{ text: String, editedAt: Date }],

  // Soft delete (per-user or global)
  deleted:   { type: Boolean, default: false },
  deletedAt: { type: Date,    default: null  },
  deletedFor:[{ type: mongoose.Schema.Types.ObjectId }], // userId list for "delete for me"

  // Read receipts — array of { userId, readAt }
  readBy: [{
    userId:   { type: mongoose.Schema.Types.ObjectId, required: true },
    userType: { type: String, enum: ['admin', 'employee'] },
    readAt:   { type: Date, default: Date.now },
  }],

  // Reply-to threading (optional)
  replyTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', default: null },
}, { timestamps: true });

messageSchema.index({ conversation: 1, createdAt: -1 });

const Conversation = mongoose.model('Conversation', conversationSchema);
const Message      = mongoose.model('Message',      messageSchema);

module.exports = { Conversation, Message };
