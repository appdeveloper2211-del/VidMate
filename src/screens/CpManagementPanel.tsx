import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  Check,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Users,
  X,
  FileText,
  Coins,
} from 'lucide-react';
import {
  CpApplication,
  CpDashboardData,
  CpProfile,
  ProgramStatus,
} from '../types';
import {
  applyForCpApi,
  createAdminCpProfileApi,
  fetchCpDashboardApi,
  fetchMyCpStatusApi,
  recordAdminCpCommissionApi,
  reviewAdminCpApplicationApi,
  setAdminCpStatusApi,
} from '../services/permissionsApi';

const STATUS_STYLES: Record<ProgramStatus, string> = {
  active: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/40',
  pending: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40',
  disabled: 'bg-slate-500/15 text-slate-600 dark:text-zinc-300 border-slate-400/40',
  suspended: 'bg-red-500/15 text-red-600 dark:text-red-300 border-red-500/40',
  rejected: 'bg-red-500/15 text-red-600 dark:text-red-300 border-red-500/40',
};

interface CpManagementPanelProps {
  mode: 'admin' | 'portal';
  onBack?: () => void;
  defaultName?: string;
  defaultEmail?: string;
}

export const CpManagementPanel: React.FC<CpManagementPanelProps> = ({
  mode,
  onBack,
  defaultName = '',
  defaultEmail = '',
}) => {
  const [subTab, setSubTab] = useState<'overview' | 'profiles' | 'applications' | 'ledger' | 'audit'>(
    mode === 'admin' ? 'overview' : 'overview'
  );
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState<CpDashboardData | null>(null);
  const [myProfile, setMyProfile] = useState<CpProfile | null>(null);
  const [myApp, setMyApp] = useState<CpApplication | null>(null);
  const [accessDenied, setAccessDenied] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProgramStatus>('all');
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  // Forms
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newCp, setNewCp] = useState({
    userId: '',
    name: '',
    email: '',
    representativeName: '',
    representativeContact: '',
    notes: '',
  });
  const [showLedgerForm, setShowLedgerForm] = useState(false);
  const [ledgerForm, setLedgerForm] = useState({
    cpId: '',
    amount: '',
    currency: 'COINS' as 'COINS' | 'USD',
    status: 'pending_confirmation' as 'pending_confirmation' | 'recorded',
    reference: '',
    note: '',
  });
  const [applyForm, setApplyForm] = useState({
    name: defaultName,
    email: defaultEmail,
    representativeName: '',
    representativeContact: '',
    note: '',
  });
  const [busy, setBusy] = useState(false);

  const notify = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 2600);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setAccessDenied(false);
    try {
      if (mode === 'portal') {
        const me = await fetchMyCpStatusApi();
        setMyProfile(me.profile);
        setMyApp(me.application);
        if (!me.profile || me.profile.status !== 'active') {
          setDashboard(null);
          setLoading(false);
          return;
        }
      }
      const res = await fetchCpDashboardApi();
      if (!res.ok || !res.data) {
        if (mode === 'portal') {
          setAccessDenied(true);
        } else {
          notify(res.error || 'Failed to load CP dashboard', 'err');
        }
        setDashboard(null);
      } else {
        setDashboard(res.data);
      }
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredProfiles = useMemo(() => {
    const list = dashboard?.profiles || [];
    const q = search.trim().toLowerCase();
    return list.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.userId.toLowerCase().includes(q)
      );
    });
  }, [dashboard?.profiles, search, statusFilter]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyForm.note.trim()) {
      notify('Please include a brief note in your CP application.', 'err');
      return;
    }
    setBusy(true);
    const res = await applyForCpApi(applyForm);
    setBusy(false);
    if (!res.ok) {
      notify(res.error || 'Could not submit application', 'err');
      return;
    }
    notify('CP application submitted for review');
    void loadData();
  };

  const handleReviewApp = async (id: string, decision: 'approve' | 'reject') => {
    setBusy(true);
    const res = await reviewAdminCpApplicationApi(id, { decision });
    setBusy(false);
    if (!res.ok) {
      notify(res.error || 'Review failed', 'err');
      return;
    }
    notify(decision === 'approve' ? 'CP application approved' : 'CP application rejected');
    void loadData();
  };

  const handleCreateCp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await createAdminCpProfileApi(newCp);
    setBusy(false);
    if (!res.ok) {
      notify(res.error || 'Could not create CP profile', 'err');
      return;
    }
    setShowCreateForm(false);
    setNewCp({ userId: '', name: '', email: '', representativeName: '', representativeContact: '', notes: '' });
    notify('CP profile created');
    void loadData();
  };

  const handleStatusChange = async (id: string, status: ProgramStatus) => {
    setBusy(true);
    const res = await setAdminCpStatusApi(id, status, `Updated to ${status}`);
    setBusy(false);
    if (!res.ok) {
      notify(res.error || 'Status update failed', 'err');
      return;
    }
    notify(`CP status set to ${status}`);
    void loadData();
  };

  const handleRecordCommission = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(ledgerForm.amount);
    if (!ledgerForm.cpId || !Number.isFinite(amount) || amount < 0) {
      notify('Select a CP profile and valid non-negative amount.', 'err');
      return;
    }
    setBusy(true);
    const res = await recordAdminCpCommissionApi({
      cpId: ledgerForm.cpId,
      amount,
      currency: ledgerForm.currency,
      status: ledgerForm.status,
      reference: ledgerForm.reference,
      note: ledgerForm.note || 'Manual entry — commission rules pending owner confirmation',
    });
    setBusy(false);
    if (!res.ok) {
      notify(res.error || 'Could not record entry', 'err');
      return;
    }
    setShowLedgerForm(false);
    setLedgerForm({
      cpId: '',
      amount: '',
      currency: 'COINS',
      status: 'pending_confirmation',
      reference: '',
      note: '',
    });
    notify('CP ledger record saved');
    void loadData();
  };

  const wrapperClass =
    mode === 'portal'
      ? 'flex-1 flex flex-col vm-bg-app overflow-hidden relative'
      : 'space-y-3 relative';

  // Portal view for users who do not yet have an active CP profile
  if (mode === 'portal' && !loading && (!myProfile || myProfile.status !== 'active' || accessDenied)) {
    return (
      <div className={wrapperClass}>
        <header className="px-4 pt-3 pb-2.5 flex items-center justify-between border-b vm-divider shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-8 h-8 rounded-full vm-card flex items-center justify-center text-slate-700 dark:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-1.5">
            <Briefcase className="w-4 h-4 text-[#F5B82E]" />
            <h1 className="text-sm font-display font-bold text-slate-900 dark:text-white">
              CP Portal
            </h1>
          </div>
          <div className="w-8" />
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 no-scrollbar">
          {myProfile && myProfile.status !== 'active' ? (
            <div className="vm-card rounded-2xl p-4 space-y-2 text-center">
              <Shield className="w-8 h-8 text-amber-500 mx-auto" />
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                CP Account {myProfile.status.toUpperCase()}
              </div>
              <p className="text-xs text-slate-600 dark:text-zinc-300">
                Your CP profile ({myProfile.code}) is currently <strong>{myProfile.status}</strong>. Contact the administrator if you believe this is an error.
              </p>
            </div>
          ) : myApp && myApp.status === 'pending' ? (
            <div className="vm-card-gold rounded-2xl p-4 space-y-2 text-center">
              <FileText className="w-8 h-8 text-[#F5B82E] mx-auto" />
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                CP Application Pending
              </div>
              <p className="text-xs text-slate-600 dark:text-zinc-300">
                Your application submitted on {new Date(myApp.createdAt).toLocaleDateString()} is waiting for Super Admin review.
              </p>
            </div>
          ) : (
            <form onSubmit={handleApply} className="vm-card rounded-2xl p-4 space-y-3">
              <div className="space-y-1">
                <div className="text-sm font-display font-bold text-slate-900 dark:text-white">
                  Apply for CP Role
                </div>
                <p className="text-[11px] text-slate-600 dark:text-zinc-400">
                  CP is a separate role from GenC. Submit your details below for Super Admin approval.
                </p>
              </div>
              <input
                type="text"
                value={applyForm.name}
                onChange={(e) => setApplyForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Full Name / Organization"
                className="w-full h-9 px-3 rounded-xl vm-input text-xs"
              />
              <input
                type="email"
                value={applyForm.email}
                onChange={(e) => setApplyForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="Contact Email"
                className="w-full h-9 px-3 rounded-xl vm-input text-xs"
              />
              <input
                type="text"
                value={applyForm.representativeName}
                onChange={(e) => setApplyForm((p) => ({ ...p, representativeName: e.target.value }))}
                placeholder="Representative Name (optional)"
                className="w-full h-9 px-3 rounded-xl vm-input text-xs"
              />
              <input
                type="text"
                value={applyForm.representativeContact}
                onChange={(e) => setApplyForm((p) => ({ ...p, representativeContact: e.target.value }))}
                placeholder="Representative Contact (optional)"
                className="w-full h-9 px-3 rounded-xl vm-input text-xs"
              />
              <textarea
                rows={3}
                value={applyForm.note}
                onChange={(e) => setApplyForm((p) => ({ ...p, note: e.target.value }))}
                placeholder="Briefly describe your CP proposal and experience..."
                className="w-full p-3 rounded-xl vm-input text-xs resize-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full h-10 rounded-xl vm-gloss-red text-xs font-extrabold text-white disabled:opacity-60"
              >
                {busy ? 'Submitting...' : 'Submit CP Application'}
              </button>
            </form>
          )}
        </div>

        {toast && (
          <div
            className={`absolute top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full text-xs font-extrabold shadow-lg whitespace-nowrap ${
              toast.tone === 'err' ? 'bg-red-600 text-white' : 'vm-gloss-gold'
            }`}
          >
            {toast.text}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={wrapperClass}>
      {mode === 'portal' && (
        <header className="px-4 pt-3 pb-2.5 flex items-center justify-between border-b vm-divider shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-8 h-8 rounded-full vm-card flex items-center justify-center text-slate-700 dark:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-1.5">
            <Briefcase className="w-4 h-4 text-[#F5B82E]" />
            <h1 className="text-sm font-display font-bold text-slate-900 dark:text-white">
              CP Dashboard {dashboard?.profile ? `· ${dashboard.profile.code}` : ''}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            aria-label="Refresh CP Data"
            className="w-8 h-8 rounded-full vm-card flex items-center justify-center text-slate-700 dark:text-white"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </header>
      )}

      <div className={mode === 'portal' ? 'flex-1 overflow-y-auto px-3.5 py-3 space-y-3 no-scrollbar' : 'space-y-3'}>
        {/* Header Banner */}
        <div className="vm-card-gold rounded-2xl p-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-display font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-[#F5B82E]" />
              <span>CP Management Module (Separate from GenC)</span>
            </div>
            <div className="text-[10px] text-slate-600 dark:text-zinc-300 mt-0.5">
              Commission percentages & eligibility rules await owner confirmation. Ledger records are manual.
            </div>
          </div>
          {mode === 'admin' && (
            <button
              type="button"
              onClick={() => void loadData()}
              className="w-8 h-8 rounded-full vm-card flex items-center justify-center shrink-0"
              aria-label="Refresh"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Sub-Navigation */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'profiles', label: mode === 'admin' ? 'CP Profiles' : 'My Profile' },
              ...(mode === 'admin' ? [{ id: 'applications', label: `Apps (${dashboard?.metrics.pendingApplications || 0})` }] : []),
              { id: 'ledger', label: 'Ledger' },
              { id: 'audit', label: 'Audit Logs' },
            ] as Array<{ id: typeof subTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-colors ${
                subTab === t.id
                  ? 'vm-gloss-red text-white'
                  : 'vm-card text-slate-600 dark:text-zinc-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-zinc-400">
            Loading CP records...
          </div>
        ) : (
          <>
            {subTab === 'overview' && dashboard && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="vm-card rounded-2xl p-3">
                    <div className="text-[10px] text-slate-500 dark:text-zinc-400">Active CP Profiles</div>
                    <div className="text-lg font-black font-mono-num text-slate-900 dark:text-white">
                      {dashboard.metrics.activeProfiles} / {dashboard.metrics.totalProfiles}
                    </div>
                  </div>
                  <div className="vm-card rounded-2xl p-3">
                    <div className="text-[10px] text-slate-500 dark:text-zinc-400">Pending Applications</div>
                    <div className="text-lg font-black font-mono-num text-amber-500">
                      {dashboard.metrics.pendingApplications}
                    </div>
                  </div>
                  <div className="vm-card rounded-2xl p-3">
                    <div className="text-[10px] text-slate-500 dark:text-zinc-400">Assigned Agencies</div>
                    <div className="text-lg font-black font-mono-num text-slate-900 dark:text-white">
                      {dashboard.metrics.assignedAgenciesCount}
                    </div>
                  </div>
                  <div className="vm-card rounded-2xl p-3">
                    <div className="text-[10px] text-slate-500 dark:text-zinc-400">Recorded Ledger Total</div>
                    <div className="text-lg font-black font-mono-num text-emerald-500">
                      {dashboard.metrics.totalRecordedAmount.toLocaleString()}
                    </div>
                  </div>
                </div>

                {dashboard.assignedAgencies.length > 0 && (
                  <div className="vm-card rounded-2xl p-3 space-y-2">
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#F5B82E]" />
                      Assigned Agencies (Reference Summary)
                    </div>
                    {dashboard.assignedAgencies.map((a) => (
                      <div key={a.id} className="flex items-center justify-between text-xs border-t vm-divider pt-1.5">
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">{a.name}</div>
                          <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                            {a.agencyCode} · {a.region} · {a.hostsCount} hosts
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${STATUS_STYLES[a.status]}`}>
                          {a.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {subTab === 'profiles' && (
              <div className="space-y-2.5">
                {mode === 'admin' && (
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search CP name, code, UID..."
                        className="w-full h-9 pl-8 pr-3 rounded-xl vm-input text-xs"
                      />
                    </div>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as 'all' | ProgramStatus)}
                      className="h-9 px-2 rounded-xl vm-input text-[11px]"
                    >
                      <option value="all">All</option>
                      <option value="active">Active</option>
                      <option value="disabled">Disabled</option>
                      <option value="suspended">Suspended</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setShowCreateForm((v) => !v)}
                      className="h-9 px-3 rounded-xl vm-gloss-red text-[11px] font-bold text-white inline-flex items-center gap-1 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>
                )}

                {showCreateForm && mode === 'admin' && (
                  <form onSubmit={handleCreateCp} className="vm-card rounded-2xl p-3 space-y-2">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Create CP Profile</div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={newCp.userId}
                        onChange={(e) => setNewCp((p) => ({ ...p, userId: e.target.value }))}
                        placeholder="User UID *"
                        className="h-8 px-2.5 rounded-lg vm-input text-xs"
                      />
                      <input
                        type="text"
                        required
                        value={newCp.name}
                        onChange={(e) => setNewCp((p) => ({ ...p, name: e.target.value }))}
                        placeholder="CP Name *"
                        className="h-8 px-2.5 rounded-lg vm-input text-xs"
                      />
                      <input
                        type="email"
                        value={newCp.email}
                        onChange={(e) => setNewCp((p) => ({ ...p, email: e.target.value }))}
                        placeholder="Email"
                        className="h-8 px-2.5 rounded-lg vm-input text-xs"
                      />
                      <input
                        type="text"
                        value={newCp.representativeName}
                        onChange={(e) => setNewCp((p) => ({ ...p, representativeName: e.target.value }))}
                        placeholder="Representative"
                        className="h-8 px-2.5 rounded-lg vm-input text-xs"
                      />
                    </div>
                    <input
                      type="text"
                      value={newCp.notes}
                      onChange={(e) => setNewCp((p) => ({ ...p, notes: e.target.value }))}
                      placeholder="Notes (optional)"
                      className="w-full h-8 px-2.5 rounded-lg vm-input text-xs"
                    />
                    <div className="flex gap-2">
                      <button type="submit" disabled={busy} className="flex-1 h-8 rounded-lg vm-gloss-red text-xs font-bold text-white">
                        Save CP
                      </button>
                      <button type="button" onClick={() => setShowCreateForm(false)} className="px-3 h-8 rounded-lg vm-card text-xs">
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {filteredProfiles.length === 0 ? (
                  <div className="vm-card rounded-2xl p-5 text-center text-xs text-slate-500 dark:text-zinc-400">
                    No CP profiles found.
                  </div>
                ) : (
                  filteredProfiles.map((p) => (
                    <div key={p.id} className="vm-card rounded-2xl p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {p.name} <span className="text-[10px] font-mono-num text-[#F5B82E]">({p.code})</span>
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">
                            UID: {p.userId} {p.email ? `· ${p.email}` : ''}
                          </div>
                          {(p.representativeName || p.representativeContact) && (
                            <div className="text-[10px] text-slate-600 dark:text-zinc-300 mt-0.5">
                              Rep: {p.representativeName || '—'} {p.representativeContact ? `(${p.representativeContact})` : ''}
                            </div>
                          )}
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border shrink-0 ${STATUS_STYLES[p.status]}`}>
                          {p.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-zinc-400 border-t vm-divider pt-1.5">
                        <span>Agencies: {p.assignedAgencyIds.length} · Users: {p.managedUserIds.length}</span>
                        <span className="font-mono-num font-bold text-emerald-500">
                          Total: {p.totalRecordedAmount.toLocaleString()}
                        </span>
                      </div>
                      {mode === 'admin' && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {p.status !== 'active' && (
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(p.id, 'active')}
                              className="px-2.5 py-1 rounded-full bg-emerald-600 text-[10px] font-bold text-white"
                            >
                              Activate
                            </button>
                          )}
                          {p.status !== 'disabled' && (
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(p.id, 'disabled')}
                              className="px-2.5 py-1 rounded-full bg-zinc-700 text-[10px] font-bold text-white"
                            >
                              Disable
                            </button>
                          )}
                          {p.status !== 'suspended' && (
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(p.id, 'suspended')}
                              className="px-2.5 py-1 rounded-full bg-red-600 text-[10px] font-bold text-white"
                            >
                              Suspend
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {subTab === 'applications' && mode === 'admin' && (
              <div className="space-y-2.5">
                {(dashboard?.applications || []).length === 0 ? (
                  <div className="vm-card rounded-2xl p-5 text-center text-xs text-slate-500 dark:text-zinc-400">
                    No CP applications yet.
                  </div>
                ) : (
                  (dashboard?.applications || []).map((app) => (
                    <div key={app.id} className="vm-card rounded-2xl p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">{app.name}</div>
                          <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                            {app.email || app.userId}
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${STATUS_STYLES[app.status === 'approved' ? 'active' : app.status]}`}>
                          {app.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-zinc-300">{app.note}</p>
                      {app.status === 'pending' && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleReviewApp(app.id, 'approve')}
                            className="flex-1 h-8 rounded-xl bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleReviewApp(app.id, 'reject')}
                            className="flex-1 h-8 rounded-xl bg-red-600 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1"
                          >
                            <X className="w-3.5 h-3.5" /> Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {subTab === 'ledger' && (
              <div className="space-y-2.5">
                {mode === 'admin' && (
                  <button
                    type="button"
                    onClick={() => setShowLedgerForm((v) => !v)}
                    className="w-full h-9 rounded-xl vm-gloss-gold text-xs font-extrabold inline-flex items-center justify-center gap-1"
                  >
                    <Coins className="w-3.5 h-3.5" /> Record Manual CP Entry
                  </button>
                )}

                {showLedgerForm && mode === 'admin' && (
                  <form onSubmit={handleRecordCommission} className="vm-card rounded-2xl p-3 space-y-2">
                    <select
                      required
                      value={ledgerForm.cpId}
                      onChange={(e) => setLedgerForm((p) => ({ ...p, cpId: e.target.value }))}
                      className="w-full h-8 px-2.5 rounded-lg vm-input text-xs"
                    >
                      <option value="">Select CP Profile *</option>
                      {(dashboard?.profiles || []).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.code})
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        required
                        value={ledgerForm.amount}
                        onChange={(e) => setLedgerForm((p) => ({ ...p, amount: e.target.value }))}
                        placeholder="Amount"
                        className="h-8 px-2 rounded-lg vm-input text-xs font-mono-num"
                      />
                      <select
                        value={ledgerForm.currency}
                        onChange={(e) => setLedgerForm((p) => ({ ...p, currency: e.target.value as 'COINS' | 'USD' }))}
                        className="h-8 px-2 rounded-lg vm-input text-xs"
                      >
                        <option value="COINS">COINS</option>
                        <option value="USD">USD</option>
                      </select>
                      <select
                        value={ledgerForm.status}
                        onChange={(e) =>
                          setLedgerForm((p) => ({
                            ...p,
                            status: e.target.value as 'pending_confirmation' | 'recorded',
                          }))
                        }
                        className="h-8 px-2 rounded-lg vm-input text-xs"
                      >
                        <option value="pending_confirmation">Pending</option>
                        <option value="recorded">Recorded</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      value={ledgerForm.note}
                      onChange={(e) => setLedgerForm((p) => ({ ...p, note: e.target.value }))}
                      placeholder="Note / Reference"
                      className="w-full h-8 px-2.5 rounded-lg vm-input text-xs"
                    />
                    <button type="submit" disabled={busy} className="w-full h-8 rounded-lg vm-gloss-red text-xs font-bold text-white">
                      Save Entry
                    </button>
                  </form>
                )}

                {(dashboard?.commissions || []).length === 0 ? (
                  <div className="vm-card rounded-2xl p-5 text-center text-xs text-slate-500 dark:text-zinc-400">
                    No CP commission ledger entries yet.
                  </div>
                ) : (
                  (dashboard?.commissions || []).map((c) => (
                    <div key={c.id} className="vm-card rounded-2xl p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{c.cpName}</div>
                        <div className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">{c.note}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-black font-mono-num text-emerald-500">
                          {c.amount.toLocaleString()} {c.currency}
                        </div>
                        <div className="text-[9px] text-amber-500 font-bold">{c.status}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {subTab === 'audit' && (
              <div className="space-y-1.5">
                {(dashboard?.auditLogs || []).length === 0 ? (
                  <div className="vm-card rounded-2xl p-5 text-center text-xs text-slate-500 dark:text-zinc-400">
                    No CP audit entries yet.
                  </div>
                ) : (
                  (dashboard?.auditLogs || []).map((log) => (
                    <div key={log.id} className="vm-card rounded-xl p-2.5 text-[10px] space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">{log.action}</span>
                        <span className={log.allowed ? 'text-emerald-500 font-bold' : 'text-red-500 font-bold'}>
                          {log.allowed ? 'ALLOW' : 'DENY'}
                        </span>
                      </div>
                      <div className="text-slate-500 dark:text-zinc-400">{log.details}</div>
                      <div className="text-[9px] text-slate-400 font-mono-num">
                        {new Date(log.timestamp).toLocaleString()} · {log.actorEmail || log.actorUid}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </div>

      {toast && (
        <div
          className={`absolute top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full text-xs font-extrabold shadow-lg whitespace-nowrap ${
            toast.tone === 'err' ? 'bg-red-600 text-white' : 'vm-gloss-gold'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
};
