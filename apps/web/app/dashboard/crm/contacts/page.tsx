'use client';

import React, { useEffect, useState } from 'react';
import { Search, Plus, MoreHorizontal, AlertCircle } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { useBusinessContext } from '@/lib/context/BusinessContext';
import {
  listContacts,
  deleteContact,
  listTags,
  createTag,
  deleteTag,
  listContactTagsForContacts,
  setContactTags,
} from '@/lib/services/crm';
import { CreateContactModal } from '@/components/CreateContactModal';
import { TagPicker } from '@/components/crm/TagPicker';
import { ActivityTimeline } from '@/components/crm/ActivityTimeline';
import type { Contact, CrmTag } from '@/lib/types';

export default function ContactsPage() {
  const { currentBusiness } = useBusinessContext();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [tags, setTags] = useState<CrmTag[]>([]);
  const [contactTags, setContactTagsMap] = useState<Record<string, CrmTag[]>>({});
  const [activityFor, setActivityFor] = useState<Contact | null>(null);

  async function loadContacts() {
    if (!currentBusiness) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const [result, tagsResult] = await Promise.all([
        listContacts(currentBusiness.id, {
          page: 1,
          pageSize: 20,
          search: search || undefined,
        }),
        listTags(currentBusiness.id),
      ]);

      if (result.success && result.data) {
        const items = result.data.items || [];
        setContacts(items);
        const tagMapResult = await listContactTagsForContacts(items.map((c) => c.id));
        if (tagMapResult.success && tagMapResult.data) setContactTagsMap(tagMapResult.data);
      } else {
        setError(result.error?.message || 'Failed to load contacts');
      }

      if (tagsResult.success && tagsResult.data) setTags(tagsResult.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      console.error('Failed to load contacts:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      loadContacts();
    }, 300);

    return () => clearTimeout(timer);
  }, [currentBusiness, search]);

  async function handleCreateTag(input: { name: string; color: string }): Promise<CrmTag | null> {
    if (!currentBusiness) return null;
    const result = await createTag(currentBusiness.id, input);
    if (result.success && result.data) {
      setTags((prev) => [...prev, result.data!].sort((a, b) => a.name.localeCompare(b.name)));
      return result.data;
    }
    alert(result.error?.message || 'Failed to create tag');
    return null;
  }

  async function handleDeleteTag(tagId: string) {
    if (!currentBusiness) return;
    const result = await deleteTag(currentBusiness.id, tagId);
    if (result.success) {
      setTags((prev) => prev.filter((t) => t.id !== tagId));
      setContactTagsMap((prev) => {
        const next: Record<string, CrmTag[]> = {};
        for (const [contactId, contactTagList] of Object.entries(prev)) {
          next[contactId] = contactTagList.filter((t) => t.id !== tagId);
        }
        return next;
      });
    } else {
      alert(result.error?.message || 'Failed to delete tag');
    }
  }

  async function handleContactTagsChange(contactId: string, tagIds: string[]) {
    setContactTagsMap((prev) => ({ ...prev, [contactId]: tags.filter((t) => tagIds.includes(t.id)) }));
    const result = await setContactTags(contactId, tagIds);
    if (!result.success) {
      alert(result.error?.message || 'Failed to update tags');
      loadContacts();
    }
  }

  async function handleDeleteContact(contactId: string) {
    if (!currentBusiness) return;
    if (!confirm('Delete this contact? This cannot be undone.')) return;

    setOpenMenuId(null);
    const result = await deleteContact(currentBusiness.id, contactId);
    if (result.success) {
      setContacts((prev) => prev.filter((c) => c.id !== contactId));
    } else {
      alert(result.error?.message || 'Failed to delete contact');
    }
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-bold text-white">Contacts</h1>
          <p className="text-[#C8FF00]/70 mt-2">Manage your CRM contacts</p>
        </div>
        <button 
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-[#C8FF00] text-[#07070A] rounded-lg font-semibold hover:bg-[#C8FF00]/90 transition">
          <Plus className="w-5 h-5" />
          Add Contact
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-3 h-5 w-5 text-[#C8FF00]/50" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search contacts..."
          className="w-full pl-10 pr-4 py-2.5 bg-[#0E1116] border border-[#C8FF00]/20 rounded-lg text-white placeholder-[#C8FF00]/30 focus:outline-hidden focus:border-[#C8FF00]/60 transition"
        />
      </div>

      {/* Error Alert */}
      {error && (
        <div className="p-4 bg-[#FF6B6B]/10 border border-[#FF6B6B]/20 rounded-lg flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-[#FF6B6B] shrink-0 mt-0.5" />
          <p className="text-[#FF6B6B] text-sm">{error}</p>
        </div>
      )}

      {/* Contacts Table */}
      <div className="bg-[#0E1116] border border-[#C8FF00]/10 rounded-xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center p-12">
            <div className="text-center space-y-4">
              <div className="inline-block w-8 h-8 border-4 border-[#C8FF00]/20 border-t-[#C8FF00] rounded-full animate-spin"></div>
              <p className="text-[#C8FF00]/70">Loading contacts...</p>
            </div>
          </div>
        ) : contacts.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-[#C8FF00]/70 mb-4">No contacts yet</p>
            <button
              onClick={() => setShowModal(true)}
              className="px-4 py-2 bg-[#C8FF00]/20 text-[#C8FF00] rounded-lg font-medium hover:bg-[#C8FF00]/30 transition"
            >
              Add your first contact
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#C8FF00]/10 bg-[#07070A]">
                  <th className="px-6 py-4 text-left text-sm font-semibold text-white">Name</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-white">Email</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-white">Phone</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-white">Status</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-white">Lead Score</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-white">Tags</th>
                  <th className="px-6 py-4 text-right text-sm font-semibold text-white">Actions</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((contact) => (
                  <tr key={contact.id} className="border-b border-[#C8FF00]/10 hover:bg-[#07070A]/50 transition">
                    <td className="px-6 py-4">
                      <div>
                        <p className="font-medium text-white">
                          {contact.first_name} {contact.last_name}
                        </p>
                        <p className="text-sm text-[#C8FF00]/50">{contact.job_title}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-[#C8FF00]/70">{contact.email}</td>
                    <td className="px-6 py-4 text-sm text-[#C8FF00]/70">{contact.phone || '—'}</td>
                    <td className="px-6 py-4">
                      <span className={`text-xs font-semibold px-2 py-1 rounded-sm ${getStatusColor(contact.status)}`}>
                        {contact.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-[#C8FF00]/70">{contact.lead_score || 0}</td>
                    <td className="px-6 py-4">
                      <TagPicker
                        availableTags={tags}
                        selectedTagIds={(contactTags[contact.id] || []).map((t) => t.id)}
                        onChange={(tagIds) => handleContactTagsChange(contact.id, tagIds)}
                        onCreateTag={handleCreateTag}
                        onDeleteTag={handleDeleteTag}
                      />
                    </td>
                    <td className="px-6 py-4 text-right relative">
                      <button
                        onClick={() => setOpenMenuId(openMenuId === contact.id ? null : contact.id)}
                        className="p-2 text-[#C8FF00]/50 hover:text-[#C8FF00] rounded-lg hover:bg-[#C8FF00]/10 transition"
                      >
                        <MoreHorizontal className="w-5 h-5" />
                      </button>
                      {openMenuId === contact.id && (
                        <>
                          {/* Portaled: see components/ui/portal.tsx's doc comment. Only this invisible click-outside catcher needs it -- the menu below stays `absolute` against its own positioned <td> ancestor, unaffected. */}
                          <Portal>
                            <div className="fixed inset-0 z-10" onClick={() => setOpenMenuId(null)} />
                          </Portal>
                          <div className="absolute right-6 top-12 z-20 w-36 rounded-lg border border-[#C8FF00]/20 bg-[#0E1116] py-1 shadow-xl text-left">
                            <button
                              onClick={() => {
                                setOpenMenuId(null);
                                setEditingContact(contact);
                              }}
                              className="w-full px-4 py-2 text-left text-sm text-white hover:bg-[#C8FF00]/10 transition"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => {
                                setOpenMenuId(null);
                                setActivityFor(contact);
                              }}
                              className="w-full px-4 py-2 text-left text-sm text-white hover:bg-[#C8FF00]/10 transition"
                            >
                              Activity
                            </button>
                            <button
                              onClick={() => handleDeleteContact(contact.id)}
                              className="w-full px-4 py-2 text-left text-sm text-red-400 hover:bg-red-500/10 transition"
                            >
                              Delete
                            </button>
                          </div>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Contact Modal */}
      <CreateContactModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSuccess={() => loadContacts()}
      />

      {/* Edit Contact Modal */}
      <CreateContactModal
        isOpen={Boolean(editingContact)}
        contact={editingContact}
        onClose={() => setEditingContact(null)}
        onSuccess={() => loadContacts()}
      />

      {/* Activity Timeline */}
      {activityFor && currentBusiness && (
        <ActivityTimeline
          businessId={currentBusiness.id}
          contactId={activityFor.id}
          title={`Activity — ${activityFor.first_name} ${activityFor.last_name}`}
          onClose={() => setActivityFor(null)}
        />
      )}
    </div>
  );
}

function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    lead: 'bg-blue-500/20 text-blue-400',
    prospect: 'bg-purple-500/20 text-purple-400',
    customer: 'bg-green-500/20 text-green-400',
    inactive: 'bg-gray-500/20 text-gray-400',
    archived: 'bg-red-500/20 text-red-400',
  };
  return colors[status] || 'bg-[#C8FF00]/20 text-[#C8FF00]';
}


