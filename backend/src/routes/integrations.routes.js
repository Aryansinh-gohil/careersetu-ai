import express from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { OAuthConnection } from '../models/OAuthConnection.js';
import {
  buildGmailConnectUrl,
  exchangeCodeForGoogleTokens,
  fetchGoogleUserInfo,
  saveGmailConnection,
  verifySignedOAuthState,
} from '../integrations/google/googleOAuth.service.js';
import { env } from '../config/environment.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { UnauthorizedError, ValidationError } from '../utils/errors.js';

const router = express.Router();

router.get('/integrations', requireAuth, async (req, res, next) => {
  try {
    const connections = await OAuthConnection.find({ userId: req.user.id })
      .select('-encryptedAccessToken -encryptedRefreshToken')
      .lean();
    return sendSuccess(res, {
      connections,
      capabilities: env.capabilities,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/integrations/gmail/connect', requireAuth, (req, res, next) => {
  try {
    const url = buildGmailConnectUrl(req.user.id);
    return sendSuccess(res, { authorizationUrl: url });
  } catch (err) {
    return next(new ValidationError(err.message));
  }
});

router.get('/integrations/gmail/callback', async (req, res, next) => {
  try {
    const { code, state } = req.query;
    if (!code || !state) {
      throw new ValidationError('Missing OAuth code or state parameter');
    }
    const decoded = verifySignedOAuthState(String(state));
    if (decoded.purpose !== 'gmail_connect' || !decoded.userId) {
      throw new UnauthorizedError('Invalid Gmail OAuth state');
    }

    const tokens = await exchangeCodeForGoogleTokens(String(code), env.GOOGLE_GMAIL_REDIRECT_URI);
    const info = await fetchGoogleUserInfo(tokens.access_token);

    await saveGmailConnection({
      userId: decoded.userId,
      tokens,
      email: info.email,
      providerAccountId: info.sub,
    });

    return res.redirect(`${env.CLIENT_URL}/settings?gmail=connected`);
  } catch (err) {
    return next(err);
  }
});

router.get('/integrations/gmail/status', requireAuth, async (req, res, next) => {
  try {
    const conn = await OAuthConnection.findOne({ userId: req.user.id, provider: 'gmail' })
      .select('-encryptedAccessToken -encryptedRefreshToken')
      .lean();
    return sendSuccess(res, {
      enabled: env.capabilities.gmailConfigured,
      connected: Boolean(conn && conn.status === 'CONNECTED'),
      status: conn?.status || 'DISCONNECTED',
      email: conn?.email || null,
      lastVerifiedAt: conn?.lastVerifiedAt || null,
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/integrations/gmail/disconnect', requireAuth, async (req, res, next) => {
  try {
    await OAuthConnection.findOneAndUpdate(
      { userId: req.user.id, provider: 'gmail' },
      {
        $set: {
          status: 'DISCONNECTED',
          encryptedAccessToken: null,
          encryptedRefreshToken: null,
        },
      }
    );
    return sendSuccess(res, {}, 'Gmail disconnected successfully');
  } catch (err) {
    return next(err);
  }
});

export default router;
