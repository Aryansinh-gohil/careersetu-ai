import jwt from 'jsonwebtoken';
import { env } from '../config/environment.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';
import { randomToken } from '../utils/crypto.js';

export function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      role: user.role || 'user',
      jti: randomToken(8),
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN }
  );
}

export function signRefreshToken(user, familyId) {
  return jwt.sign(
    {
      sub: String(user._id),
      familyId,
      type: 'refresh',
      jti: randomToken(16),
    },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN }
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET);
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, env.JWT_REFRESH_SECRET);
}

export function requireAuth(req, _res, next) {
  try {
    let token = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else if (req.cookies?.accessToken) {
      token = req.cookies.accessToken;
    }

    if (!token) {
      return next(new UnauthorizedError('Authentication token missing'));
    }

    const decoded = verifyAccessToken(token);
    req.user = {
      id: decoded.sub,
      email: decoded.email,
      role: decoded.role || 'user',
    };
    return next();
  } catch {
    return next(new UnauthorizedError('Invalid or expired access token'));
  }
}

export function requireAdmin(req, _res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return next(new ForbiddenError('Administrator privileges required'));
  }
  return next();
}

export function requireCronAuth(req, _res, next) {
  const headerSecret = req.headers['x-cron-secret'] || req.headers.authorization?.replace('Bearer ', '');
  if (!headerSecret || headerSecret !== env.CRON_SECRET) {
    return next(new UnauthorizedError('Invalid cron authorization secret'));
  }
  return next();
}
