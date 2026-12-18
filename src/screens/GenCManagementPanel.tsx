import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  Globe2,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Shield,
  TrendingUp,
  Users,
  X,
  FileText,
} from 'lucide-react';
import {
  GenCAgencyRecord,
  GenCApplication,
  GenCDashboardData,
  GenCProfile,
  ProgramStatus,
} from '../types';
import {
  applyForGenCApi,
  createAdminGenCProfileApi,
  createGenCAgencyApi,
  fetchGenCAgenciesDirectoryApi,
  fetchGenCDashboardApi,
  fetchMyGenCStatusApi,
  reviewAdminGenCApplicationApi,
  setAdminGenCStatusApi,
  setGenCAgencyStatusApi,
} from '../services/permissionsApi';

const STATUS_STYLES: Record<ProgramStatus, string> = {
  active: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/40',
  pending: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40',
  disabled: 'bg-slate-500/15 text-slate-600 dark:text-zinc-300 border-slate-400/40',
  suspended: 'bg-red-500/15 text-red-600 dark:text-red-300 border-red-500/40',
  rejected: 'bg-red-500/15 text-red-600 dark:text-red-300 border-red-500/40',
};

interface GenCManagementPanelProps {
  mode: 'admin' | 'portal';
  onBack?: () => void;
  defaultName?: string;
  defaultEmail?: string;
}

