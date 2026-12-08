import mongoose from 'mongoose';

const oauthConnectionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    provider: {
      type: String,
      enum: ['google_login', 'gmail', 'google_calendar', 'telegram'],
      required: true,
    },
    providerAccountId: { type: String, default: null },
    email: { type: String, default: null },
    username: { type: String, default: null },
    scopes: [{ type: String }],
    encryptedAccessToken: { type: String, default: null },
    encryptedRefreshToken: { type: String, default: null },
    accessTokenExpiresAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ['CONNECTED', 'EXPIRED', 'REVOKED', 'NEEDS_REAUTHORIZATION', 'DISCONNECTED'],
      default: 'CONNECTED',
    },
    lastVerifiedAt: { type: Date, default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

oauthConnectionSchema.index({ userId: 1, provider: 1 }, { unique: true });

export const OAuthConnection = mongoose.model('OAuthConnection', oauthConnectionSchema);
