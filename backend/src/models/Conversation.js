import mongoose from 'mongoose';
import { CHAT_MODES } from '@careersetu/shared';

const conversationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, default: 'New Career Chat', trim: true },
    pinned: { type: Boolean, default: false },
    archived: { type: Boolean, default: false },
    summary: { type: String, default: '' },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    defaultMode: { type: String, enum: Object.values(CHAT_MODES), default: CHAT_MODES.AUTO },
  },
  { timestamps: true }
);

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    content: { type: String, required: true },
    mode: { type: String, default: CHAT_MODES.AUTO },
    intent: { type: String, default: null },
    structuredCards: [{ type: mongoose.Schema.Types.Mixed }],
    citations: [
      {
        title: String,
        url: String,
        sourceName: String,
        verifiedAt: Date,
      },
    ],
    followUpSuggestions: [{ type: String }],
    toolsUsed: [{ type: String }],
    modelUsed: { type: String, default: null },
    aborted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Conversation = mongoose.model('Conversation', conversationSchema);
export const Message = mongoose.model('Message', messageSchema);