export const GenCManagementPanel: React.FC<GenCManagementPanelProps> = ({
  mode,
  onBack,
  defaultName = '',
  defaultEmail = '',
}) => {
  const [subTab, setSubTab] = useState<'agencies' | 'profiles' | 'applications' | 'audit'>(
    'agencies'
  );
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState<GenCDashboardData | null>(null);
  const [directoryAgencies, setDirectoryAgencies] = useState<GenCAgencyRecord[]>([]);
  const [myProfile, setMyProfile] = useState<GenCProfile | null>(null);
  const [myApp, setMyApp] = useState<GenCApplication | null>(null);
  const [canManage, setCanManage] = useState(mode === 'admin');

  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ProgramStatus>(
    mode === 'admin' ? 'all' : 'active'
  );
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  const [showAgencyForm, setShowAgencyForm] = useState(false);
  const [newAgency, setNewAgency] = useState({
    name: '',
    agencyCode: '',
    region: 'Global',
    representativeName: '',
    representativeContact: '',
    hostsCount: '0',
    memberCount: '0',
    assignedGenCId: '',
    notes: '',
  });
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [newGenC, setNewGenC] = useState({ userId: '', name: '', email: '', notes: '' });
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [applyForm, setApplyForm] = useState({
    name: defaultName,
    email: defaultEmail,
    region: 'Global',
    note: '',
  });
  const [busy, setBusy] = useState(false);

  const notify = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 2600);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'portal') {
        const [me, dir] = await Promise.all([
          fetchMyGenCStatusApi(),
          fetchGenCAgenciesDirectoryApi({ q: search, region: regionFilter, status: 'active' }),
        ]);
        setMyProfile(me.profile);
        setMyApp(me.application);
        setDirectoryAgencies(dir);
        const isActive = Boolean(me.profile && me.profile.status === 'active');
        setCanManage(isActive);
        if (isActive) {
          const dash = await fetchGenCDashboardApi();
          if (dash.ok && dash.data) setDashboard(dash.data);
        } else {
          setDashboard(null);
        }
      } else {
        const res = await fetchGenCDashboardApi();
        if (!res.ok || !res.data) {
          notify(res.error || 'Failed to load GenC dashboard', 'err');
          setDashboard(null);
        } else {
          setDashboard(res.data);
          setDirectoryAgencies(res.data.agencies);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [mode, search, regionFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const agenciesToRender = useMemo(() => {
    const source = canManage && dashboard ? dashboard.agencies : directoryAgencies;
    const q = search.trim().toLowerCase();
    return source.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (regionFilter !== 'all' && a.region.toLowerCase() !== regionFilter.toLowerCase()) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.agencyCode.toLowerCase().includes(q) ||
        a.ownerName.toLowerCase().includes(q) ||
        a.region.toLowerCase().includes(q)
      );
    });
  }, [canManage, dashboard, directoryAgencies, search, regionFilter, statusFilter]);

  const availableRegions = useMemo(() => {
    const set = new Set<string>(['Global']);
    (canManage && dashboard ? dashboard.agencies : directoryAgencies).forEach((a) => {
      if (a.region) set.add(a.region);
    });
    return Array.from(set);
  }, [canManage, dashboard, directoryAgencies]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyForm.note.trim()) {
      notify('Please include a brief note for your GenC application.', 'err');
      return;
    }
    setBusy(true);
    const res = await applyForGenCApi(applyForm);
    setBusy(false);
    if (!res.ok) {
      notify(res.error || 'Application failed', 'err');
      return;
    }
    setShowApplyModal(false);
    notify('GenC application submitted for Super Admin review');
    void loadData();
  };

  const handleCreateAgency = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await createGenCAgencyApi({
      name: newAgency.name,
      agencyCode: newAgency.agencyCode || undefined,
      region: newAgency.region || 'Global',
      representativeName: newAgency.representativeName || undefined,
      representativeContact: newAgency.representativeContact || undefined,
      hostsCount: Number(newAgency.hostsCount) || 0,
      memberCount: Number(newAgency.memberCount) || 0,
      assignedGenCId: newAgency.assignedGenCId || undefined,
      notes: newAgency.notes || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      notify(res.error || 'Could not create agency', 'err');
      return;
    }
    setShowAgencyForm(false);
    setNewAgency({
      name: '',
      agencyCode: '',
      region: 'Global',
      representativeName: '',
      representativeContact: '',
      hostsCount: '0',
      memberCount: '0',
      assignedGenCId: '',
      notes: '',
    });
    notify('Agency created and listed');
    void loadData();
  };

  const handleAgencyStatus = async (id: string, status: ProgramStatus) => {
    setBusy(true);
    const res = await setGenCAgencyStatusApi(id, status, `Status updated to ${status}`);
    setBusy(false);
    if (!res.ok) {
      notify(res.error || 'Agency status update failed', 'err');
      return;
    }
    notify(`Agency set to ${status}`);
    void loadData();
  };

  const handleReviewApp = async (id: string, decision: 'approve' | 'reject') => {
    setBusy(true);
    const res = await reviewAdminGenCApplicationApi(id, { decision });
    setBusy(false);
    if (!res.ok) {
      notify(res.error || 'Review failed', 'err');
      return;
    }
    notify(decision === 'approve' ? 'GenC application approved' : 'GenC application rejected');
    void loadData();
  };

  const handleCreateGenC = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await createAdminGenCProfileApi(newGenC);
    setBusy(false);
    if (!res.ok) {
      notify(res.error || 'Could not create GenC profile', 'err');
      return;
    }
    setShowProfileForm(false);
    setNewGenC({ userId: '', name: '', email: '', notes: '' });
    notify('GenC profile created');
    void loadData();
  };

  const handleGenCStatus = async (id: string, status: ProgramStatus) => {
    setBusy(true);
    const res = await setAdminGenCStatusApi(id, status, `Status updated to ${status}`);
    setBusy(false);
    if (!res.ok) {
      notify(res.error || 'Failed to update GenC status', 'err');
      return;
    }
    notify(`GenC status set to ${status}`);
    void loadData();
  };

  const wrapperClass =
    mode === 'portal'
      ? 'flex-1 flex flex-col vm-bg-app overflow-hidden relative'
      : 'space-y-3 relative';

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
            <Building2 className="w-4 h-4 text-[#F5B82E]" />
            <h1 className="text-sm font-display font-bold text-slate-900 dark:text-white">
              GenC & Agency Directory
            </h1>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            aria-label="Refresh Agencies"
            className="w-8 h-8 rounded-full vm-card flex items-center justify-center text-slate-700 dark:text-white"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </header>
      )}

      <div className={mode === 'portal' ? 'flex-1 overflow-y-auto px-3.5 py-3 space-y-3 no-scrollbar' : 'space-y-3'}>
        {/* Hero / Role Status Banner */}
        <div className="vm-card-gold rounded-2xl p-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-display font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#F5B82E]" />
              <span>GenC Agency Management (Separate from CP)</span>
            </div>
            <div className="text-[10px] text-slate-600 dark:text-zinc-300 mt-0.5">
              Verified agency listings, region filtering, host counts, and live performance rankings.
            </div>
          </div>
          {mode === 'portal' && !canManage && (
            myApp?.status === 'pending' ? (
              <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-[10px] font-bold text-amber-400 shrink-0">
                Pending
              </span>
            ) : myProfile && myProfile.status !== 'active' ? (
              <span className={`px-2.5 py-1 rounded-full border text-[10px] font-bold shrink-0 ${STATUS_STYLES[myProfile.status]}`}>
                {myProfile.status}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setShowApplyModal(true)}
                className="px-3 py-1.5 rounded-full vm-gloss-red text-[10px] font-extrabold text-white shrink-0"
              >
                Apply GenC
              </button>
            )
          )}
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

        {/* Summary KPI Strip (visible when authorized) */}
        {canManage && dashboard && (
          <div className="grid grid-cols-4 gap-1.5">
            <div className="vm-card rounded-xl p-2 text-center">
              <div className="text-[9px] text-slate-500 dark:text-zinc-400">Agencies</div>
              <div className="text-sm font-black font-mono-num text-slate-900 dark:text-white">
                {dashboard.metrics.activeAgencies}
              </div>
            </div>
            <div className="vm-card rounded-xl p-2 text-center">
              <div className="text-[9px] text-slate-500 dark:text-zinc-400">Hosts</div>
              <div className="text-sm font-black font-mono-num text-[#F5B82E]">
                {dashboard.metrics.totalHosts}
              </div>
            </div>
            <div className="vm-card rounded-xl p-2 text-center">
              <div className="text-[9px] text-slate-500 dark:text-zinc-400">Members</div>
              <div className="text-sm font-black font-mono-num text-emerald-500">
                {dashboard.metrics.totalMembers}
              </div>
            </div>
            <div className="vm-card rounded-xl p-2 text-center">
              <div className="text-[9px] text-slate-500 dark:text-zinc-400">Rooms</div>
              <div className="text-sm font-black font-mono-num text-[#FF3847]">
                {dashboard.metrics.totalActiveRooms}
              </div>
            </div>
          </div>
        )}

        {/* Sub-Tabs */}
        {canManage && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                { id: 'agencies', label: 'Agencies' },
                ...(mode === 'admin'
                  ? [
                      { id: 'profiles', label: 'GenC Profiles' },
                      { id: 'applications', label: `Apps (${dashboard?.metrics.pendingApplications || 0})` },
                    ]
                  : []),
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
        )}

        {loading ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-zinc-400">
            Loading GenC agency listings...
          </div>
        ) : (
          <>
            {/* LENZO PARTY LIVE-STYLE AGENCY DIRECTORY & MANAGEMENT */}
            {(subTab === 'agencies' || !canManage) && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search agency name, code, owner..."
                      className="w-full h-9 pl-8 pr-3 rounded-xl vm-input text-xs"
                    />
                  </div>
                  <select
                    value={regionFilter}
                    onChange={(e) => setRegionFilter(e.target.value)}
                    className="h-9 px-2 rounded-xl vm-input text-[11px]"
                  >
                    <option value="all">All Regions</option>
                    {availableRegions.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => setShowAgencyForm((v) => !v)}
                      className="h-9 px-3 rounded-xl vm-gloss-red text-[11px] font-bold text-white inline-flex items-center gap-1 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" /> New
                    </button>
                  )}
                </div>

                {canManage && (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {(['all', 'active', 'pending', 'disabled', 'suspended'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold capitalize border ${
                          statusFilter === st
                            ? 'bg-[#F5B82E] text-black border-[#F5B82E]'
                            : 'vm-card text-slate-600 dark:text-zinc-300 border-transparent'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                )}

                {showAgencyForm && canManage && (
                  <form onSubmit={handleCreateAgency} className="vm-card rounded-2xl p-3 space-y-2">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Register Agency
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={newAgency.name}
                        onChange={(e) => setNewAgency((p) => ({ ...p, name: e.target.value }))}
                        placeholder="Agency Name *"
                        className="h-8 px-2.5 rounded-lg vm-input text-xs"
                      />
                      <input
                        type="text"
                        value={newAgency.agencyCode}
                        onChange={(e) => setNewAgency((p) => ({ ...p, agencyCode: e.target.value }))}
                        placeholder="Code (auto)"
                        className="h-8 px-2.5 rounded-lg vm-input text-xs"
                      />
                      <input
                        type="text"
                        value={newAgency.region}
                        onChange={(e) => setNewAgency((p) => ({ ...p, region: e.target.value }))}
                        placeholder="Region"
                        className="h-8 px-2.5 rounded-lg vm-input text-xs"
                      />
                      <input
                        type="text"
                        value={newAgency.representativeName}
                        onChange={(e) => setNewAgency((p) => ({ ...p, representativeName: e.target.value }))}
                        placeholder="Rep Name"
                        className="h-8 px-2.5 rounded-lg vm-input text-xs"
                      />
                      <input
                        type="text"
                        value={newAgency.representativeContact}
                        onChange={(e) => setNewAgency((p) => ({ ...p, representativeContact: e.target.value }))}
                        placeholder="Rep Contact (private)"
                        className="h-8 px-2.5 rounded-lg vm-input text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        value={newAgency.hostsCount}
                        onChange={(e) => setNewAgency((p) => ({ ...p, hostsCount: e.target.value }))}
                        placeholder="Hosts"
                        className="h-8 px-2.5 rounded-lg vm-input text-xs font-mono-num"
                      />
                    </div>
                    {mode === 'admin' && (dashboard?.profiles || []).length > 0 && (
                      <select
                        value={newAgency.assignedGenCId}
                        onChange={(e) => setNewAgency((p) => ({ ...p, assignedGenCId: e.target.value }))}
                        className="w-full h-8 px-2.5 rounded-lg vm-input text-xs"
                      >
                        <option value="">Assign GenC (optional)</option>
                        {(dashboard?.profiles || []).map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.code})
                          </option>
                        ))}
                      </select>
                    )}
                    <div className="flex gap-2">
                      <button type="submit" disabled={busy} className="flex-1 h-8 rounded-lg vm-gloss-red text-xs font-bold text-white">
                        Create Agency
                      </button>
                      <button type="button" onClick={() => setShowAgencyForm(false)} className="px-3 h-8 rounded-lg vm-card text-xs">
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {agenciesToRender.length === 0 ? (
                  <div className="vm-card rounded-2xl p-6 text-center space-y-1.5">
                    <Building2 className="w-8 h-8 text-[#F5B82E] mx-auto opacity-80" />
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      No Agencies Listed Yet
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      Only verified active agencies appear in this directory.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {agenciesToRender.map((agency, idx) => (
                      <div
                        key={agency.id}
                        className="vm-card rounded-2xl p-3 border border-[#F5B82E]/25 space-y-2.5 shadow-sm"
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="relative shrink-0">
                            {agency.logoUrl ? (
                              <img
                                src={agency.logoUrl}
                                alt={agency.name}
                                className="w-12 h-12 rounded-xl object-cover border border-[#F5B82E]/60"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#3d0814] to-[#1a050b] border border-[#F5B82E]/60 flex items-center justify-center text-[#FFE07D] font-display font-black text-base">
                                {agency.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full vm-gloss-gold text-[9px] font-black flex items-center justify-center font-mono-num">
                              {idx + 1}
                            </span>
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1.5">
                              <div className="text-xs font-display font-extrabold text-slate-900 dark:text-white truncate">
                                {agency.name}
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[9px] font-bold border capitalize shrink-0 ${STATUS_STYLES[agency.status]}`}
                              >
                                {agency.status}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-zinc-400 flex items-center gap-2 mt-0.5 flex-wrap">
                              <span className="font-mono-num font-bold text-[#F5B82E]">
                                {agency.agencyCode}
                              </span>
                              <span className="inline-flex items-center gap-0.5">
                                <Globe2 className="w-2.5 h-2.5" /> {agency.region}
                              </span>
                              <span className="truncate">Owner: {agency.ownerName}</span>
                            </div>
                          </div>
                        </div>

                        {/* Lenzo Party Live–style Metrics Strip */}
                        <div className="grid grid-cols-4 gap-1.5 bg-black/5 dark:bg-black/35 rounded-xl p-2 text-center">
                          <div>
                            <div className="text-[9px] text-slate-500 dark:text-zinc-400 flex items-center justify-center gap-0.5">
                              <Users className="w-2.5 h-2.5" /> Hosts
                            </div>
                            <div className="text-[11px] font-black font-mono-num text-slate-900 dark:text-white">
                              {agency.hostsCount}
                            </div>
                          </div>
                          <div>
                            <div className="text-[9px] text-slate-500 dark:text-zinc-400">Members</div>
                            <div className="text-[11px] font-black font-mono-num text-slate-900 dark:text-white">
                              {agency.memberCount}
                            </div>
                          </div>
                          <div>
                            <div className="text-[9px] text-slate-500 dark:text-zinc-400 flex items-center justify-center gap-0.5">
                              <Radio className="w-2.5 h-2.5 text-[#FF3847]" /> Live
                            </div>
                            <div className="text-[11px] font-black font-mono-num text-[#FF3847]">
                              {agency.activeRoomsCount}
                            </div>
                          </div>
                          <div>
                            <div className="text-[9px] text-slate-500 dark:text-zinc-400 flex items-center justify-center gap-0.5">
                              <TrendingUp className="w-2.5 h-2.5 text-emerald-500" /> Score
                            </div>
                            <div className="text-[11px] font-black font-mono-num text-emerald-500">
                              {agency.performanceScore}
                            </div>
                          </div>
                        </div>

                        {/* Private representative contact ONLY shown when backend authorized */}
                        {(agency.representativeName || agency.representativeContact) && (
                          <div className="text-[10px] text-slate-600 dark:text-zinc-300 flex items-center justify-between border-t vm-divider pt-1.5">
                            <span>Rep: {agency.representativeName || '—'}</span>
                            <span className="font-mono-num">{agency.representativeContact || '—'}</span>
                          </div>
                        )}

                        {canManage && (
                          <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                            {agency.status !== 'active' && (
                              <button
                                type="button"
                                onClick={() => void handleAgencyStatus(agency.id, 'active')}
                                className="px-2.5 py-1 rounded-full bg-emerald-600 text-[10px] font-bold text-white"
                              >
                                Activate
                              </button>
                            )}
                            {agency.status !== 'disabled' && (
                              <button
                                type="button"
                                onClick={() => void handleAgencyStatus(agency.id, 'disabled')}
                                className="px-2.5 py-1 rounded-full bg-zinc-700 text-[10px] font-bold text-white"
                              >
                                Disable
                              </button>
                            )}
                            {agency.status !== 'suspended' && (
                              <button
                                type="button"
                                onClick={() => void handleAgencyStatus(agency.id, 'suspended')}
                                className="px-2.5 py-1 rounded-full bg-red-600 text-[10px] font-bold text-white"
                              >
                                Suspend
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {subTab === 'profiles' && mode === 'admin' && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowProfileForm((v) => !v)}
                  className="w-full h-9 rounded-xl vm-gloss-red text-xs font-bold text-white inline-flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add GenC Profile
                </button>
                {showProfileForm && (
                  <form onSubmit={handleCreateGenC} className="vm-card rounded-2xl p-3 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={newGenC.userId}
                        onChange={(e) => setNewGenC((p) => ({ ...p, userId: e.target.value }))}
                        placeholder="User UID *"
                        className="h-8 px-2.5 rounded-lg vm-input text-xs"
                      />
                      <input
                        type="text"
                        required
                        value={newGenC.name}
                        onChange={(e) => setNewGenC((p) => ({ ...p, name: e.target.value }))}
                        placeholder="Name *"
                        className="h-8 px-2.5 rounded-lg vm-input text-xs"
                      />
                    </div>
                    <input
                      type="email"
                      value={newGenC.email}
                      onChange={(e) => setNewGenC((p) => ({ ...p, email: e.target.value }))}
                      placeholder="Email"
                      className="w-full h-8 px-2.5 rounded-lg vm-input text-xs"
                    />
                    <button type="submit" disabled={busy} className="w-full h-8 rounded-lg vm-gloss-red text-xs font-bold text-white">
                      Save GenC Profile
                    </button>
                  </form>
                )}

                {(dashboard?.profiles || []).length === 0 ? (
                  <div className="vm-card rounded-2xl p-5 text-center text-xs text-slate-500 dark:text-zinc-400">
                    No GenC profiles yet.
                  </div>
                ) : (
                  (dashboard?.profiles || []).map((p) => (
                    <div key={p.id} className="vm-card rounded-2xl p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {p.name} <span className="font-mono-num text-[10px] text-[#F5B82E]">({p.code})</span>
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                            UID: {p.userId} · Agencies: {p.assignedAgencyIds.length}
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${STATUS_STYLES[p.status]}`}>
                          {p.status}
                        </span>
                      </div>
                      <div className="flex gap-1.5">
                        {p.status !== 'active' && (
                          <button type="button" onClick={() => void handleGenCStatus(p.id, 'active')} className="px-2.5 py-1 rounded-full bg-emerald-600 text-[10px] font-bold text-white">
                            Activate
                          </button>
                        )}
                        {p.status !== 'disabled' && (
                          <button type="button" onClick={() => void handleGenCStatus(p.id, 'disabled')} className="px-2.5 py-1 rounded-full bg-zinc-700 text-[10px] font-bold text-white">
                            Disable
                          </button>
                        )}
                        {p.status !== 'suspended' && (
                          <button type="button" onClick={() => void handleGenCStatus(p.id, 'suspended')} className="px-2.5 py-1 rounded-full bg-red-600 text-[10px] font-bold text-white">
                            Suspend
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {subTab === 'applications' && mode === 'admin' && (
              <div className="space-y-2.5">
                {(dashboard?.applications || []).length === 0 ? (
                  <div className="vm-card rounded-2xl p-5 text-center text-xs text-slate-500 dark:text-zinc-400">
                    No GenC applications yet.
                  </div>
                ) : (
                  (dashboard?.applications || []).map((app) => (
                    <div key={app.id} className="vm-card rounded-2xl p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">{app.name}</div>
                          <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                            {app.email || app.userId} · {app.region || 'Global'}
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

            {subTab === 'audit' && canManage && (
              <div className="space-y-1.5">
                {(dashboard?.auditLogs || []).length === 0 ? (
                  <div className="vm-card rounded-2xl p-5 text-center text-xs text-slate-500 dark:text-zinc-400">
                    No GenC audit entries yet.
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

      {/* GenC Application Modal */}
      {showApplyModal && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleApply} className="w-full max-w-sm vm-modal-sheet border rounded-3xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-display font-bold text-slate-900 dark:text-white">
                <FileText className="w-4 h-4 text-[#F5B82E]" />
                <span>Apply for GenC Role</span>
              </div>
              <button
                type="button"
                onClick={() => setShowApplyModal(false)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 flex items-center gap-1">
              <Shield className="w-3 h-3 text-emerald-500 shrink-0" />
              GenC is separate from CP and requires Super Admin approval.
            </p>
            <input
              type="text"
              value={applyForm.name}
              onChange={(e) => setApplyForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Your Name / Agency Lead"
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
              value={applyForm.region}
              onChange={(e) => setApplyForm((p) => ({ ...p, region: e.target.value }))}
              placeholder="Region (e.g., Global, Middle East, South Asia)"
              className="w-full h-9 px-3 rounded-xl vm-input text-xs"
            />
            <textarea
              rows={3}
              value={applyForm.note}
              onChange={(e) => setApplyForm((p) => ({ ...p, note: e.target.value }))}
              placeholder="Describe your agency management background..."
              className="w-full p-3 rounded-xl vm-input text-xs resize-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full h-10 rounded-xl vm-gloss-red text-xs font-extrabold text-white disabled:opacity-60"
            >
              {busy ? 'Submitting...' : 'Submit GenC Application'}
            </button>
          </form>
        </div>
      )}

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
