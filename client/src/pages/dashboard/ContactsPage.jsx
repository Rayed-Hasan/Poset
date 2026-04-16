import { useState } from 'react';
import { Search, Users, MessageCircle } from 'lucide-react';
import { useLeads } from '../../hooks/useApi';

export default function ContactsPage() {
  const [query, setQuery] = useState('');

  const { data: leadsResponse, isLoading, isError } = useLeads({
    search: query || undefined,
    limit: 100,
    sort: 'created_at',
    order: 'desc',
  });

  const contacts = (leadsResponse?.data || []).filter(
    (lead) => lead.name || lead.email || lead.phone
  );

  return (
    <div className="animate-fade-in-up pb-12">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.5px] text-text-primary">Contacts</h1>
          <p className="text-[13px] text-text-muted">
            Recent customer identities captured across your channels.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-white px-3 py-1.5 text-[11px] font-bold text-text-secondary">
          {contacts.length.toLocaleString()} contacts
        </div>
      </div>

      <div className="rounded-xl border border-border bg-white shadow-sm">
        <div className="border-b border-sb bg-main/20 p-4">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-light" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search contacts by name or email"
              className="w-full rounded-lg border border-border bg-white py-2 pl-9 pr-3 text-[12.5px] text-text-primary outline-none focus:border-text-primary"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="divide-y divide-shell">
            {[1, 2, 3, 4, 5].map((item) => (
              <div key={item} className="flex items-center justify-between px-4 py-3">
                <div className="space-y-2">
                  <div className="h-3.5 w-36 animate-pulse rounded bg-main" />
                  <div className="h-3 w-44 animate-pulse rounded bg-main/80" />
                </div>
                <div className="h-6 w-20 animate-pulse rounded-full bg-main" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-[12px] font-medium text-text-muted">
            Could not load contacts right now.
          </div>
        ) : contacts.length === 0 ? (
          <div className="p-10 text-center">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-main text-text-light">
              <Users size={18} />
            </div>
            <p className="text-[13px] font-bold text-text-primary">No contacts found</p>
            <p className="mt-1 text-[12px] font-medium text-text-muted">
              Start new conversations in Inbox and contacts will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-shell">
            {contacts.map((contact) => (
              <div key={contact.id} className="flex items-center justify-between px-4 py-3 hover:bg-main/20">
                <div>
                  <p className="text-[12.5px] font-bold text-text-primary">
                    {contact.name || contact.email || contact.phone || 'Unknown Contact'}
                  </p>
                  <p className="text-[11px] font-medium text-text-muted">
                    {contact.email || contact.phone || 'No direct contact details'}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1 rounded-full bg-main px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-text-secondary">
                    <MessageCircle size={10} /> {contact.channel || 'web_widget'}
                  </span>
                  <span className="text-[11px] font-bold text-text-muted">Score {contact.score ?? 0}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
