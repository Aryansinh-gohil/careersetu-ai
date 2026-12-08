import mongoose from 'mongoose';

const careerEventSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    category: {
      type: String,
      enum: [
        'GOVT_DEADLINE',
        'EXAM_DATE',
        'PHYSICAL_TEST',
        'ADMIT_CARD',
        'INTERVIEW',
        'ASSIGNMENT',
        'FOLLOW_UP',
        'LEARNING_TASK',
        'AGENT_REVIEW',
        'OTHER',
      ],
      default: 'OTHER',
    },
    startAt: { type: Date, required: true, index: true },
    endAt: { type: Date, default: null },
    allDay: { type: Boolean, default: false },
    completed: { type: Boolean, default: false },
    linkedJobId: { type: mongoose.Schema.Types.ObjectId, ref: 'ItJob', default: null },
    linkedGovernmentJobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GovernmentJob',
      default: null,
    },
    linkedApplicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', default: null },
    reminderMinutesBefore: { type: Number, default: 60 },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const CareerEvent = mongoose.model('CareerEvent', careerEventSchema);
