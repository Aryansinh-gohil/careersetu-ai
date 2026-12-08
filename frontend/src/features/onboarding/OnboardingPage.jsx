import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, FileUp, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { GUJARAT_CITIES } from '@careersetu/shared';
import { apiClient, normalizeApiError } from '../../services/apiClient.js';
import { useAuthStore } from '../../stores/authStore.js';
import { Button } from '../../components/ui/Button.jsx';
import { Input, Select } from '../../components/ui/Input.jsx';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import { Badge } from '../../components/ui/Badge.jsx';

const SKILL_SUGGESTIONS = {
  languages: ['Java', 'JavaScript', 'TypeScript', 'Python', 'SQL', 'C++'],
  frameworks: ['Spring Boot', 'React', 'Node.js', 'Express.js', 'Next.js', 'Tailwind CSS'],
  databases: ['PostgreSQL', 'MongoDB', 'MySQL', 'Redis'],
  devops: ['Docker', 'Kubernetes', 'Linux', 'Git', 'CI/CD', 'AWS', 'Terraform'],
};

const STEPS = [
  'Personal',
  'Education',
  'Skills',
  'Preferences',
  'Government',
  'Resume',
  'Integrations',
  'Finish',
];

export default function OnboardingPage() {
  const navigate = useNavigate();
  const { user, profile, preferences, capabilities, setAuthSession } = useAuthStore();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    fullName: profile?.fullName || user?.name || '',
    city: profile?.city || 'Ahmedabad',
    state: profile?.state || 'Gujarat',
    preferredLanguage: profile?.preferredLanguage || 'en',

    highestCompletedQualification: profile?.education?.highestCompletedQualification || '12th HSC',
    currentlyPursuingQualification: profile?.education?.currentlyPursuingQualification || 'B.E. Computer Engineering',
    degree: profile?.education?.degree || 'B.E.',
    branch: profile?.education?.branch || 'Computer Engineering',
    college: profile?.education?.college || '',
    graduationYear: profile?.education?.graduationYear || 2027,
    completionStatus: profile?.education?.completionStatus || 'PURSUING',

    languages: profile?.technical?.languages || ['Java', 'JavaScript'],
    frameworks: profile?.technical?.frameworks || ['Spring Boot', 'React'],
    databases: profile?.technical?.databases || ['PostgreSQL', 'MongoDB'],
    devops: profile?.technical?.devops || ['Docker', 'Git', 'Linux'],
    experienceYears: profile?.technical?.experienceYears ?? 0,
    experienceLevel: profile?.technical?.experienceLevel || 'FRESHER',
    customSkill: '',

    preferredRoles: (preferences?.preferredRoles || ['Java Developer', 'Full Stack Developer']).join(', '),
    preferredCities: preferences?.preferredCities || ['Ahmedabad', 'Gandhinagar', 'Remote'],
    jobTypes: preferences?.jobTypes || ['INTERNSHIP', 'FULL_TIME'],
    workModes: preferences?.workModes || ['ONSITE', 'HYBRID', 'REMOTE'],
    careerGoals: (preferences?.careerGoals || ['Backend Software Engineer']).join(', '),

    governmentJobCategories: (preferences?.governmentJobCategories || ['Technical Recruitment']).join(', '),
    preferredBoards: (preferences?.preferredBoards || ['OJAS', 'GPSC', 'GSSSB']).join(', '),
    dateOfBirth: profile?.governmentEligibility?.dateOfBirth || '',
    category: profile?.governmentEligibility?.category || 'PREFER_NOT_TO_SAY',
  });

  const [uploadedResume, setUploadedResume] = useState(null);
  const [uploading, setUploading] = useState(false);

  const toggleArrayItem = (field, item) => {
    setForm((prev) => {
      const list = prev[field] || [];
      return {
        ...prev,
        [field]: list.includes(item) ? list.filter((x) => x !== item) : [...list, item],
      };
    });
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      toast.error('Please upload a PDF resume file');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('resume', file);
      fd.append('title', file.name.replace(/\.pdf$/i, ''));
      const res = await apiClient.post('/resumes', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const resume = res.data.data?.resume;
      setUploadedResume(resume);
      toast.success('Resume uploaded and skills extracted for your review');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setUploading(false);
    }
  };

  const persistProgress = async (markComplete = false) => {
    setSaving(true);
    try {
      const profilePayload = {
        fullName: form.fullName,
        city: form.city,
        state: form.state,
        preferredLanguage: form.preferredLanguage,
        onboardingCompleted: markComplete,
        education: {
          highestCompletedQualification: form.highestCompletedQualification,
          currentlyPursuingQualification: form.currentlyPursuingQualification,
          degree: form.degree,
          branch: form.branch,
          college: form.college,
          graduationYear: Number(form.graduationYear) || null,
          completionStatus: form.completionStatus,
        },
        technical: {
          languages: form.languages,
          frameworks: form.frameworks,
          databases: form.databases,
          devops: form.devops,
          experienceYears: Number(form.experienceYears) || 0,
          experienceLevel: form.experienceLevel,
        },
        governmentEligibility: {
          dateOfBirth: form.dateOfBirth || null,
          domicileState: form.state || 'Gujarat',
          category: form.category,
        },
      };

      const prefsPayload = {
        preferredRoles: form.preferredRoles
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        preferredCities: form.preferredCities,
        jobTypes: form.jobTypes,
        workModes: form.workModes,
        careerGoals: form.careerGoals
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        governmentJobCategories: form.governmentJobCategories
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        preferredBoards: form.preferredBoards
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };

      const [profRes, prefRes] = await Promise.all([
        apiClient.patch('/profile', profilePayload),
        apiClient.patch('/profile/preferences', prefsPayload),
      ]);

      setAuthSession({
        profile: profRes.data.data?.profile,
        preferences: prefRes.data.data?.preferences,
      });

      if (markComplete) {
        toast.success('Onboarding completed!');
        navigate('/app/chat');
      }
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const handleNext = async () => {
    await persistProgress(false);
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  return (
    <div className="min-h-screen bg-background text-ink py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-ink">Career Profile Setup</h1>
            <p className="text-xs text-ink-secondary mt-0.5">
              Step {step + 1} of {STEPS.length} — {STEPS[step]}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => persistProgress(true)} loading={saving}>
            Skip to Assistant
          </Button>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-8 gap-1.5" aria-label="Onboarding progress">
          {STEPS.map((label, idx) => (
            <div
              key={label}
              className={`h-1.5 rounded-full transition-colors ${
                idx <= step ? 'bg-accent' : 'bg-surface-elevated'
              }`}
              title={label}
            />
          ))}
        </div>

        <Card>
          <CardContent className="pt-6 space-y-4">
            {step === 0 && (
              <>
                <Input
                  label="Full Name"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  required
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="City"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                  />
                  <Input
                    label="State"
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                  />
                </div>
                <Select
                  label="Preferred Language"
                  value={form.preferredLanguage}
                  onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })}
                >
                  <option value="en">English</option>
                  <option value="gu">Gujarati</option>
                  <option value="hi">Hindi</option>
                </Select>
              </>
            )}

            {step === 1 && (
              <>
                <Select
                  label="Completion Status"
                  value={form.completionStatus}
                  onChange={(e) => setForm({ ...form, completionStatus: e.target.value })}
                >
                  <option value="PURSUING">Currently Pursuing</option>
                  <option value="COMPLETED">Completed</option>
                </Select>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Highest Completed Qualification"
                    value={form.highestCompletedQualification}
                    onChange={(e) =>
                      setForm({ ...form, highestCompletedQualification: e.target.value })
                    }
                    helperText="Important for deterministic government eligibility"
                  />
                  <Input
                    label="Currently Pursuing (if applicable)"
                    value={form.currentlyPursuingQualification}
                    onChange={(e) =>
                      setForm({ ...form, currentlyPursuingQualification: e.target.value })
                    }
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Input
                    label="Degree"
                    value={form.degree}
                    onChange={(e) => setForm({ ...form, degree: e.target.value })}
                  />
                  <Input
                    label="Branch"
                    value={form.branch}
                    onChange={(e) => setForm({ ...form, branch: e.target.value })}
                  />
                  <Input
                    label="Graduation Year"
                    type="number"
                    value={form.graduationYear}
                    onChange={(e) => setForm({ ...form, graduationYear: e.target.value })}
                  />
                </div>
                <Input
                  label="College / University"
                  value={form.college}
                  onChange={(e) => setForm({ ...form, college: e.target.value })}
                />
              </>
            )}

            {step === 2 && (
              <div className="space-y-4">
                {Object.entries(SKILL_SUGGESTIONS).map(([group, options]) => (
                  <div key={group} className="space-y-1.5">
                    <p className="text-xs font-medium capitalize text-ink-secondary">{group}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {options.map((skill) => {
                        const active = (form[group] || []).includes(skill);
                        return (
                          <button
                            key={skill}
                            type="button"
                            onClick={() => toggleArrayItem(group, skill)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                              active
                                ? 'border-accent bg-accent/15 text-accent'
                                : 'border-border bg-background text-ink-secondary hover:text-ink'
                            }`}
                          >
                            {skill}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className="flex gap-2 items-end">
                  <Input
                    label="Add Custom Skill"
                    placeholder="e.g., Microservices"
                    value={form.customSkill}
                    onChange={(e) => setForm({ ...form, customSkill: e.target.value })}
                  />
                  <Button
                    variant="secondary"
                    onClick={() => {
                      const val = form.customSkill.trim();
                      if (!val) return;
                      toggleArrayItem('frameworks', val);
                      setForm((f) => ({ ...f, customSkill: '' }));
                    }}
                  >
                    Add
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <Select
                    label="Experience Level"
                    value={form.experienceLevel}
                    onChange={(e) => setForm({ ...form, experienceLevel: e.target.value })}
                  >
                    <option value="FRESHER">Fresher (0 yrs)</option>
                    <option value="INTERN">Intern</option>
                    <option value="JUNIOR">Junior (1-2 yrs)</option>
                    <option value="MID">Mid-Level</option>
                  </Select>
                  <Input
                    label="Years of Experience"
                    type="number"
                    min="0"
                    value={form.experienceYears}
                    onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
                  />
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <Input
                  label="Preferred Roles (comma separated)"
                  value={form.preferredRoles}
                  onChange={(e) => setForm({ ...form, preferredRoles: e.target.value })}
                />
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-ink-secondary">Preferred Cities</p>
                  <div className="flex flex-wrap gap-1.5">
                    {GUJARAT_CITIES.map((city) => {
                      const active = form.preferredCities.includes(city);
                      return (
                        <button
                          key={city}
                          type="button"
                          onClick={() => toggleArrayItem('preferredCities', city)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                            active
                              ? 'border-accent bg-accent/15 text-accent'
                              : 'border-border bg-background text-ink-secondary'
                          }`}
                        >
                          {city}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <Input
                  label="Career Goals (comma separated)"
                  value={form.careerGoals}
                  onChange={(e) => setForm({ ...form, careerGoals: e.target.value })}
                />
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <p className="text-xs text-ink-secondary">
                  Optional fields for deterministic government recruitment eligibility checks. Never
                  shared in general AI chat prompts.
                </p>
                <Input
                  label="Preferred Recruitment Boards"
                  value={form.preferredBoards}
                  onChange={(e) => setForm({ ...form, preferredBoards: e.target.value })}
                />
                <Input
                  label="Government Job Categories"
                  value={form.governmentJobCategories}
                  onChange={(e) => setForm({ ...form, governmentJobCategories: e.target.value })}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Date of Birth (Optional)"
                    type="date"
                    value={form.dateOfBirth}
                    onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                  />
                  <Select
                    label="Category (Optional)"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                    <option value="GENERAL">General</option>
                    <option value="OBC">OBC</option>
                    <option value="SEBC">SEBC</option>
                    <option value="SC">SC</option>
                    <option value="ST">ST</option>
                    <option value="EWS">EWS</option>
                  </Select>
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="space-y-4">
                <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-background p-8 cursor-pointer hover:border-accent">
                  <FileUp className="h-7 w-7 text-accent mb-2" />
                  <span className="text-sm font-medium text-ink">
                    {uploading ? 'Uploading & extracting skills...' : 'Upload PDF Resume (Optional)'}
                  </span>
                  <span className="text-xs text-ink-muted mt-1">PDF up to 5MB</span>
                  <input
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    onChange={handleResumeUpload}
                    disabled={uploading}
                  />
                </label>

                {uploadedResume && (
                  <div className="rounded-lg border border-border bg-surface-elevated p-3 space-y-2">
                    <p className="text-xs font-medium text-ink">
                      Uploaded: {uploadedResume.fileName}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {(uploadedResume.parsedData?.skills || []).map((s) => (
                        <Badge key={s} variant="accent">{s}</Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {step === 6 && (
              <div className="space-y-3 text-sm">
                <div className="rounded-lg border border-border bg-background p-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-ink">Gmail Application Sending</p>
                    <p className="text-xs text-ink-secondary">
                      {capabilities?.gmailConfigured
                        ? 'Available in Settings → Integrations after setup.'
                        : 'Disabled on backend (missing Google OAuth credentials). You can still prepare drafts.'}
                    </p>
                  </div>
                  <Badge variant={capabilities?.gmailConfigured ? 'success' : 'warning'}>
                    {capabilities?.gmailConfigured ? 'Ready' : 'Not Configured'}
                  </Badge>
                </div>
                <div className="rounded-lg border border-border bg-background p-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-ink">Telegram Bot Alerts</p>
                    <p className="text-xs text-ink-secondary">
                      Link your Telegram account anytime in Settings → Integrations.
                    </p>
                  </div>
                  <Badge variant={capabilities?.telegramConfigured ? 'success' : 'neutral'}>
                    {capabilities?.telegramConfigured ? 'Available' : 'Optional'}
                  </Badge>
                </div>
              </div>
            )}

            {step === 7 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-accent">
                  <Sparkles className="h-5 w-5" />
                  <h2 className="text-base font-semibold text-ink">Your CareerSetu Profile is Ready</h2>
                </div>
                <p className="text-xs text-ink-secondary">
                  Summary: {form.fullName} · {form.city}, {form.state} · {form.degree} ({form.completionStatus})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[...form.languages, ...form.frameworks, ...form.devops].slice(0, 12).map((s) => (
                    <Badge key={s} variant="accent">{s}</Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Footer Controls */}
            <div className="pt-4 border-t border-border flex items-center justify-between">
              <Button
                variant="secondary"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={step === 0 || saving}
              >
                <ChevronLeft className="h-4 w-4" />
                Back
              </Button>

              {step < STEPS.length - 1 ? (
                <Button onClick={handleNext} loading={saving}>
                  Save & Continue
                  <ChevronRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button onClick={() => persistProgress(true)} loading={saving}>
                  <Check className="h-4 w-4" />
                  Open AI Assistant
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
