'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { AlertCircle, CreditCard, Users, Shield, Bell, Check, Sparkles, Settings2, Building2, Key, Copy, Trash2 } from 'lucide-react';
import { getCurrentUser } from '@/lib/auth';
import { listUserBusinesses } from '@/lib/services/business';
import { getBusinessSettings, updateBusinessSettings } from '@/lib/services/settings.service';
import { listApiKeys, createApiKey, revokeApiKey, API_KEY_SCOPES, type ApiKey, type ApiKeyScope } from '@/lib/services/api-keys.service';
import { listMySessions, revokeSession, type UserSession } from '@/lib/services/user-sessions.service';
import {
  listBusinessPreferences,
  setBusinessPreference,
  resetBusinessPreference,
  BUSINESS_PREFERENCE_DEFS,
  type BusinessPreferenceRow,
} from '@/lib/services/business-preferences.service';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { MetricCard, SectionPanel } from '@/components/dashboard/EmpireCards';
import type { Business } from '@/lib/types';

const CURRENCIES = ['NGN', 'USD', 'EUR', 'GBP'];
const TIMEZONES = [
  'Africa/Lagos',
  'Africa/Accra',
  'Africa/Nairobi',
  'Africa/Johannesburg',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
  'Asia/Dubai',
];

export default function SettingsPage() {
  const { currentBusiness } = useBusinessContext();
  const [activeTab, setActiveTab] = useState<'general' | 'business' | 'billing' | 'team' | 'security' | 'notifications'>('general');
  const [businesses, setBusinesses] = useState<(Business & { role?: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [profileForm, setProfileForm] = useState({ fullName: '', email: '' });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [notificationsForm, setNotificationsForm] = useState({ emailNotifications: true, marketingUpdates: false, paymentReminders: true });

  const [businessForm, setBusinessForm] = useState({
    name: '',
    industry: '',
    country: '',
    currency: 'NGN',
    timezone: 'Africa/Lagos',
    phone: '',
    brandColor: '#C8FF00',
  });
  const [businessLoading, setBusinessLoading] = useState(true);
  const [businessError, setBusinessError] = useState<string | null>(null);
  const [businessSuccess, setBusinessSuccess] = useState<string | null>(null);

  useEffect(() => {
    async function loadBusinessSettings() {
      if (!currentBusiness) {
        setBusinessLoading(false);
        return;
      }
      setBusinessLoading(true);
      const result = await getBusinessSettings(currentBusiness.id);
      if (result.success && result.data) {
        setBusinessForm({
          name: result.data.name || '',
          industry: result.data.industry || '',
          country: result.data.country || '',
          currency: result.data.currency || 'NGN',
          timezone: result.data.timezone || 'Africa/Lagos',
          phone: result.data.phone || '',
          brandColor: result.data.brandColor || '#C8FF00',
        });
      } else {
        setBusinessError(result.error?.message || 'Failed to load business settings');
      }
      setBusinessLoading(false);
    }
    loadBusinessSettings();
  }, [currentBusiness]);

  async function handleBusinessUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!currentBusiness) return;
    if (!businessForm.name.trim()) {
      setBusinessError('Business name is required');
      return;
    }

    setSaving(true);
    setBusinessError(null);
    setBusinessSuccess(null);

    const result = await updateBusinessSettings(currentBusiness.id, {
      name: businessForm.name.trim(),
      industry: businessForm.industry.trim() || undefined,
      country: businessForm.country.trim() || undefined,
      currency: businessForm.currency,
      timezone: businessForm.timezone,
      phone: businessForm.phone.trim() || undefined,
      brandColor: businessForm.brandColor,
    });

    if (result.success) {
      setBusinessSuccess('Business settings updated');
    } else {
      setBusinessError(result.error?.message || 'Failed to update business settings');
    }
    setSaving(false);
  }

  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [apiKeysLoading, setApiKeysLoading] = useState(false);
  const [apiKeysError, setApiKeysError] = useState<string | null>(null);
  const [showCreateKeyForm, setShowCreateKeyForm] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyScopes, setNewKeyScopes] = useState<ApiKeyScope[]>(['read']);
  const [creatingKey, setCreatingKey] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);

  async function loadApiKeys() {
    if (!currentBusiness) return;
    setApiKeysLoading(true);
    setApiKeysError(null);
    const result = await listApiKeys(currentBusiness.id);
    if (result.success && result.data) {
      setApiKeys(result.data);
    } else {
      setApiKeysError(result.error?.message || 'Failed to load API keys');
    }
    setApiKeysLoading(false);
  }

  useEffect(() => {
    loadApiKeys();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentBusiness]);

  async function handleCreateApiKey() {
    if (!currentBusiness || !newKeyName.trim()) return;
    setCreatingKey(true);
    setApiKeysError(null);
    const result = await createApiKey(currentBusiness.id, {
      name: newKeyName.trim(),
      scopes: newKeyScopes,
    });
    if (result.success && result.data) {
      setRevealedKey(result.data.plaintextKey);
      setNewKeyName('');
      setNewKeyScopes(['read']);
      setShowCreateKeyForm(false);
      await loadApiKeys();
    } else {
      setApiKeysError(result.error?.message || 'Failed to create API key');
    }
    setCreatingKey(false);
  }

  async function handleRevokeApiKey(keyId: string) {
    if (!currentBusiness) return;
    if (!window.confirm('Revoke this API key? Any integration using it will stop working immediately.')) return;
    const result = await revokeApiKey(currentBusiness.id, keyId);
    if (result.success) {
      await loadApiKeys();
    } else {
      setApiKeysError(result.error?.message || 'Failed to revoke API key');
    }
  }

  function toggleNewKeyScope(scope: ApiKeyScope) {
    setNewKeyScopes((prev) => (prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]));
  }

  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsError, setSessionsError] = useState<string | null>(null);

  async function loadSessions() {
    setSessionsLoading(true);
    setSessionsError(null);
    const result = await listMySessions();
    if (result.success && result.data) {
      setSessions(result.data);
    } else {
      setSessionsError(result.error?.message || 'Failed to load active sessions');
    }
    setSessionsLoading(false);
  }

  useEffect(() => {
    loadSessions();
  }, []);

  async function handleRevokeSession(sessionId: string) {
    if (!window.confirm('Sign out this session?')) return;
    const result = await revokeSession(sessionId);
    if (result.success) {
      await loadSessions();
    } else {
      setSessionsError(result.error?.message || 'Failed to revoke session');
    }
  }

  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaEnrollment, setMfaEnrollment] = useState<{ factorId: string; qrCode: string; secret: string } | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaError, setMfaError] = useState<string | null>(null);

  async function loadMfaStatus() {
    const { createClient } = await import('@/lib/supabase/client');
    const supabase = createClient();
    const { data } = await supabase.auth.mfa.listFactors();
    const verifiedTotp = data?.totp?.find((f) => f.status === 'verified');
    setMfaFactorId(verifiedTotp?.id ?? null);
  }

  async function handleStartEnrollMfa() {
    setMfaError(null);
    setMfaLoading(true);
    try {
      const { createClient } = await import('@/lib/supabase/client');
      const supabase = createClient();
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp' });
      if (error) throw error;
      setMfaEnrollment({ factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret });
    } catch (err) {
      setMfaError(err instanceof Error ? err.message : 'Failed to start 2FA enrollment');
    } finally {
      setMfaLoading(false);
    }
  }

  async function handleVerifyMfa() {
    if (!mfaEnrollment || !mfaCode.trim()) return;
    setMfaError(null);
    setMfaLoading(true);
    try {
      const { createClient } = await import('@/lib/supabase/client');
      const supabase = createClient();
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: mfaEnrollment.factorId });
      if (challengeError) throw challengeError;

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: mfaEnrollment.factorId,
        challengeId: challenge.id,
        code: mfaCode.trim(),
      });
      if (verifyError) throw verifyError;

      setMfaFactorId(mfaEnrollment.factorId);
      setMfaEnrollment(null);
      setMfaCode('');
      setSuccess('Two-factor authentication enabled');
    } catch (err) {
      setMfaError(err instanceof Error ? err.message : 'Invalid code — try again');
    } finally {
      setMfaLoading(false);
    }
  }

  async function handleDisableMfa() {
    if (!mfaFactorId) return;
    if (!confirm('Disable two-factor authentication?')) return;
    setMfaError(null);
    setMfaLoading(true);
    try {
      const { createClient } = await import('@/lib/supabase/client');
      const supabase = createClient();
      const { error } = await supabase.auth.mfa.unenroll({ factorId: mfaFactorId });
      if (error) throw error;
      setMfaFactorId(null);
    } catch (err) {
      setMfaError(err instanceof Error ? err.message : 'Failed to disable 2FA');
    } finally {
      setMfaLoading(false);
    }
  }

  useEffect(() => {
    async function loadData() {
      try {
        const currentUser = await getCurrentUser();
        setProfileForm({ fullName: currentUser?.user_metadata?.full_name || '', email: currentUser?.email || '' });
        const savedNotifications = currentUser?.user_metadata?.notification_preferences;
        if (savedNotifications) {
          setNotificationsForm((prev) => ({ ...prev, ...savedNotifications }));
        }

        const userBusinesses = await listUserBusinesses();
        if (userBusinesses.success && userBusinesses.data) {
          setBusinesses(userBusinesses.data);
        }

        await loadMfaStatus();
      } catch (error) {
        console.error('Failed to load settings:', error);
        setError('Failed to load settings');
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const { createClient } = await import('@/lib/supabase/client');
      const supabase = createClient();

      const { error } = await supabase.auth.updateUser({ data: { full_name: profileForm.fullName } });

      if (error) throw error;

      setSuccess('Profile updated successfully');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError('Passwords do not match');
      setSaving(false);
      return;
    }

    if (!passwordForm.currentPassword) {
      setError('Enter your current password');
      setSaving(false);
      return;
    }

    try {
      const { createClient } = await import('@/lib/supabase/client');
      const supabase = createClient();

      // Verify the current password before changing it — updateUser() only
      // needs an active session and does not check the old password itself.
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: profileForm.email,
        password: passwordForm.currentPassword,
      });

      if (verifyError) {
        throw new Error('Current password is incorrect');
      }

      const { error } = await supabase.auth.updateUser({ password: passwordForm.newPassword });

      if (error) throw error;

      setSuccess('Password changed successfully');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setSaving(false);
    }
  };

  const handleNotificationsUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const { createClient } = await import('@/lib/supabase/client');
      const supabase = createClient();

      const { error } = await supabase.auth.updateUser({ data: { notification_preferences: notificationsForm } });

      if (error) throw error;

      setSuccess('Notification preferences updated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update notifications');
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { id: 'general', label: 'General', icon: <Settings2 className="h-4 w-4" /> },
    { id: 'business', label: 'Business', icon: <Building2 className="h-4 w-4" /> },
    { id: 'billing', label: 'Billing', icon: <CreditCard className="h-4 w-4" /> },
    { id: 'team', label: 'Team', icon: <Users className="h-4 w-4" /> },
    { id: 'security', label: 'Security', icon: <Shield className="h-4 w-4" /> },
    { id: 'notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="space-y-4 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#C8FF00]/20 border-t-[#C8FF00]" />
          <p className="text-[#C8FF00]/70">Loading settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="rounded-4xl border border-[#C8FF00]/10 bg-[radial-gradient(circle_at_top_left,_rgba(200, 255, 0,0.16),_transparent_38%),linear-gradient(135deg,#0E1116_0%,#07070A_100%)] p-6 sm:p-8">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#C8FF00]/20 bg-[#C8FF00]/10 px-4 py-2 text-sm text-[#C8FF00]">
            <Sparkles className="h-4 w-4" /> Control center
          </div>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">Keep your account, billing and team preferences tightly managed.</h1>
          <p className="mt-3 text-base leading-7 text-[#F8F9FA]/70">Fine-tune the operating details of your empire with a calm, premium experience.</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard title="Account" value="Ready" description="Profile and access configured" icon={Settings2} accent="gold" />
        <MetricCard title="Billing" value="Manage" description="View plan and payment details" icon={CreditCard} accent="emerald" trend="Secure" />
        <MetricCard title="Team" value={businesses.length.toString()} description="Businesses connected to your workspace" icon={Users} accent="slate" trend="Managed" />
      </div>

      <div className="flex flex-wrap gap-2 rounded-[1.4rem] border border-[#C8FF00]/10 bg-[#0E1116]/90 p-2">
        {tabs.map((tab) => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id as any)} className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${activeTab === tab.id ? 'bg-[#C8FF00] text-[#07070A]' : 'text-[#C8FF00] hover:bg-[#C8FF00]/10'}`}>
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      <div className="max-w-3xl">
        {activeTab === 'general' && (
          <SectionPanel title="Profile information" subtitle="Keep your identity and account details current">
            <form onSubmit={handleProfileUpdate} className="space-y-6">
              {error && <div className="rounded-[1.1rem] border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">{error}</div>}
              {success && <div className="rounded-[1.1rem] border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-400">{success}</div>}
              <div className="space-y-4">
                <div>
                  <label htmlFor="fullName" className="mb-2 block text-sm font-medium text-[#C8FF00]">Full name</label>
                  <input id="fullName" type="text" value={profileForm.fullName} onChange={(e) => setProfileForm((prev) => ({ ...prev, fullName: e.target.value }))} className="w-full rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] px-4 py-3 text-white outline-hidden transition focus:border-[#C8FF00]" />
                </div>
                <div>
                  <label htmlFor="email" className="mb-2 block text-sm font-medium text-[#C8FF00]">Email</label>
                  <input id="email" type="email" value={profileForm.email} disabled className="w-full cursor-not-allowed rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] px-4 py-3 text-[#C8FF00]/50" />
                  <p className="mt-1 text-xs text-[#C8FF00]/50">Email cannot be changed here.</p>
                </div>
              </div>
              <button type="submit" disabled={saving} className="rounded-full bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:bg-[#C8FF00]/50">
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </form>
          </SectionPanel>
        )}

        {activeTab === 'general' && <BusinessPreferencesPanel businessId={currentBusiness?.id} />}

        {activeTab === 'business' && (
          <SectionPanel title="Business profile" subtitle="Details used across invoices, documents and your workspace">
            {businessLoading ? (
              <p className="text-sm text-[#C8FF00]/60">Loading business settings...</p>
            ) : !currentBusiness ? (
              <p className="text-sm text-[#C8FF00]/60">Select a business to manage its settings.</p>
            ) : (
              <form onSubmit={handleBusinessUpdate} className="space-y-6">
                {businessError && <div className="rounded-[1.1rem] border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">{businessError}</div>}
                {businessSuccess && <div className="rounded-[1.1rem] border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-400">{businessSuccess}</div>}
                <div className="space-y-4">
                  <div>
                    <label htmlFor="businessName" className="mb-2 block text-sm font-medium text-[#C8FF00]">Business name *</label>
                    <input id="businessName" type="text" value={businessForm.name} onChange={(e) => setBusinessForm((prev) => ({ ...prev, name: e.target.value }))} className="w-full rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] px-4 py-3 text-white outline-hidden transition focus:border-[#C8FF00]" required />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="industry" className="mb-2 block text-sm font-medium text-[#C8FF00]">Industry</label>
                      <input id="industry" type="text" value={businessForm.industry} onChange={(e) => setBusinessForm((prev) => ({ ...prev, industry: e.target.value }))} placeholder="e.g. Branding, Software, Retail" className="w-full rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] px-4 py-3 text-white outline-hidden transition focus:border-[#C8FF00]" />
                    </div>
                    <div>
                      <label htmlFor="country" className="mb-2 block text-sm font-medium text-[#C8FF00]">Country</label>
                      <input id="country" type="text" value={businessForm.country} onChange={(e) => setBusinessForm((prev) => ({ ...prev, country: e.target.value }))} placeholder="e.g. Nigeria" className="w-full rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] px-4 py-3 text-white outline-hidden transition focus:border-[#C8FF00]" />
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="currency" className="mb-2 block text-sm font-medium text-[#C8FF00]">Currency</label>
                      <select id="currency" value={businessForm.currency} onChange={(e) => setBusinessForm((prev) => ({ ...prev, currency: e.target.value }))} className="w-full rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] px-4 py-3 text-white outline-hidden transition focus:border-[#C8FF00]">
                        {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="timezone" className="mb-2 block text-sm font-medium text-[#C8FF00]">Timezone</label>
                      <select id="timezone" value={businessForm.timezone} onChange={(e) => setBusinessForm((prev) => ({ ...prev, timezone: e.target.value }))} className="w-full rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] px-4 py-3 text-white outline-hidden transition focus:border-[#C8FF00]">
                        {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="businessPhone" className="mb-2 block text-sm font-medium text-[#C8FF00]">Phone</label>
                      <input id="businessPhone" type="tel" value={businessForm.phone} onChange={(e) => setBusinessForm((prev) => ({ ...prev, phone: e.target.value }))} className="w-full rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] px-4 py-3 text-white outline-hidden transition focus:border-[#C8FF00]" />
                    </div>
                    <div>
                      <label htmlFor="brandColor" className="mb-2 block text-sm font-medium text-[#C8FF00]">Brand color</label>
                      <p className="mb-2 text-xs text-[#C8FF00]/50">Used on your invoices and documents — separate from the dashboard's own theme.</p>
                      <div className="flex items-center gap-3">
                        <input id="brandColor" type="color" value={businessForm.brandColor} onChange={(e) => setBusinessForm((prev) => ({ ...prev, brandColor: e.target.value }))} className="h-11 w-14 cursor-pointer rounded-lg border border-[#C8FF00]/10 bg-[#07070A]" />
                        <input type="text" value={businessForm.brandColor} onChange={(e) => setBusinessForm((prev) => ({ ...prev, brandColor: e.target.value }))} className="flex-1 rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] px-4 py-3 text-white outline-hidden transition focus:border-[#C8FF00]" />
                      </div>
                    </div>
                  </div>
                </div>
                <button type="submit" disabled={saving} className="rounded-full bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:bg-[#C8FF00]/50">
                  {saving ? 'Saving...' : 'Save changes'}
                </button>
              </form>
            )}
          </SectionPanel>
        )}

        {activeTab === 'billing' && (
          <SectionPanel title="Plan and payment" subtitle="Manage your subscription and billing details">
            <div className="rounded-[1.35rem] border border-[#C8FF00]/10 bg-[#11151E] p-4">
              <p className="font-semibold text-white">Full billing management</p>
              <p className="mt-1 text-sm text-[#F8F9FA]/60">View your current plan, upgrade or downgrade, and manage payments through Paystack.</p>
              <Link
                href="/dashboard/settings/billing"
                className="mt-4 inline-block rounded-full bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90"
              >
                Open billing settings
              </Link>
            </div>
          </SectionPanel>
        )}

        {activeTab === 'team' && (
          <SectionPanel title="Team workspace" subtitle="The businesses linked to your account">
            <div className="space-y-3">
              {businesses.length > 0 ? businesses.map((business) => (
                <div key={business.id} className="rounded-[1.2rem] border border-[#C8FF00]/10 bg-[#11151E] p-4">
                  <p className="font-semibold text-white">{business.name}</p>
                  <p className="mt-1 text-sm text-[#F8F9FA]/60 capitalize">
                    You are {business.role ? `a${business.role === 'owner' ? 'n' : ''} ${business.role}` : 'a member'} of this workspace.
                  </p>
                </div>
              )) : <p className="text-sm text-[#C8FF00]/60">No connected businesses yet.</p>}
            </div>
          </SectionPanel>
        )}

        {activeTab === 'security' && (
          <div className="space-y-6">
            <SectionPanel title="Change password" subtitle="Keep your account access secure and current">
              <form onSubmit={handlePasswordChange} className="space-y-4">
                {error && <div className="rounded-[1.1rem] border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">{error}</div>}
                {success && <div className="rounded-[1.1rem] border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-400">{success}</div>}
                <div>
                  <label htmlFor="currentPassword" className="mb-2 block text-sm font-medium text-[#C8FF00]">Current password</label>
                  <input id="currentPassword" type="password" value={passwordForm.currentPassword} onChange={(e) => setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))} className="w-full rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] px-4 py-3 text-white outline-hidden transition focus:border-[#C8FF00]" required />
                </div>
                <div>
                  <label htmlFor="newPassword" className="mb-2 block text-sm font-medium text-[#C8FF00]">New password</label>
                  <input id="newPassword" type="password" value={passwordForm.newPassword} onChange={(e) => setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))} className="w-full rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] px-4 py-3 text-white outline-hidden transition focus:border-[#C8FF00]" required />
                </div>
                <div>
                  <label htmlFor="confirmPassword" className="mb-2 block text-sm font-medium text-[#C8FF00]">Confirm new password</label>
                  <input id="confirmPassword" type="password" value={passwordForm.confirmPassword} onChange={(e) => setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))} className="w-full rounded-[1.1rem] border border-[#C8FF00]/10 bg-[#07070A] px-4 py-3 text-white outline-hidden transition focus:border-[#C8FF00]" required />
                </div>
                <button type="submit" disabled={saving} className="rounded-full bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:bg-[#C8FF00]/50">{saving ? 'Changing...' : 'Change password'}</button>
              </form>
            </SectionPanel>
            <SectionPanel title="Two-factor authentication" subtitle="Add another layer of protection to your account">
              {mfaError && <div className="mb-4 rounded-[1.1rem] border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">{mfaError}</div>}

              {mfaEnrollment ? (
                <div className="space-y-4">
                  <p className="text-sm text-[#F8F9FA]/70">Scan this QR code with your authenticator app, then enter the 6-digit code it generates.</p>
                  <img src={mfaEnrollment.qrCode} alt="2FA QR code" className="h-40 w-40 rounded-lg bg-white p-2" />
                  <p className="text-xs text-[#C8FF00]/60">Can&apos;t scan? Enter this code manually: <span className="font-mono">{mfaEnrollment.secret}</span></p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      placeholder="123456"
                      className="w-40 rounded-full border border-[#C8FF00]/10 bg-[#07070A] px-4 py-2 text-white outline-hidden focus:border-[#C8FF00]"
                    />
                    <button
                      onClick={handleVerifyMfa}
                      disabled={mfaLoading || !mfaCode.trim()}
                      className="rounded-full bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-60"
                    >
                      {mfaLoading ? 'Verifying...' : 'Verify & enable'}
                    </button>
                    <button
                      onClick={() => { setMfaEnrollment(null); setMfaCode(''); setMfaError(null); }}
                      className="rounded-full border border-[#C8FF00]/10 px-4 py-2 text-sm text-[#F8F9FA]/60 transition hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : mfaFactorId ? (
                <div className="flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2 text-sm text-green-400"><Check className="h-4 w-4" /> Two-factor authentication is enabled</p>
                  <button
                    onClick={handleDisableMfa}
                    disabled={mfaLoading}
                    className="rounded-full border border-red-500/30 px-4 py-2 text-sm font-medium text-red-400 transition hover:bg-red-500/10 disabled:opacity-60"
                  >
                    Disable 2FA
                  </button>
                </div>
              ) : (
                <button
                  onClick={handleStartEnrollMfa}
                  disabled={mfaLoading}
                  className="rounded-full bg-[#C8FF00]/10 px-4 py-2 text-sm font-medium text-[#C8FF00] transition hover:bg-[#C8FF00]/20 disabled:opacity-60"
                >
                  {mfaLoading ? 'Starting...' : 'Enable 2FA'}
                </button>
              )}
            </SectionPanel>

            <SectionPanel title="API keys" subtitle="Generate keys for integrations and scripts to authenticate with your workspace">
              {apiKeysError && <div className="mb-4 rounded-[1.1rem] border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">{apiKeysError}</div>}

              {revealedKey && (
                <div className="mb-4 rounded-[1.1rem] border border-[#C8FF00]/30 bg-[#C8FF00]/5 p-4">
                  <p className="text-sm font-medium text-[#C8FF00]">Copy this key now — you won&apos;t be able to see it again.</p>
                  <div className="mt-2 flex items-center gap-2">
                    <code className="flex-1 overflow-x-auto rounded-lg bg-[#07070A] px-3 py-2 text-xs text-white">{revealedKey}</code>
                    <button
                      onClick={() => navigator.clipboard?.writeText(revealedKey)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#C8FF00]/20 text-[#C8FF00] transition hover:bg-[#C8FF00]/10"
                      title="Copy key"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                  <button onClick={() => setRevealedKey(null)} className="mt-3 text-xs text-[#F8F9FA]/60 hover:text-white">Done, I&apos;ve saved it</button>
                </div>
              )}

              <div className="space-y-3">
                {apiKeysLoading ? (
                  <p className="text-sm text-[#F8F9FA]/60">Loading...</p>
                ) : apiKeys.length === 0 ? (
                  <p className="text-sm text-[#F8F9FA]/60">No API keys yet.</p>
                ) : (
                  apiKeys.map((key) => (
                    <div key={key.id} className="flex items-center justify-between gap-3 rounded-[1.2rem] border border-[#C8FF00]/10 bg-[#11151E] p-4">
                      <div>
                        <p className="font-semibold text-white">{key.name}</p>
                        <p className="mt-1 text-xs text-[#F8F9FA]/60">
                          <span className="font-mono">{key.keyPrefix}...</span> · {key.scopes.join(', ') || 'no scopes'} · {key.isActive ? 'Active' : 'Revoked'}
                          {key.lastUsedAt ? ` · Last used ${new Date(key.lastUsedAt).toLocaleDateString()}` : ' · Never used'}
                        </p>
                      </div>
                      {key.isActive && (
                        <button
                          onClick={() => handleRevokeApiKey(key.id)}
                          className="rounded-full border border-red-500/30 bg-red-500/10 p-2 text-red-400 transition hover:bg-red-500/20"
                          title="Revoke key"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              {showCreateKeyForm ? (
                <div className="mt-4 space-y-3 rounded-[1.2rem] border border-[#C8FF00]/10 bg-[#11151E] p-4">
                  <input
                    type="text"
                    placeholder="Key name (e.g. Zapier integration)"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    className="w-full rounded-full border border-[#C8FF00]/10 bg-[#07070A] px-4 py-2 text-sm text-white outline-hidden focus:border-[#C8FF00]"
                  />
                  <div className="flex gap-3">
                    {API_KEY_SCOPES.map((scope) => (
                      <label key={scope} className="flex items-center gap-2 text-sm text-[#F8F9FA]/70">
                        <input type="checkbox" checked={newKeyScopes.includes(scope)} onChange={() => toggleNewKeyScope(scope)} className="h-4 w-4" />
                        {scope}
                      </label>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={handleCreateApiKey}
                      disabled={creatingKey || !newKeyName.trim()}
                      className="rounded-full bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:opacity-60"
                    >
                      {creatingKey ? 'Creating...' : 'Create key'}
                    </button>
                    <button onClick={() => setShowCreateKeyForm(false)} className="rounded-full border border-[#C8FF00]/10 px-4 py-2 text-sm text-[#F8F9FA]/60 transition hover:text-white">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowCreateKeyForm(true)}
                  className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#C8FF00]/10 px-4 py-2 text-sm font-medium text-[#C8FF00] transition hover:bg-[#C8FF00]/20"
                >
                  <Key className="h-4 w-4" /> New API key
                </button>
              )}
            </SectionPanel>

            <SectionPanel title="Active sessions" subtitle="Devices and browsers currently signed in to your account">
              {sessionsError && <div className="mb-4 rounded-[1.1rem] border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">{sessionsError}</div>}
              <div className="space-y-3">
                {sessionsLoading ? (
                  <p className="text-sm text-[#F8F9FA]/60">Loading...</p>
                ) : sessions.length === 0 ? (
                  <p className="text-sm text-[#F8F9FA]/60">No tracked sessions yet.</p>
                ) : (
                  sessions.map((session) => (
                    <div key={session.id} className="flex items-center justify-between gap-3 rounded-[1.2rem] border border-[#C8FF00]/10 bg-[#11151E] p-4">
                      <div>
                        <p className="font-semibold text-white">
                          {session.browser || 'Unknown browser'} on {session.os || 'Unknown OS'}
                          {session.device_type ? ` (${session.device_type})` : ''}
                        </p>
                        <p className="mt-1 text-xs text-[#F8F9FA]/60">
                          {[session.city, session.country].filter(Boolean).join(', ') || 'Unknown location'}
                          {session.ip_address ? ` · ${session.ip_address}` : ''}
                          {' · '}
                          {session.is_active ? 'Active' : 'Signed out'}
                          {session.last_seen_at ? ` · Last seen ${new Date(session.last_seen_at).toLocaleString()}` : ''}
                        </p>
                      </div>
                      {session.is_active && (
                        <button
                          onClick={() => handleRevokeSession(session.id)}
                          className="rounded-full border border-red-500/30 bg-red-500/10 p-2 text-red-400 transition hover:bg-red-500/20"
                          title="Sign out this session"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </SectionPanel>
          </div>
        )}

        {activeTab === 'notifications' && (
          <SectionPanel title="Notification preferences" subtitle="Choose what should reach you and when">
            <form onSubmit={handleNotificationsUpdate} className="space-y-4">
              {error && <div className="rounded-[1.1rem] border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">{error}</div>}
              {success && <div className="rounded-[1.1rem] border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-400">{success}</div>}
              <div className="rounded-[1.2rem] border border-[#C8FF00]/10 bg-[#11151E] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-white">Email notifications</p>
                    <p className="mt-1 text-sm text-[#F8F9FA]/60">Get updates about deals, contacts and account activity.</p>
                  </div>
                  <input id="emailNotifications" type="checkbox" checked={notificationsForm.emailNotifications} onChange={(e) => setNotificationsForm((prev) => ({ ...prev, emailNotifications: e.target.checked }))} className="h-5 w-5" aria-label="Enable email notifications" />
                </div>
              </div>
              <div className="rounded-[1.2rem] border border-[#C8FF00]/10 bg-[#11151E] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-white">Marketing updates</p>
                    <p className="mt-1 text-sm text-[#F8F9FA]/60">Insights about new features and product tips.</p>
                  </div>
                  <input id="marketingUpdates" type="checkbox" checked={notificationsForm.marketingUpdates} onChange={(e) => setNotificationsForm((prev) => ({ ...prev, marketingUpdates: e.target.checked }))} className="h-5 w-5" aria-label="Enable marketing updates" />
                </div>
              </div>
              <div className="rounded-[1.2rem] border border-[#C8FF00]/10 bg-[#11151E] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-white">Payment reminders</p>
                    <p className="mt-1 text-sm text-[#F8F9FA]/60">Alerts before payment dates and renewals.</p>
                  </div>
                  <input id="paymentReminders" type="checkbox" checked={notificationsForm.paymentReminders} onChange={(e) => setNotificationsForm((prev) => ({ ...prev, paymentReminders: e.target.checked }))} className="h-5 w-5" aria-label="Enable payment reminders" />
                </div>
              </div>
              <button type="submit" disabled={saving} className="w-full rounded-full bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-[#07070A] transition hover:bg-[#C8FF00]/90 disabled:bg-[#C8FF00]/50">{saving ? 'Saving...' : 'Save preferences'}</button>
            </form>
          </SectionPanel>
        )}
      </div>
    </div>
  );
}

function BusinessPreferencesPanel({ businessId }: { businessId: string | undefined }) {
  const [rows, setRows] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => {
    if (!businessId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    listBusinessPreferences(businessId).then((res) => {
      if (res.success && res.data) {
        const byKey: Record<string, unknown> = {};
        for (const row of res.data as BusinessPreferenceRow[]) byKey[row.key] = row.value;
        setRows(byKey);
      }
      setLoading(false);
    });
  }, [businessId]);

  async function handleChange(key: string, value: boolean | number | string) {
    if (!businessId) return;
    setSavingKey(key);
    const res = await setBusinessPreference(businessId, key, value);
    if (res.success) setRows((prev) => ({ ...prev, [key]: value }));
    setSavingKey(null);
  }

  async function handleReset(key: string) {
    if (!businessId) return;
    setSavingKey(key);
    const res = await resetBusinessPreference(businessId, key);
    if (res.success) {
      setRows((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    setSavingKey(null);
  }

  return (
    <SectionPanel title="Preferences" subtitle="Business-wide defaults used across the dashboard">
      {!businessId ? (
        <p className="text-sm text-[#C8FF00]/60">Select a business to manage its preferences.</p>
      ) : loading ? (
        <p className="text-sm text-[#C8FF00]/60">Loading preferences...</p>
      ) : (
        <div className="space-y-5">
          {BUSINESS_PREFERENCE_DEFS.map((def) => {
            const current = rows[def.key] ?? def.default;
            const isDefault = rows[def.key] === undefined;
            return (
              <div key={def.key} className="flex items-start justify-between gap-4 border-b border-[#C8FF00]/10 pb-4 last:border-0 last:pb-0">
                <div>
                  <p className="text-sm font-medium text-white">{def.label}</p>
                  <p className="mt-0.5 text-xs text-[#C8FF00]/50">{def.description}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {def.type === 'boolean' && (
                    <input
                      type="checkbox"
                      checked={Boolean(current)}
                      disabled={savingKey === def.key}
                      onChange={(e) => handleChange(def.key, e.target.checked)}
                      className="h-5 w-5"
                      aria-label={def.label}
                    />
                  )}
                  {def.type === 'select' && (
                    <select
                      value={String(current)}
                      disabled={savingKey === def.key}
                      onChange={(e) => handleChange(def.key, e.target.value)}
                      className="rounded-[0.9rem] border border-[#C8FF00]/10 bg-[#07070A] px-3 py-2 text-sm text-white outline-hidden focus:border-[#C8FF00]"
                    >
                      {def.options!.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  )}
                  {def.type === 'number' && (
                    <input
                      type="number"
                      value={Number(current)}
                      disabled={savingKey === def.key}
                      onChange={(e) => handleChange(def.key, Number(e.target.value))}
                      className="w-24 rounded-[0.9rem] border border-[#C8FF00]/10 bg-[#07070A] px-3 py-2 text-sm text-white outline-hidden focus:border-[#C8FF00]"
                    />
                  )}
                  {!isDefault && (
                    <button
                      onClick={() => handleReset(def.key)}
                      disabled={savingKey === def.key}
                      className="text-xs text-[#C8FF00]/40 hover:text-[#C8FF00]"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </SectionPanel>
  );
}


