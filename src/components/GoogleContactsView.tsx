import React, { useState, useEffect } from 'react';
import {
  Users,
  UserPlus,
  Search,
  Phone,
  Mail,
  Building2,
  Trash2,
  RefreshCw,
  X,
  ExternalLink,
  User,
  AlertCircle
} from 'lucide-react';
import {
  fetchGoogleContacts,
  createGoogleContact,
  deleteGoogleContact,
  GoogleContactItem
} from '../lib/workspace';

interface GoogleContactsViewProps {
  token: string | null;
  onOpenConfirm: (config: {
    title: string;
    description: string;
    confirmText: string;
    isDestructive: boolean;
    onConfirm: () => Promise<void>;
  }) => void;
  showToast: (msg: string, isErr?: boolean) => void;
  onSyncWorkspace?: () => void;
}

export function GoogleContactsView({ token, onOpenConfirm, showToast, onSyncWorkspace }: GoogleContactsViewProps) {
  const [contacts, setContacts] = useState<GoogleContactItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  // New Contact Creator
  const [isNewContactOpen, setIsNewContactOpen] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [company, setCompany] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const loadContacts = async (query = searchQuery) => {
    if (!token) return;
    setLoading(true);
    try {
      const items = await fetchGoogleContacts(token, query);
      setContacts(items);
      setAuthError(null);
    } catch (err: any) {
      const msg = err.message || 'Error loading Google Contacts';
      if (msg.toLowerCase().includes('scope') || msg.includes('401') || msg.includes('403') || msg.toLowerCase().includes('credential')) {
        setAuthError(msg);
      }
      showToast(msg, true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      loadContacts();
    }
  }, [token]);

  const handleCreateContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim()) {
      showToast('First name is required', true);
      return;
    }

    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
    onOpenConfirm({
      title: 'Create Google Contact',
      description: `Add "${fullName}" to your Google Contacts with email "${email || 'N/A'}" and phone "${phone || 'N/A'}"?`,
      confirmText: 'Add Contact',
      isDestructive: false,
      onConfirm: async () => {
        if (!token) return;
        setIsCreating(true);
        try {
          await createGoogleContact(token, {
            givenName: firstName.trim(),
            familyName: lastName.trim() || undefined,
            email: email.trim() || undefined,
            phone: phone.trim() || undefined,
            jobTitle: jobTitle.trim() || undefined,
            company: company.trim() || undefined
          });
          showToast(`Contact "${fullName}" added successfully!`);
          setFirstName('');
          setLastName('');
          setEmail('');
          setPhone('');
          setJobTitle('');
          setCompany('');
          setIsNewContactOpen(false);
          loadContacts();
        } catch (err: any) {
          showToast(err.message || 'Failed to create contact', true);
        } finally {
          setIsCreating(false);
        }
      }
    });
  };

  const requestDeleteContact = (contact: GoogleContactItem) => {
    onOpenConfirm({
      title: 'Delete Google Contact',
      description: `Are you sure you want to delete "${contact.name || 'this contact'}" from your Google Contacts? This cannot be undone.`,
      confirmText: 'Delete Contact',
      isDestructive: true,
      onConfirm: async () => {
        if (!token) return;
        try {
          await deleteGoogleContact(token, contact.resourceName);
          showToast('Contact deleted');
          setContacts(prev => prev.filter(c => c.resourceName !== contact.resourceName));
        } catch (err: any) {
          showToast(err.message || 'Failed to delete contact', true);
        }
      }
    });
  };

  return (
    <div className="h-full flex flex-col space-y-3">
      {/* Top bar: Search & Add */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
          <input
            type="text"
            placeholder="Search Contacts by name, email, company..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && loadContacts(searchQuery)}
            className="w-full pl-8 pr-3 py-1.5 bg-white/5 border border-white/10 rounded-xl text-xs text-white placeholder-white/40 focus:outline-none focus:border-amber-500/50"
          />
        </div>

        <button
          onClick={() => loadContacts(searchQuery)}
          disabled={loading}
          className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white transition-colors"
          title="Refresh Contacts"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-amber-400' : ''}`} />
        </button>

        <button
          onClick={() => setIsNewContactOpen(prev => !prev)}
          className="flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-medium transition-all shadow-sm whitespace-nowrap"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>New Contact</span>
        </button>
      </div>

      {/* Auth / Scope Error Banner */}
      {authError && (
        <div className="flex items-center justify-between gap-3 p-3 bg-amber-500/15 border border-amber-500/30 rounded-xl text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Google Contacts authorization required or expired.</span>
          </div>
          {onSyncWorkspace && (
            <button
              onClick={onSyncWorkspace}
              className="px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-[11px] font-medium transition-colors shrink-0"
            >
              Re-sync Account
            </button>
          )}
        </div>
      )}

      {/* New Contact Modal/Drawer */}
      {isNewContactOpen && (
        <form
          onSubmit={handleCreateContactSubmit}
          className="p-3.5 bg-amber-950/20 border border-amber-500/30 rounded-2xl space-y-2.5 text-xs shadow-md animate-fadeIn"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-amber-200">Add New Google Contact</span>
            <button
              type="button"
              onClick={() => setIsNewContactOpen(false)}
              className="text-white/40 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              required
              placeholder="First Name *"
              value={firstName}
              onChange={e => setFirstName(e.target.value)}
              className="px-3 py-1.5 bg-black/40 border border-white/10 rounded-xl text-white focus:outline-none focus:border-amber-500/50"
            />
            <input
              type="text"
              placeholder="Last Name"
              value={lastName}
              onChange={e => setLastName(e.target.value)}
              className="px-3 py-1.5 bg-black/40 border border-white/10 rounded-xl text-white focus:outline-none focus:border-amber-500/50"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="email"
              placeholder="Email Address"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="px-3 py-1.5 bg-black/40 border border-white/10 rounded-xl text-white focus:outline-none focus:border-amber-500/50"
            />
            <input
              type="tel"
              placeholder="Phone Number"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              className="px-3 py-1.5 bg-black/40 border border-white/10 rounded-xl text-white focus:outline-none focus:border-amber-500/50"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Job Title"
              value={jobTitle}
              onChange={e => setJobTitle(e.target.value)}
              className="px-3 py-1.5 bg-black/40 border border-white/10 rounded-xl text-white focus:outline-none focus:border-amber-500/50"
            />
            <input
              type="text"
              placeholder="Company / Organization"
              value={company}
              onChange={e => setCompany(e.target.value)}
              className="px-3 py-1.5 bg-black/40 border border-white/10 rounded-xl text-white focus:outline-none focus:border-amber-500/50"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isCreating || !firstName.trim()}
              className="px-4 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-medium transition-all disabled:opacity-50"
            >
              {isCreating ? 'Adding...' : 'Save to Google Contacts'}
            </button>
          </div>
        </form>
      )}

      {/* Contact Cards Grid */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
        {loading ? (
          <div className="flex flex-col items-center justify-center h-48 text-white/40 text-xs gap-2">
            <RefreshCw className="w-5 h-5 animate-spin text-amber-400" />
            <span>Loading Google Contacts...</span>
          </div>
        ) : contacts.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-white/40 text-xs gap-2 border border-dashed border-white/10 rounded-2xl">
            <Users className="w-8 h-8 text-white/20" />
            <span>No Google Contacts found. Click &quot;New Contact&quot; to add someone.</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {contacts.map((c, idx) => (
              <div
                key={`${c.resourceName || c.email || c.name || 'contact'}-${idx}`}
                className="p-3.5 bg-white/5 hover:bg-white/[0.07] border border-white/10 rounded-2xl flex flex-col justify-between space-y-2 group transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {c.photoUrl ? (
                      <img
                        src={c.photoUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full border border-white/10 flex-shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center justify-center font-semibold text-xs flex-shrink-0">
                        {c.name ? c.name.charAt(0).toUpperCase() : <User className="w-4 h-4" />}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h4 className="text-xs font-semibold text-white truncate">{c.name}</h4>
                      {(c.jobTitle || c.company) && (
                        <p className="text-[10px] text-amber-300/80 truncate">
                          {[c.jobTitle, c.company].filter(Boolean).join(' • ')}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => requestDeleteContact(c)}
                    className="p-1 rounded-lg text-white/30 hover:text-red-400 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Delete Contact"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1 pt-1 border-t border-white/5 text-[11px] text-white/60">
                  {c.email && (
                    <div className="flex items-center gap-1.5 truncate">
                      <Mail className="w-3 h-3 text-red-400/80 flex-shrink-0" />
                      <a href={`mailto:${c.email}`} className="truncate hover:text-white">
                        {c.email}
                      </a>
                    </div>
                  )}
                  {c.phone && (
                    <div className="flex items-center gap-1.5 truncate">
                      <Phone className="w-3 h-3 text-emerald-400/80 flex-shrink-0" />
                      <a href={`tel:${c.phone}`} className="truncate hover:text-white">
                        {c.phone}
                      </a>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
