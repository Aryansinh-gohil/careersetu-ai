import express from 'express';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import { registerSchema, loginSchema } from '@careersetu/shared';
import { User } from '../models/User.js';
import { UserProfile } from '../models/UserProfile.js';
import { UserPreferences } from '../models/UserPreferences.js';
import { Session } from '../models/Session.js';
import { AuditLog } from '../models/AuditLog.js';
import {
  requireAuth,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../middleware/auth.middleware.js';
import { authRateLimiter } from '../middleware/security.middleware.js';
import {
  buildGoogleLoginUrl,
  exchangeCodeForGoogleTokens,
  fetchGoogleUserInfo,
  verifySignedOAuthState,
} from '../integrations/google/googleOAuth.service.js';
import { env } from '../config/environment.js';
import { randomToken, sha256 } from '../utils/crypto.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { ConflictError, UnauthorizedError, ValidationError } from '../utils/errors.js';

const router = express.Router();

function setAuthCookies(res, accessToken, refreshToken) {
  const baseOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    path: '/',
  };
  res.cookie('accessToken', accessToken, { ...baseOptions, maxAge: 15 * 60 * 1000 });
  res.cookie('refreshToken', refreshToken, { ...baseOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
}

async function createSessionTokens(user, req, existingFamilyId = null) {
  const familyId = existingFamilyId || randomToken(16);
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user, familyId);
  await Session.create({
    userId: user._id,
    refreshTokenHash: sha256(refreshToken),
    familyId,
    userAgent: req.headers['user-agent'] || '',
    ipAddress: req.ip || '',
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  return { accessToken, refreshToken };
}

router.post('/register', authRateLimiter, async (req, res, next) => {
  try {
    const parsed = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: parsed.email });
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(parsed.password, 10);
    const user = await User.create({
      name: parsed.name,
      email: parsed.email,
      passwordHash,
      lastLoginAt: new Date(),
    });

    await Promise.all([
      UserProfile.create({
        userId: user._id,
        fullName: parsed.name,
        preferredLanguage: parsed.preferredLanguage,
      }),
      UserPreferences.create({ userId: user._id }),
    ]);

    const { accessToken, refreshToken } = await createSessionTokens(user, req);
    setAuthCookies(res, accessToken, refreshToken);

    await AuditLog.create({
      userId: user._id,
      action: 'USER_REGISTERED',
      resourceType: 'User',
      resourceId: String(user._id),
      ipAddress: req.ip || '',
    });

    return sendSuccess(
      res,
      {
        user: { id: user._id, name: user.name, email: user.email, role: user.role },
        accessToken,
        refreshToken,
      },
      'Account created successfully',
      201
    );
  } catch (err) {
    return next(err);
  }
});

router.post('/login', authRateLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const user = await User.findOne({ email: parsed.email });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const valid = await bcrypt.compare(parsed.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    user.lastLoginAt = new Date();
    await user.save();

    const { accessToken, refreshToken } = await createSessionTokens(user, req);
    setAuthCookies(res, accessToken, refreshToken);

    return sendSuccess(res, {
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const token = req.body?.refreshToken || req.cookies?.refreshToken;
    if (!token) throw new UnauthorizedError('Refresh token missing');

    const decoded = verifyRefreshToken(token);
    const tokenHash = sha256(token);
    const session = await Session.findOne({ refreshTokenHash: tokenHash });

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      // Reuse detection: revoke entire family if a revoked token is presented
      if (session?.familyId) {
        await Session.updateMany({ familyId: session.familyId }, { $set: { revokedAt: new Date() } });
      }
      throw new UnauthorizedError('Refresh session is invalid or expired');
    }

    session.revokedAt = new Date();
    await session.save();

    const user = await User.findById(decoded.sub);
    if (!user) throw new UnauthorizedError('User not found');

    const { accessToken, refreshToken } = await createSessionTokens(user, req, session.familyId);
    setAuthCookies(res, accessToken, refreshToken);

    return sendSuccess(res, { accessToken, refreshToken }, 'Session refreshed');
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const token = req.body?.refreshToken || req.cookies?.refreshToken;
    if (token) {
      await Session.updateOne(
        { refreshTokenHash: sha256(token) },
        { $set: { revokedAt: new Date() } }
      );
    }
    res.clearCookie('accessToken');
    res.clearCookie('refreshToken');
    return sendSuccess(res, {}, 'Logged out successfully');
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const [user, profile, preferences] = await Promise.all([
      User.findById(req.user.id).select('-passwordHash -passwordResetTokenHash').lean(),
      UserProfile.findOne({ userId: req.user.id }).lean(),
      UserPreferences.findOne({ userId: req.user.id }).lean(),
    ]);
    if (!user) throw new UnauthorizedError('User account not found');
    return sendSuccess(res, { user, profile, preferences, capabilities: env.capabilities });
  } catch (err) {
    return next(err);
  }
});

router.get('/google', (_req, res, next) => {
  try {
    if (!env.capabilities.googleOAuthConfigured) {
      throw new ValidationError('Google Sign-In is not configured (missing GOOGLE_CLIENT_ID/SECRET).');
    }
    return res.redirect(buildGoogleLoginUrl());
  } catch (err) {
    return next(err);
  }
});

router.get('/google/callback', async (req, res, next) => {
  try {
    const { code, state } = req.query;
    if (!code || !state) throw new ValidationError('Missing Google OAuth code or state');

    const decodedState = verifySignedOAuthState(String(state));
    if (decodedState.purpose !== 'google_login') {
      throw new UnauthorizedError('Invalid OAuth login state');
    }

    const tokens = await exchangeCodeForGoogleTokens(String(code), env.GOOGLE_LOGIN_REDIRECT_URI);
    const info = await fetchGoogleUserInfo(tokens.access_token);

    let user = await User.findOne({ email: info.email.toLowerCase() });
    if (!user) {
      user = await User.create({
        name: info.name || info.email.split('@')[0],
        email: info.email.toLowerCase(),
        googleId: info.sub,
        avatarUrl: info.picture || null,
        isEmailVerified: Boolean(info.email_verified),
        lastLoginAt: new Date(),
      });
      await Promise.all([
        UserProfile.create({ userId: user._id, fullName: user.name }),
        UserPreferences.create({ userId: user._id }),
      ]);
    } else {
      user.googleId = user.googleId || info.sub;
      user.lastLoginAt = new Date();
      await user.save();
    }

    const { accessToken, refreshToken } = await createSessionTokens(user, req);
    setAuthCookies(res, accessToken, refreshToken);
    return res.redirect(`${env.CLIENT_URL}/`);
  } catch (err) {
    return next(err);
  }
});

router.post('/forgot-password', authRateLimiter, async (req, res, next) => {
  try {
    const schema = z.object({ email: z.string().trim().email().toLowerCase() });
    const { email } = schema.parse(req.body);
    const user = await User.findOne({ email });

    if (user && process.env.SMTP_HOST) {
      const rawToken = randomToken(32);
      user.passwordResetTokenHash = sha256(rawToken);
      user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await user.save();

      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
      });

      const resetUrl = `${env.CLIENT_URL}/reset-password?token=${rawToken}`;
      await transporter.sendMail({
        from: process.env.SMTP_FROM || 'no-reply@careersetu.ai',
        to: user.email,
        subject: 'CareerSetu AI Password Reset',
        text: `Use this one-time link within 30 minutes to reset your password: ${resetUrl}`,
      });
    }

    // Account enumeration protection: always return identical generic confirmation
    return sendSuccess(
      res,
      { smtpConfigured: Boolean(process.env.SMTP_HOST) },
      'If an account exists for that email and SMTP is configured, a password reset link has been sent.'
    );
  } catch (err) {
    return next(err);
  }
});

router.post('/reset-password', authRateLimiter, async (req, res, next) => {
  try {
    const schema = z.object({
      token: z.string().trim().min(20),
      password: z.string().min(8).max(128),
    });
    const parsed = schema.parse(req.body);
    const tokenHash = sha256(parsed.token);

    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    });
    if (!user) {
      throw new UnauthorizedError('Invalid or expired password reset token');
    }

    user.passwordHash = await bcrypt.hash(parsed.password, 10);
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;
    await user.save();

    // Revoke all existing refresh sessions on password reset
    await Session.updateMany({ userId: user._id }, { $set: { revokedAt: new Date() } });

    return sendSuccess(res, {}, 'Password updated and existing sessions revoked');
  } catch (err) {
    return next(err);
  }
});

export default router;
