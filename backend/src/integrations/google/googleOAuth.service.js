import axios from 'axios';
import jwt from 'jsonwebtoken';
import { env } from '../../config/environment.js';
import { OAuthConnection } from '../../models/OAuthConnection.js';
import { decryptSecret, encryptSecret, randomToken } from '../../utils/crypto.js';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';

export function createSignedOAuthState(payload) {
  return jwt.sign(
    {
      ...payload,
      nonce: randomToken(16),
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '10m' }
  );
}

export function verifySignedOAuthState(stateToken) {
  return jwt.verify(stateToken, env.JWT_ACCESS_SECRET);
}

export function buildGoogleLoginUrl() {
  if (!env.capabilities.googleOAuthConfigured) {
    throw new Error('Google OAuth credentials are not configured');
  }
  const state = createSignedOAuthState({ purpose: 'google_login' });
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: env.GOOGLE_LOGIN_REDIRECT_URI,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export function buildGmailConnectUrl(userId) {
  if (!env.capabilities.gmailConfigured) {
    throw new Error('Gmail integration is disabled or Google OAuth credentials are missing');
  }
  const state = createSignedOAuthState({ purpose: 'gmail_connect', userId: String(userId) });
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: env.GOOGLE_GMAIL_REDIRECT_URI,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/gmail.send openid email',
    access_type: 'offline',
    prompt: 'consent',
    state,
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export async function exchangeCodeForGoogleTokens(code, redirectUri) {
  const res = await axios.post(
    GOOGLE_TOKEN_URL,
    new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }).toString(),
    { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 10000 }
  );
  return res.data;
}

export async function fetchGoogleUserInfo(accessToken) {
  const res = await axios.get(GOOGLE_USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
    timeout: 10000,
  });
  return res.data;
}

export async function saveGmailConnection({ userId, tokens, email, providerAccountId }) {
  const update = {
    userId,
    provider: 'gmail',
    providerAccountId: providerAccountId || null,
    email: email || null,
    scopes: ['https://www.googleapis.com/auth/gmail.send'],
    encryptedAccessToken: tokens.access_token ? encryptSecret(tokens.access_token) : null,
    accessTokenExpiresAt: tokens.expires_in
      ? new Date(Date.now() + tokens.expires_in * 1000)
      : null,
    status: 'CONNECTED',
    lastVerifiedAt: new Date(),
  };

  if (tokens.refresh_token) {
    update.encryptedRefreshToken = encryptSecret(tokens.refresh_token);
  }

  return OAuthConnection.findOneAndUpdate(
    { userId, provider: 'gmail' },
    { $set: update },
    { upsert: true, new: true }
  );
}

export async function getValidGmailAccessToken(userId) {
  const conn = await OAuthConnection.findOne({ userId, provider: 'gmail' });
  if (!conn || conn.status === 'DISCONNECTED' || conn.status === 'REVOKED') {
    throw new Error('Gmail is not connected for this user');
  }

  const notExpired =
    conn.encryptedAccessToken &&
    conn.accessTokenExpiresAt &&
    conn.accessTokenExpiresAt.getTime() > Date.now() + 60 * 1000;

  if (notExpired) {
    return { accessToken: decryptSecret(conn.encryptedAccessToken), connection: conn };
  }

  if (!conn.encryptedRefreshToken) {
    conn.status = 'NEEDS_REAUTHORIZATION';
    await conn.save();
    throw new Error('Gmail refresh token missing. Please reconnect Gmail.');
  }

  const refreshToken = decryptSecret(conn.encryptedRefreshToken);
  try {
    const res = await axios.post(
      GOOGLE_TOKEN_URL,
      new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }).toString(),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 10000 }
    );

    conn.encryptedAccessToken = encryptSecret(res.data.access_token);
    conn.accessTokenExpiresAt = new Date(Date.now() + (res.data.expires_in || 3600) * 1000);
    conn.status = 'CONNECTED';
    conn.lastVerifiedAt = new Date();
    await conn.save();

    return { accessToken: res.data.access_token, connection: conn };
  } catch (err) {
    conn.status = 'NEEDS_REAUTHORIZATION';
    await conn.save();
    throw new Error(`Gmail token refresh failed (${err.message}). Please reconnect Gmail.`);
  }
}
