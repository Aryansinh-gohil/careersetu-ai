import mongoose from 'mongoose';
import { NOTIFICATION_CATEGORIES } from '@careersetu/shared';

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: { type: String, enum: NOTIFICATION_CATEGORIES, required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    link: { type: String, default: null },
    dedupeKey: { type: String, required: true },
    readAt: { type: Date, default: null },
    deliveredChannels: [{ type: String }],
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, dedupeKey: 1 }, { unique: true });
notificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });

const notificationPreferenceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    enabledCategories: { type: [String], default: NOTIFICATION_CATEGORIES },
    channels: {
      inApp: { type: Boolean, default: true },
      telegram: { type: Boolean, default: false },
      email: { type: Boolean, default: false },
    },
    dailyDigestEnabled: { type: Boolean, default: true },
    immediateAlertsEnabled: { type: Boolean, default: true },
    quietHours: {
      enabled: { type: Boolean, default: false },
      start: { type: String, default: '22:00' },
      end: { type: String, default: '07:00' },
    },
    reminderDaysBeforeDeadline: { type: Number, default: 3 },
  },
  { timestamps: true }
);

export const Notification = mongoose.model('Notification', notificationSchema);
export const NotificationPreference = mongoose.model(
  'NotificationPreference',
  notificationPreferenceSchema
);
