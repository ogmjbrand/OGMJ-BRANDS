'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, UserPlus, X, Search } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import { SectionPanel } from '@/components/dashboard/EmpireCards';
import { listContacts } from '@/lib/services/crm';
import {
  getSubscriberList,
  listContactsInList,
  addContactsToList,
  removeContactFromList,
  updateListContactStatus,
  type ListContactRow,
} from '@/lib/services/subscriber-lists.service';
import type { Contact, ListContactStatus, SubscriberList } from '@/lib/types';

const STATUS_OPTIONS: ListContactStatus[] = ['subscribed', 'unsubscribed', 'bounced', 'complained', 'pending'];

export default function SubscriberListDetailPage() {
  const params = useParams();
  const listId = params?.id as string;
  const { currentBusiness } = useBusinessContext();

  const [list, setList] = useState<SubscriberList | null>(null);
  const [rows, setRows] = useState<ListContactRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showPicker, setShowPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerResults, setPickerResults] = useState<Contact[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    if (!currentBusiness || !listId) return;
    setLoading(true);
    const [listResult, contactsResult] = await Promise.all([
      getSubscriberList(currentBusiness.id, listId),
      listContactsInList(listId, { pageSize: 100 }),
    ]);
    if (listResult.success && listResult.data) setList(listResult.data);
    else setError(listResult.error?.message || 'List not found');
    if (contactsResult.success && contactsResult.data) setRows(contactsResult.data.items);
    setLoading(false);
  }, [currentBusiness, listId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!showPicker || !currentBusiness) return;
    const timer = setTimeout(async () => {
      setPickerLoading(true);
      const result = await listContacts(currentBusiness.id, { page: 1, pageSize: 20, search: pickerSearch || undefined });
      if (result.success && result.data) {
        const existingIds = new Set(rows.map((r) => r.contact_id));
        setPickerResults(result.data.items.filter((c) => !existingIds.has(c.id)));
      }
      setPickerLoading(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [showPicker, pickerSearch, currentBusiness, rows]);

  async function handleAdd(contactId: string) {
    setAdding(true);
    const result = await addContactsToList(listId, [contactId]);
    if (result.success) {
      setPickerResults((prev) => prev.filter((c) => c.id !== contactId));
      load();
    } else {
      alert(result.error?.message || 'Failed to add contact');
    }
    setAdding(false);
  }

  async function handleRemove(contactId: string) {
    if (!confirm('Remove this contact from the list?')) return;
    const result = await removeContactFromList(listId, contactId);
    if (result.success) setRows((prev) => prev.filter((r) => r.contact_id !== contactId));
    else alert(result.error?.message || 'Failed to remove contact');
  }

  async function handleStatusChange(contactId: string, status: ListContactStatus) {
    const result = await updateListContactStatus(listId, contactId, status);
    if (result.success) {
      setRows((prev) => prev.map((r) => (r.contact_id === contactId ? { ...r, status } : r)));
    } else {
      alert(result.error?.message || 'Failed to update status');
    }
  }

  if (loading) {
    return <p className="text-sm text-[#F8F9FA]/50">Loading…</p>;
  }

  if (error || !list) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard/marketing/email/lists" className="inline-flex items-center gap-1.5 text-sm text-[#C8FF00] hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to lists
        </Link>
        <p className="text-sm text-red-400">{error || 'List not found'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/marketing/email/lists" className="inline-flex items-center gap-1.5 text-sm text-[#C8FF00] hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to lists
        </Link>
        <h1 className="mt-2 text-2xl font-semibold text-white">{list.name}</h1>
        {list.description ? <p className="mt-1 text-sm text-[#F8F9FA]/60">{list.description}</p> : null}
      </div>

      <SectionPanel
        title="Subscribers"
        subtitle={`${rows.length} contact${rows.length === 1 ? '' : 's'} in this list`}
      >
        <div className="mb-3 flex justify-end">
          <button
            type="button"
            onClick={() => setShowPicker(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#C8FF00]/30 bg-[#C8FF00]/10 px-3 py-2 text-xs font-medium text-[#C8FF00] transition hover:bg-[#C8FF00]/20"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add contacts
          </button>
        </div>

        {rows.length === 0 ? (
          <p className="text-sm text-[#F8F9FA]/50">No contacts in this list yet.</p>
        ) : (
          <div className="space-y-2">
            {rows.map((row) => (
              <div key={row.contact_id} className="flex items-center justify-between gap-3 rounded-xl bg-[#11151E] px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-white">
                    {row.contact ? `${row.contact.first_name || ''} ${row.contact.last_name || ''}`.trim() || row.contact.email : row.contact_id}
                  </p>
                  <p className="truncate text-xs text-[#F8F9FA]/50">{row.contact?.email || '—'}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <select
                    value={row.status}
                    onChange={(e) => handleStatusChange(row.contact_id, e.target.value as ListContactStatus)}
                    className="rounded-lg border border-white/10 bg-[#0E1116] px-2 py-1 text-xs text-white focus:border-[#C8FF00]/40 focus:outline-hidden"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleRemove(row.contact_id)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-red-500/20 text-red-400 transition hover:bg-red-500/10"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionPanel>

      {showPicker ? (
        <Portal>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setShowPicker(false)}>
            <div
              className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0E1116] p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Add contacts to {list.name}</h3>
                <button type="button" onClick={() => setShowPicker(false)} className="text-[#F8F9FA]/50 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="relative mb-3">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#F8F9FA]/30" />
                <input
                  autoFocus
                  type="text"
                  placeholder="Search contacts…"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#11151E] py-2 pl-9 pr-3 text-sm text-white placeholder-white/30 focus:border-[#C8FF00]/40 focus:outline-hidden"
                />
              </div>
              <div className="max-h-72 space-y-1 overflow-y-auto">
                {pickerLoading ? (
                  <p className="py-4 text-center text-xs text-[#F8F9FA]/40">Searching…</p>
                ) : pickerResults.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[#F8F9FA]/40">No matching contacts to add.</p>
                ) : (
                  pickerResults.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      disabled={adding}
                      onClick={() => handleAdd(c.id)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm text-white transition hover:bg-white/5 disabled:opacity-50"
                    >
                      <span className="truncate">
                        {`${c.first_name || ''} ${c.last_name || ''}`.trim() || c.email || c.id}
                      </span>
                      <UserPlus className="h-3.5 w-3.5 shrink-0 text-[#C8FF00]" />
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </Portal>
      ) : null}
    </div>
  );
}
