import express from 'express';
import { profileUpdateSchema, preferencesUpdateSchema } from '@careersetu/shared';
import { requireAuth } from '../middleware/auth.middleware.js';
import { User } from '../models/User.js';
import { UserProfile } from '../models/UserProfile.js';
import { UserPreferences } from '../models/UserPreferences.js';
import { Session } from '../models/Session.js';
import { OAuthConnection } from '../models/OAuthConnection.js';
import { AiMemory } from '../models/AiMemory.js';
import { Application, ApprovalRequest } from '../models/Application.js';
import { Resume } from '../models/Resume.js';
import { JobMatch } from '../models/JobMatch.js';
import { Conversation, Message } from '../models/Conversation.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = express.Router();
router.use(['/profile', '/account'], requireAuth);

router.get('/profile', async (req, res, next) => {
  try {
    const profile = await UserProfile.findOne({ userId: req.user.id }).lean();
    return sendSuccess(res, { profile });
  } catch (err) {
    return next(err);
  }
});

router.patch('/profile', async (req, res, next) => {
  try {
    const parsed = profileUpdateSchema.parse(req.body);
    const existing = await UserProfile.findOne({ userId: req.user.id });
    if (!existing) {
      const created = await UserProfile.create({ userId: req.user.id, ...parsed });
      return sendSuccess(res, { profile: created }, 'Profile created');
    }

    if (parsed.fullName !== undefined) existing.fullName = parsed.fullName;
    if (parsed.city !== undefined) existing.city = parsed.city;
    if (parsed.state !== undefined) existing.state = parsed.state;
    if (parsed.preferredLanguage !== undefined) existing.preferredLanguage = parsed.preferredLanguage;
    if (parsed.phone !== undefined) existing.phone = parsed.phone;
    if (parsed.onboardingCompleted !== undefined) existing.onboardingCompleted = parsed.onboardingCompleted;

    if (parsed.education) {
      existing.education = { ...(existing.education?.toObject?.() || existing.education), ...parsed.education };
    }
    if (parsed.technical) {
      existing.technical = { ...(existing.technical?.toObject?.() || existing.technical), ...parsed.technical };
    }
    if (parsed.governmentEligibility) {
      existing.governmentEligibility = {
        ...(existing.governmentEligibility?.toObject?.() || existing.governmentEligibility),
        ...parsed.governmentEligibility,
      };
    }

    existing.profileVersion = (existing.profileVersion || 1) + 1;
    await existing.save();
    await JobMatch.deleteMany({ userId: req.user.id });

    return sendSuccess(res, { profile: existing }, 'Profile updated');
  } catch (err) {
    return next(err);
  }
});

router.get('/profile/preferences', async (req, res, next) => {
  try {
    const preferences = await UserPreferences.findOne({ userId: req.user.id }).lean();
    return sendSuccess(res, { preferences });
  } catch (err) {
    return next(err);
  }
});

router.patch('/profile/preferences', async (req, res, next) => {
  try {
    const parsed = preferencesUpdateSchema.parse(req.body);
    const preferences = await UserPreferences.findOneAndUpdate(
      { userId: req.user.id },
      { $set: parsed },
      { upsert: true, new: true }
    );
    await JobMatch.deleteMany({ userId: req.user.id });
    return sendSuccess(res, { preferences }, 'Preferences updated');
  } catch (err) {
    return next(err);
  }
});

router.delete('/account', async (req, res, next) => {
  try {
    const userId = req.user.id;
    await Promise.all([
      UserProfile.deleteMany({ userId }),
      UserPreferences.deleteMany({ userId }),
      Session.deleteMany({ userId }),
      OAuthConnection.deleteMany({ userId }),
      AiMemory.deleteMany({ userId }),
      Application.deleteMany({ userId }),
      ApprovalRequest.deleteMany({ userId }),
      Resume.deleteMany({ userId }),
      JobMatch.deleteMany({ userId }),
      Conversation.deleteMany({ userId }),
      Message.deleteMany({ userId }),
      User.findByIdAndDelete(userId),
    ]);
    res.clearCookie('accessToken');
    res.clearCookie('refreshToken');
    return sendSuccess(res, {}, 'Account and personal data deleted');
  } catch (err) {
    return next(err);
  }
});

export default router;
