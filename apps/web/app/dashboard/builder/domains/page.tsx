'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Globe, Loader2, Plus, RefreshCw, Trash2, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { SectionPanel } from '@/components/dashboard/EmpireCards';
import { getWebsites, type Website } from '@/lib/services/builder.service';
import {
  listCustomDomains,
  addCustomDomain,
  verifyCustomDomain,
  removeCustomDomain,
  type CustomDomain,
} from '@/lib/services/custom-domains.service';

function StatusBadge({ status }: { status: CustomDomain['status'] }) {
  const map: Record<CustomDomain['status'], { label: string; className: string; Icon: typeof Clock }> = {
    pending: { label: 'Pending', className: 'text-[#F8F9FA]/60', Icon: Clock },
    verifying: { label: 'Verifying', className: 'text-yellow-400', Icon: RefreshCw },
    active: { label: 'Active', className: 'text-[#C8FF00]', Icon: CheckCircle2 },
    failed: { label: 'Failed', className: 'text-red-400', Icon: XCircle },
  };
  const { label, className, Icon } = map[status] ?? map.pending;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${className}`}>
      <Icon className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}

export default function CustomDomainsPage() {
  const { currentBusiness } = useBusinessContext();
  const [domains, setDomains] = useState<CustomDomain[]>([]);
  const [websites, setWebsites] = useState<Website[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actioningId, setActioningId] = useState<string | null>(null);

  const [newDomain, setNewDomain] = useState('');
  const [newWebsiteId, setNewWebsiteId] = useState('');
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    if (!currentBusiness) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const [domainsResult, websitesResult] = await Promise.all([
      listCustomDomains(currentBusiness.id),
      getWebsites(currentBusiness.id),
    ]);
    if (domainsResult.success && domainsResult.data) setDomains(domainsResult.data);
    else setError(domainsResult.error?.message || 'Failed to load domains');
    if (websitesResult.success && websitesResult.data) setWebsites(websitesResult.data);
    setLoading(false);
  }, [currentBusiness]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAdd() {
    if (!currentBusiness || !newDomain.trim()) return;
    setAdding(true);
    setError(null);
    const result = await addCustomDomain({
      businessId: currentBusiness.id,
      domain: newDomain.trim(),
      websiteId: newWebsiteId || undefined,
    });
    if (result.success) {
      setNewDomain('');
      setNewWebsiteId('');
      await load();
    } else {
      setError(result.error?.message || 'Failed to add domain');
    }
    setAdding(false);
  }

  async function handleVerify(id: string) {
    setActioningId(id);
    const result = await verifyCustomDomain(id);
    if (!result.success) {
      setError(result.error?.message || 'Verification check failed');
    }
    await load();
    setActioningId(null);
  }

  async function handleRemove(id: string) {
    setActioningId(id);
    const result = await removeCustomDomain(id);
    if (result.success) {
      await load();
    } else {
      setError(result.error?.message || 'Failed to remove domain');
    }
    setActioningId(null);
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-[#F8F9FA]/60">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-white">Custom Domains</h1>
        <p className="mt-1 text-sm text-[#F8F9FA]/60">Connect your own domain to a website built with the website builder.</p>
      </div>

      {error ? <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">{error}</div> : null}

      <SectionPanel title="Add a domain" subtitle="Point your domain's DNS at OGMJ, then verify ownership below">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            placeholder="www.yourbrand.com"
            className="flex-1 rounded-xl border border-[#C8FF00]/10 bg-[#0E1116] px-3 py-2 text-sm text-white placeholder:text-[#F8F9FA]/40"
          />
          <select
            value={newWebsiteId}
            onChange={(e) => setNewWebsiteId(e.target.value)}
            className="rounded-xl border border-[#C8FF00]/10 bg-[#0E1116] px-3 py-2 text-sm text-white"
          >
            <option value="">No website (unattached)</option>
            {websites.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleAdd}
            disabled={adding || !newDomain.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C8FF00] px-4 py-2 text-sm font-semibold text-black transition hover:bg-[#B8EF00] disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {adding ? 'Adding…' : 'Add domain'}
          </button>
        </div>
      </SectionPanel>

      <SectionPanel title="Connected domains" subtitle={`${domains.length} domain${domains.length === 1 ? '' : 's'}`}>
        {domains.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-[#F8F9FA]/60">
            <Globe className="h-8 w-8 text-[#F8F9FA]/30" />
            No custom domains yet.
          </div>
        ) : (
          <div className="space-y-3">
            {domains.map((domain) => (
              <div
                key={domain.id}
                className="flex flex-col gap-3 rounded-2xl border border-[#C8FF00]/10 bg-[#0E1116] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-white">{domain.domain}</span>
                    <StatusBadge status={domain.status} />
                  </div>
                  {!domain.dnsVerified && domain.verificationToken ? (
                    <p className="text-xs text-[#F8F9FA]/50">
                      Add a TXT record at <code className="text-[#C8FF00]">_ogmj-verify.{domain.domain}</code> with
                      value <code className="text-[#C8FF00]">{domain.verificationToken}</code>, then check again.
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  {!domain.dnsVerified ? (
                    <button
                      type="button"
                      onClick={() => handleVerify(domain.id)}
                      disabled={actioningId === domain.id}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8FF00]/20 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#C8FF00]/10 disabled:opacity-60"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Check now
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => handleRemove(domain.id)}
                    disabled={actioningId === domain.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/20 px-3 py-1.5 text-xs font-medium text-red-400 transition hover:bg-red-500/10 disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionPanel>
    </div>
  );
}
