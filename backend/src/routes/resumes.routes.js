import express from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/auth.middleware.js';
import { Resume } from '../models/Resume.js';
import { ItJob } from '../models/ItJob.js';
import {
  analyzeResumeRecord,
  compareResumeToJob,
  createResumeFromUpload,
} from '../services/resume.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { NotFoundError, ValidationError } from '../utils/errors.js';

const router = express.Router();
router.use('/resumes', requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== 'application/pdf' && !file.originalname.toLowerCase().endsWith('.pdf')) {
      return cb(new ValidationError('Only PDF resume uploads are permitted'));
    }
    return cb(null, true);
  },
});

router.post('/resumes', upload.single('resume'), async (req, res, next) => {
  try {
    if (!req.file) {
      throw new ValidationError('Resume PDF file is required under field "resume"');
    }
    const resume = await createResumeFromUpload({
      userId: req.user.id,
      file: req.file,
      title: req.body?.title,
      category: req.body?.category,
    });
    return sendSuccess(res, { resume }, 'Resume uploaded and parsed', 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/resumes', async (req, res, next) => {
  try {
    const resumes = await Resume.find({ userId: req.user.id }).sort({ isDefault: -1, createdAt: -1 }).lean();
    return sendSuccess(res, { resumes });
  } catch (err) {
    return next(err);
  }
});

router.get('/resumes/:id', async (req, res, next) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!resume) throw new NotFoundError('Resume not found');
    return sendSuccess(res, { resume });
  } catch (err) {
    return next(err);
  }
});

router.post('/resumes/:id/analyze', async (req, res, next) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, userId: req.user.id });
    if (!resume) throw new NotFoundError('Resume not found');
    const updated = await analyzeResumeRecord(resume, req.user.id);
    return sendSuccess(res, { resume: updated });
  } catch (err) {
    return next(err);
  }
});

router.post('/resumes/:id/match', async (req, res, next) => {
  try {
    const [resume, job] = await Promise.all([
      Resume.findOne({ _id: req.params.id, userId: req.user.id }).lean(),
      ItJob.findById(req.body?.jobId).lean(),
    ]);
    if (!resume) throw new NotFoundError('Resume not found');
    if (!job) throw new NotFoundError('IT job not found');
    return sendSuccess(res, { comparison: compareResumeToJob(resume, job) });
  } catch (err) {
    return next(err);
  }
});

router.post('/resumes/:id/set-default', async (req, res, next) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, userId: req.user.id });
    if (!resume) throw new NotFoundError('Resume not found');
    await Resume.updateMany({ userId: req.user.id }, { $set: { isDefault: false } });
    resume.isDefault = true;
    await resume.save();
    return sendSuccess(res, { resume });
  } catch (err) {
    return next(err);
  }
});

router.delete('/resumes/:id', async (req, res, next) => {
  try {
    const deleted = await Resume.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!deleted) throw new NotFoundError('Resume not found');
    return sendSuccess(res, {}, 'Resume deleted');
  } catch (err) {
    return next(err);
  }
});

export default router;
