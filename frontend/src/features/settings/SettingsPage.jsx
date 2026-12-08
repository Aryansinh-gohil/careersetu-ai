import { useState } from 'react';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiClient, normalizeApiError } from '../../services/apiClient.js';
import { useAuthStore } from '../../stores/authStore.js';
import { useUiStore } from '../../stores/uiStore.js';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import { Input, Select } from '../../components/ui/Input.jsx';
import { ConfirmDialog } from '../../components/ui/Dialog.jsx';
import { PageHeader } from '../../components/shared/StatusHelpers.jsx';

const TABS = [
  { key: 'profile', label: 'Profile' },
  { key: 'preferences', label: 'Preferences' },
  { key: 'integrations', label: 'Integrations' },
  { key: 'ai', label: 'AI & Memory' },
  { key: 'security', label: 'Security' },
];

export default function SettingsPage() {
  const { section = 'profile' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { profile, preferences, capabilities, setAuthSession, clearAuthSession } = useAuthStore();
  const { theme, setTheme } = useUiStore();

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [city, setCity] = useState(profile?.city || '');
  const [stateVal, setStateVal] = useState(profile?.state || 'Gujarat');
  const [language, setLanguage] = useState(profile?.preferredLanguage || 'en');
  const [dob, setDob] = useState(profile?.governmentEligibility?.dateOfBirth || '');
  const [govCategory, setGovCategory] = useState(profile?.governmentEligibility?.category || 'PREFER_NOT_TO_SAY');
  const [saving, setSaving] = useState(false);
  const [tgLinkCode, setTgLinkCode] = useState(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const { data: integrationsData, refetch: refetchIntegrations } = useQuery({
    queryKey: ['integrations'],
    queryFn: async () => {
      const res = await apiClient.get('/integrations');
      return res.data.data;
    },
  });

  const { data: gmailStatus, refetch: refetchGmail } = useQuery({
    queryKey: ['gmail-status'],
    queryFn: async () => {
      const res = await apiClient.get('/integrations/gmail/status');
      return res.data.data;
    },
  });

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiClient.patch('/profile', {
        fullName,
        city,
        state: stateVal,
        preferredLanguage: language,
        governmentEligibility: {
          dateOfBirth: dob || null,
          category: govCategory,
        },
      });
      setAuthSession({ profile: res.data.data?.profile });
      toast.success('Profile updated');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const handleConnectGmail = async () => {
    try {
      const res = await apiClient.get('/integrations/gmail/connect');
      const url = res.data.data?.authorizationUrl;
      if (url) window.location.assign(url);
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const handleDisconnectGmail = async () => {
    try {
      await apiClient.delete('/integrations/gmail/disconnect');
      await refetchGmail();
      await refetchIntegrations();
      toast.success('Gmail disconnected');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const handleGenerateTelegramCode = async () => {
    try {
      const res = await apiClient.post('/integrations/telegram/link');
      setTgLinkCode(res.data.data);
      toast.success('Telegram linking code generated');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await apiClient.delete('/account');
      queryClient.clear();
      clearAuthSession();
      toast.success('Account deleted');
      navigate('/');
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <PageHeader title="Settings & Integrations" description="Manage your profile, preferences, external OAuth connections, and privacy." />

      <div className="flex flex-wrap gap-1.5 border-b border-border pb-3">
        {TABS.map((t) => (
          <NavLink
            key={t.key}
            to={`/app/settings/${t.key}`}
            className={({ isActive }) =>
              `rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                isActive || (section === 'profile' && t.key === 'profile')
                  ? 'bg-surface-elevated text-ink border border-border'
                  : 'text-ink-secondary hover:text-ink hover:bg-surface-hover'
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </div>

      {section === 'profile' && (
        <Card>
          <CardContent className="pt-5">
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <Input label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="City" value={city} onChange={(e) => setCity(e.target.value)} />
                <Input label="State" value={stateVal} onChange={(e) => setStateVal(e.target.value)} />
              </div>
              <Select label="Preferred Language" value={language} onChange={(e) => setLanguage(e.target.value)}>
                <option value="en">English</option>
                <option value="gu">Gujarati</option>
                <option value="hi">Hindi</option>
              </Select>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border-subtle">
                <Input label="Date of Birth (Govt Eligibility)" type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
                <Select label="Category (Govt Eligibility)" value={govCategory} onChange={(e) => setGovCategory(e.target.value)}>
                  <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                  <option value="GENERAL">General</option>
                  <option value="OBC">OBC</option>
                  <option value="SEBC">SEBC</option>
                  <option value="SC">SC</option>
                  <option value="ST">ST</option>
                  <option value="EWS">EWS</option>
                </Select>
              </div>
              <Button type="submit" loading={saving}>Save Profile</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {section === 'preferences' && (
        <Card>
          <CardContent className="pt-5 space-y-4">
            <Select label="Theme Preference" value={theme} onChange={(e) => setTheme(e.target.value)}>
              <option value="system">System Default</option>
              <option value="dark">Dark Mode</option>
              <option value="light">Light Mode</option>
            </Select>
            <p className="text-xs text-ink-secondary">
              Preferred roles: {(preferences?.preferredRoles || []).join(', ') || 'Not set'} · Preferred cities:{' '}
              {(preferences?.preferredCities || []).join(', ') || 'Not set'}
            </p>
            <Button variant="secondary" size="sm" onClick={() => navigate('/onboarding')}>
              Re-run Onboarding Wizard
            </Button>
          </CardContent>
        </Card>
      )}

      {section === 'integrations' && (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-ink">Gmail API (Send-Only)</h3>
                  <Badge
                    variant={
                      gmailStatus?.connected
                        ? 'success'
                        : gmailStatus?.enabled
                          ? 'warning'
                          : 'neutral'
                    }
                  >
                    {gmailStatus?.connected
                      ? 'Connected'
                      : gmailStatus?.enabled
                        ? 'Not Connected'
                        : 'Unavailable (Missing Config)'}
                  </Badge>
                </div>
                <p className="text-xs text-ink-secondary">
                  {gmailStatus?.connected
                    ? `Connected account: ${gmailStatus.email || 'Authorized'}`
                    : 'Requires GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GMAIL_ENABLED=true.'}
                </p>
              </div>
              <div className="flex gap-2">
                {gmailStatus?.connected ? (
                  <Button variant="danger" size="sm" onClick={handleDisconnectGmail}>
                    Disconnect Gmail
                  </Button>
                ) : (
                  <Button size="sm" disabled={!gmailStatus?.enabled} onClick={handleConnectGmail}>
                    Connect Gmail
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-ink">Telegram Bot Notifications</h3>
                  <p className="text-xs text-ink-secondary">
                    {integrationsData?.capabilities?.telegramConfigured
                      ? 'Bot configured—link your chat using a one-time code.'
                      : 'Backend TELEGRAM_ENABLED=false. You can still generate a linking code once enabled.'}
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={handleGenerateTelegramCode}>
                  Generate Link Code
                </Button>
              </div>
              {tgLinkCode && (
                <div className="rounded-lg border border-border bg-background p-3 text-xs font-mono">
                  Send to {tgLinkCode.botUsername || 'your CareerSetu Telegram bot'}: /start {tgLinkCode.code}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {section === 'ai' && (
        <Card>
          <CardContent className="pt-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-ink">AI Runtime Capabilities</h3>
            <div className="flex flex-wrap gap-2">
              <Badge variant={capabilities?.geminiConfigured ? 'success' : 'warning'}>
                Gemini API: {capabilities?.geminiConfigured ? 'Configured' : 'Deterministic Fallback'}
              </Badge>
              <Badge variant={capabilities?.liveResearchEnabled ? 'success' : 'neutral'}>
                Live Research: {capabilities?.liveResearchEnabled ? 'Enabled' : 'Disabled'}
              </Badge>
            </div>
            <p className="text-ink-secondary">
              Manage what CareerSetu AI remembers on the{' '}
              <button type="button" onClick={() => navigate('/app/memory')} className="text-accent hover:underline">
                AI Memory page
              </button>.
            </p>
          </CardContent>
        </Card>
      )}

      {section === 'security' && (
        <Card>
          <CardContent className="pt-5 space-y-4">
            <h3 className="text-sm font-semibold text-ink">Danger Zone</h3>
            <p className="text-xs text-ink-secondary">
              Permanently delete your account, profile, conversations, AI memory, resumes, and application records.
            </p>
            <Button variant="danger" size="sm" onClick={() => setDeleteConfirmOpen(true)}>
              Delete My Account
            </Button>
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleDeleteAccount}
        title="Delete Account Permanently"
        message="This action cannot be undone. All your personal data will be erased immediately."
        confirmLabel="Delete Account"
      />
    </div>
  );
}
