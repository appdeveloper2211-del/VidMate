import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Shield,
  Users,
  Coins,
  Crown,
  Gift,
  Radio,
  ShoppingBag,
  Bell,
  Flag,
  Settings as SettingsIcon,
  RefreshCw,
  Search,
  Check,
  X,
  Trash2,
  Edit3,
  Lock,
  Unlock,
  AlertTriangle,
  Activity,
  Briefcase,
  Building2,
} from 'lucide-react';
import {
  AccountStatus,
  AdminAuditEntry,
  AdminDashboardData,
  AdminNotificationBroadcast,
  AdminUserRecord,
  AdminWalletTransaction,
  AppThemeId,
  GiftArtId,
  GiftItem,
  PublicAppSettings,
  ReportRecord,
  ScreenId,
  StoreCatalogItem,
} from '../types';
import {
  ServerLiveStream,
  ServerRoom,
  adjustAdminWalletApi,
  adminForceEndLiveApi,
  adminForceEndRoomApi,
  createAdminGiftApi,
  createAdminStoreItemApi,
  deleteAdminGiftApi,
  deleteAdminStoreItemApi,
  fetchAdminActiveRoomsApi,
  fetchAdminAuditApi,
  fetchAdminDashboardApi,
  fetchAdminGiftsApi,
  fetchAdminNotificationsApi,
  fetchAdminReportsApi,
  fetchAdminSettingsApi,
  fetchAdminStoreApi,
  fetchAdminUsersApi,
  fetchAdminWalletTransactionsApi,
  resolveAdminReportApi,
  sendAdminNotificationApi,
  setAdminUserStatusApi,
  updateAdminGiftApi,
  updateAdminSettingsApi,
  updateAdminStoreItemApi,
  updateAdminUserApi,
  updateAdminVipLevelApi,
} from '../services/permissionsApi';
import {
  fetchAdminUserDetailFromFirestore,
  fetchRegisteredUsersFromFirestore,
  saveAppConfigToFirestore,
} from '../services/firebaseDataService';
import { useTheme } from '../theme/ThemeContext';
import { VIDMATE_THEMES } from '../theme/themes';
import { GiftArtwork } from '../components/VidMateBrand';
import { CpManagementPanel } from './CpManagementPanel';
import { GenCManagementPanel } from './GenCManagementPanel';

type AdminTab =
  | 'dashboard'
  | 'users'
  | 'wallet'
  | 'vip'
  | 'gifts'
  | 'rooms'
  | 'store'
  | 'notify'
  | 'reports'
  | 'settings'
  | 'cp'
  | 'genc';

const GIFT_ART_OPTIONS: GiftArtId[] = ['rose', 'car', 'castle', 'wings', 'lion', 'heart', 'box'];

const ADMIN_TABS: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'A. Overview', icon: Activity },
  { id: 'users', label: 'B. Users', icon: Users },
  { id: 'wallet', label: 'C. Coins', icon: Coins },
  { id: 'vip', label: 'D. VIP', icon: Crown },
  { id: 'gifts', label: 'E. Gifts', icon: Gift },
  { id: 'rooms', label: 'F. Live/Rooms', icon: Radio },
  { id: 'store', label: 'G. Store', icon: ShoppingBag },
  { id: 'notify', label: 'H. Notify', icon: Bell },
  { id: 'reports', label: 'I. Reports', icon: Flag },
  { id: 'settings', label: 'J. Themes/Logs', icon: SettingsIcon },
  { id: 'cp', label: 'K. CP', icon: Briefcase },
  { id: 'genc', label: 'L. GenC', icon: Building2 },
];

const STATUS_BADGE_MAP: Record<AccountStatus, string> = {
  active: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/40',
  banned: 'bg-red-500/15 text-red-600 dark:text-red-300 border-red-500/40',
  suspended: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40',
  frozen: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/40',
  held: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/40',
};

function makeIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `adm-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

interface AdminPanelScreenProps {
  canOpenAdmin: boolean;
  adminEmail: string | null;
  onNavigate: (screen: ScreenId) => void;
  onCatalogChanged?: () => void;
}

export const AdminPanelScreen: React.FC<AdminPanelScreenProps> = ({
  canOpenAdmin,
  adminEmail,
  onNavigate,
  onCatalogChanged,
}) => {
  const { settings, applyServerSettings } = useTheme();
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  // Confirm modal state for destructive operations
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void> | void;
  } | null>(null);

  // Section A: Dashboard
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);

  // Section B: Users
  const USERS_PAGE_SIZE = 15;
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [usersTotal, setUsersTotal] = useState(0);
  const [usersPage, setUsersPage] = useState(1);
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<string>('all');
  const [editingUser, setEditingUser] = useState<AdminUserRecord | null>(null);
  const [editUserForm, setEditUserForm] = useState({
    name: '',
    handle: '',
    bio: '',
    city: '',
    countryCode: '',
    verified: false,
    adminNotes: '',
  });
  const [moderatingUser, setModeratingUser] = useState<AdminUserRecord | null>(null);
  const [modForm, setModForm] = useState<{
    status: AccountStatus;
    reason: string;
    durationHours: string;
  }>({ status: 'suspended', reason: '', durationHours: '24' });

  // Section C: Wallet
  const [walletUserId, setWalletUserId] = useState('');
  const [walletUserSearch, setWalletUserSearch] = useState('');
  const [walletMode, setWalletMode] = useState<'add' | 'deduct'>('add');
  const [walletAmount, setWalletAmount] = useState('500');
  const [walletReason, setWalletReason] = useState('');
  const [walletTxs, setWalletTxs] = useState<AdminWalletTransaction[]>([]);
  const [walletTxSearch, setWalletTxSearch] = useState('');
  const [walletTxError, setWalletTxError] = useState<string | null>(null);
  const [walletSubmitting, setWalletSubmitting] = useState(false);
  const [walletIdempKey, setWalletIdempKey] = useState<string | null>(null);
  const [walletBanner, setWalletBanner] = useState<{
    text: string;
    tone: 'ok' | 'err' | 'warn';
  } | null>(null);

  // Section D: VIP & Levels
  const [vipUserId, setVipUserId] = useState('');
  const [vipLevelInput, setVipLevelInput] = useState('1');
  const [levelInput, setLevelInput] = useState('10');
  const [frameInput, setFrameInput] = useState('Royal Crimson Frame');
  const [entryEffectInput, setEntryEffectInput] = useState('Royal Crimson Spotlight');
  const [vipReasonInput, setVipReasonInput] = useState('Owner VIP grant');

  // Section E: Gifts
  const [gifts, setGifts] = useState<Array<GiftItem & { enabled: boolean }>>([]);
  const [newGift, setNewGift] = useState({
    name: '',
    price: '100',
    art: 'rose' as GiftArtId,
    category: 'Gifts' as GiftItem['category'],
    description: '',
    effectLabel: '',
  });
  const [editingGift, setEditingGift] = useState<(GiftItem & { enabled: boolean }) | null>(null);

  // Section F: Live & Rooms
  const [activeLiveStreams, setActiveLiveStreams] = useState<ServerLiveStream[]>([]);
  const [activePartyRooms, setActivePartyRooms] = useState<ServerRoom[]>([]);

  // Section G: Store
  const [storeItems, setStoreItems] = useState<StoreCatalogItem[]>([]);
  const [newStoreItem, setNewStoreItem] = useState({
    type: 'coin_package' as StoreCatalogItem['type'],
    name: '',
    coins: '1000',
    label: '',
    priceLabel: '$9.99',
    bonus: '',
    coinPrice: '500',
    vipLevel: '1',
    art: 'box' as GiftArtId,
    description: '',
    effectLabel: '',
  });
  const [editingStoreItem, setEditingStoreItem] = useState<StoreCatalogItem | null>(null);

  // Section H: Notifications
  const [broadcasts, setBroadcasts] = useState<AdminNotificationBroadcast[]>([]);
  const [notifyForm, setNotifyForm] = useState<{
    targetMode: 'all' | 'vip' | 'uids';
    minVipLevel: string;
    targetUidsRaw: string;
    title: string;
    message: string;
  }>({
    targetMode: 'all',
    minVipLevel: '1',
    targetUidsRaw: '',
    title: '',
    message: '',
  });

  // Section I: Reports
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [reportFilter, setReportFilter] = useState<'all' | 'open' | 'reviewed' | 'dismissed'>('all');
  const [reportNotes, setReportNotes] = useState<Record<string, string>>({});

  // Section J: Settings & Logs
  const [adminSettings, setAdminSettings] = useState<PublicAppSettings>(settings);
  const [auditEntries, setAuditEntries] = useState<AdminAuditEntry[]>([]);
  const [systemAuditEntries, setSystemAuditEntries] = useState<AdminDashboardData['recentSystemEvents']>([]);
  const [auditSearch, setAuditSearch] = useState('');

  const notify = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 2600);
  }, []);

  const loadUsers = useCallback(
    async (q = userSearch, st = userStatusFilter, page = 1) => {
      setUsersLoading(true);
      setUsersError(null);
      try {
        const [backendRes, firestoreRes] = await Promise.all([
          fetchAdminUsersApi(q, st, 1, 200),
          fetchRegisteredUsersFromFirestore(200),
        ]);

        if (!backendRes.ok && !firestoreRes.ok) {
          setUsers([]);
          setUsersTotal(0);
          setUsersError(
            backendRes.error || firestoreRes.error || 'Failed to load registered users.'
          );
          return;
        }

        const merged = new Map<string, AdminUserRecord>();
        for (const u of backendRes.users) {
          const key = u.uid || u.id;
          merged.set(key, { ...u, source: 'backend' });
        }

        for (const fu of firestoreRes.users) {
          const existing = merged.get(fu.uid);
          if (existing) {
            merged.set(fu.uid, {
              ...existing,
              name:
                existing.name && existing.name !== 'VidMate User'
                  ? existing.name
                  : fu.name,
              handle: existing.handle || fu.handle,
              avatar: existing.avatar || fu.avatar,
              vipLevel: Math.max(existing.vipLevel || 0, fu.vipLevel || 0),
              level: Math.max(existing.level || 0, fu.level || 0),
              verified: existing.verified || fu.verified,
              email: existing.email || fu.email,
              source: 'merged',
            });
          } else {
            merged.set(fu.uid, {
              id: fu.uid,
              uid: fu.uid,
              email: fu.email,
              name: fu.name,
              handle: fu.handle,
              bio: '',
              avatar: fu.avatar,
              coverId: fu.coverId || 'royal-red-gold',
              countryCode: fu.countryCode || 'US',
              city: fu.city || '',
              vipLevel: fu.vipLevel || 0,
              level: fu.level || 0,
              coins: typeof fu.coins === 'number' ? fu.coins : 0,
              followersCount: fu.followersCount || 0,
              followingCount: fu.followingCount || 0,
              verified: Boolean(fu.verified),
              accountStatus: 'active',
              source: 'firestore',
              updatedAt: fu.updatedAt || new Date().toISOString(),
            });
          }
        }

        const qLower = q.trim().toLowerCase();
        const combined = Array.from(merged.values())
          .filter((u) => {
            if (st !== 'all' && u.accountStatus !== st) return false;
            if (!qLower) return true;
            return (
              u.id.toLowerCase().includes(qLower) ||
              (u.uid || '').toLowerCase().includes(qLower) ||
              u.name.toLowerCase().includes(qLower) ||
              u.handle.toLowerCase().includes(qLower) ||
              (u.email || '').toLowerCase().includes(qLower)
            );
          })
          .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

        if (!backendRes.ok && firestoreRes.ok) {
          setUsersError(
            `Backend user API unavailable (${backendRes.error || 'auth/network error'}). Showing registered Firestore profiles.`
          );
        }

        setUsers(combined);
        setUsersTotal(combined.length);
        setUsersPage(page);

        if (!walletUserId && combined.length > 0) {
          setWalletUserId(combined[0].id);
        }
        if (!vipUserId && combined.length > 0) {
          setVipUserId(combined[0].id);
          setVipLevelInput(String(combined[0].vipLevel ?? 0));
          setLevelInput(String(combined[0].level ?? 1));
          setFrameInput(combined[0].equippedFrame || 'Royal Crimson Frame');
          setEntryEffectInput(combined[0].entryEffect || 'Standard');
        }
      } catch (err) {
        setUsers([]);
        setUsersTotal(0);
        setUsersError(
          err instanceof Error ? err.message : 'Unexpected error while loading users.'
        );
      } finally {
        setUsersLoading(false);
      }
    },
    [userSearch, userStatusFilter, vipUserId, walletUserId]
  );

  const loadActiveTab = useCallback(
    async (tab: AdminTab) => {
      if (!canOpenAdmin) return;
      setLoading(true);
      try {
        if (tab === 'dashboard') {
          const res = await fetchAdminDashboardApi();
          if (res.ok && res.data) {
            setDashboard(res.data);
            setAdminSettings(res.data.settings);
            applyServerSettings(res.data.settings);
          } else if (res.error) {
            notify(res.error, 'err');
          }
        } else if (tab === 'users') {
          await loadUsers(userSearch, userStatusFilter, usersPage);
        } else if (tab === 'wallet') {
          setWalletTxError(null);
          const [, txRes] = await Promise.all([
            loadUsers('', 'all', 1),
            fetchAdminWalletTransactionsApi(walletTxSearch, 150),
          ]);
          setWalletTxs(txRes.transactions);
          if (!txRes.ok) {
            setWalletTxError(txRes.error || 'Failed to load wallet transactions.');
          }
        } else if (tab === 'vip') {
          await loadUsers('', 'all', 1);
        } else if (tab === 'gifts') {
          const list = await fetchAdminGiftsApi();
          setGifts(list);
        } else if (tab === 'rooms') {
          const active = await fetchAdminActiveRoomsApi();
          setActiveLiveStreams(active.liveStreams);
          setActivePartyRooms(active.partyRooms);
        } else if (tab === 'store') {
          const list = await fetchAdminStoreApi();
          setStoreItems(list);
        } else if (tab === 'notify') {
          const list = await fetchAdminNotificationsApi();
          setBroadcasts(list);
        } else if (tab === 'reports') {
          const list = await fetchAdminReportsApi(reportFilter);
          setReports(list);
        } else if (tab === 'settings') {
          const [srvSettings, audit] = await Promise.all([
            fetchAdminSettingsApi(),
            fetchAdminAuditApi(),
          ]);
          if (srvSettings) {
            setAdminSettings(srvSettings);
            applyServerSettings(srvSettings);
          }
          setAuditEntries(audit.adminEntries);
          setSystemAuditEntries(audit.systemEntries);
        }
      } catch {
        notify('Failed to load admin data', 'err');
      } finally {
        setLoading(false);
      }
    },
    [
      applyServerSettings,
      canOpenAdmin,
      loadUsers,
      notify,
      reportFilter,
      userSearch,
      userStatusFilter,
      usersPage,
      walletTxSearch,
    ]
  );

  useEffect(() => {
    void loadActiveTab(activeTab);
  }, [activeTab]);

  // Enrich selected wallet user email/balance from Firestore when missing (admin-only rule)
  useEffect(() => {
    if (!walletUserId || !canOpenAdmin) return;
    const target = users.find((u) => u.id === walletUserId || u.uid === walletUserId);
    if (!target || (target.email && target.source !== 'firestore')) return;
    let cancelled = false;
    void fetchAdminUserDetailFromFirestore(target.uid || target.id).then((detail) => {
      if (cancelled || (!detail.email && typeof detail.coins !== 'number')) return;
      setUsers((prev) =>
        prev.map((u) =>
          u.id === target.id
            ? {
                ...u,
                email: u.email || detail.email,
                city: u.city || detail.city || '',
                coins: u.source === 'firestore' && typeof detail.coins === 'number' ? detail.coins : u.coins,
              }
            : u
        )
      );
    });
    return () => {
      cancelled = true;
    };
  }, [walletUserId, canOpenAdmin]);

  useEffect(() => {
    const selectedVipUser = users.find((u) => u.id === vipUserId || u.uid === vipUserId);
    if (selectedVipUser) {
      setVipLevelInput(String(selectedVipUser.vipLevel ?? 0));
      setLevelInput(String(selectedVipUser.level ?? 1));
      setFrameInput(selectedVipUser.equippedFrame || '');
      setEntryEffectInput(selectedVipUser.entryEffect || '');
    }
  }, [vipUserId, users]);

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return auditEntries;
    return auditEntries.filter(
      (a) =>
        a.action.toLowerCase().includes(q) ||
        a.actorEmail.toLowerCase().includes(q) ||
        (a.targetId || '').toLowerCase().includes(q) ||
        (a.details || '').toLowerCase().includes(q)
    );
  }, [auditEntries, auditSearch]);

  if (!canOpenAdmin) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 vm-bg-app text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl vm-card-gold flex items-center justify-center">
          <Shield className="w-8 h-8 text-red-500" />
        </div>
        <h1 className="text-lg font-display font-bold text-slate-900 dark:text-white">
          Access Denied
        </h1>
        <p className="text-xs text-slate-600 dark:text-zinc-300 max-w-xs">
          Super Admin privileges require a verified owner Google/Email session matching the platform owner.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="px-5 py-2.5 rounded-full vm-gloss-red text-xs font-bold text-white"
        >
          Return Home
        </button>
      </div>
    );
  }

  // Action Handlers
  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    const res = await updateAdminUserApi(editingUser.id, editUserForm);
    if (!res.ok) {
      notify(res.error || 'Failed to update user', 'err');
      return;
    }
    notify(`Updated ${editUserForm.name || editingUser.name}`);
    setEditingUser(null);
    await loadUsers();
  };

  const handleSubmitModeration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moderatingUser) return;
    const target = moderatingUser;
    const reason = modForm.reason.trim();
    if (!reason) {
      notify('A moderation reason is required', 'err');
      return;
    }
    const perform = async () => {
      const res = await setAdminUserStatusApi(target.id, {
        status: modForm.status,
        reason,
        durationHours: modForm.status === 'suspended' ? Number(modForm.durationHours || 24) : undefined,
      });
      if (!res.ok) {
        notify(res.error || 'Status update failed', 'err');
        return;
      }
      notify(`Set ${target.name} status to ${modForm.status}`);
      setModeratingUser(null);
      await loadUsers();
    };

    if (modForm.status === 'banned' || modForm.status === 'suspended') {
      setConfirmState({
        title: `Confirm ${modForm.status.toUpperCase()}`,
        message: `Are you sure you want to mark ${target.name} (${target.id}) as ${modForm.status}?`,
        confirmLabel: `Confirm ${modForm.status}`,
        onConfirm: perform,
      });
    } else {
      await perform();
    }
  };

  const handleWalletAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (walletSubmitting) return;
    setWalletBanner(null);

    const amount = Math.floor(Number(walletAmount));
    const reason = walletReason.trim();
    const targetUser = users.find((u) => u.id === walletUserId || u.uid === walletUserId);

    if (!walletUserId || !targetUser) {
      setWalletBanner({ text: 'Search and select a real registered user first.', tone: 'err' });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000) {
      setWalletBanner({ text: 'Enter a positive integer coin amount (up to 100,000,000).', tone: 'err' });
      return;
    }
    if (reason.length < 3) {
      setWalletBanner({ text: 'A clear reason (at least 3 characters) is required for audit logs.', tone: 'err' });
      return;
    }
    if (walletMode === 'deduct' && targetUser.coins < amount) {
      setWalletBanner({
        text: `Cannot deduct ${amount.toLocaleString()} coins: balance is only ${targetUser.coins.toLocaleString()} coins.`,
        tone: 'err',
      });
      return;
    }

    // Reuse one idempotency key per confirmed transfer attempt to prevent duplicate credits
    const idempKey = walletIdempKey || makeIdempotencyKey();
    setWalletIdempKey(idempKey);

    const currentBalance = Number(targetUser.coins || 0);
    const projectedBalance =
      walletMode === 'add' ? currentBalance + amount : currentBalance - amount;

    const execute = async () => {
      if (walletSubmitting) return;
      setWalletSubmitting(true);
      try {
        const res = await adjustAdminWalletApi({
          userId: targetUser.uid || targetUser.id,
          mode: walletMode,
          amount,
          reason,
          idempotencyKey: idempKey,
          createIfMissing: targetUser.source === 'firestore',
          targetName: targetUser.name,
          targetEmail: targetUser.email,
        });
        if (!res.ok) {
          setWalletBanner({
            text: res.error || 'Wallet transaction failed. Please verify backend connectivity and permissions.',
            tone: 'err',
          });
          notify(res.error || 'Wallet adjustment failed', 'err');
          return;
        }
        const nextCoins = typeof res.coins === 'number' ? res.coins : projectedBalance;
        setUsers((prev) =>
          prev.map((u) =>
            u.id === targetUser.id || u.uid === targetUser.uid
              ? { ...u, coins: nextCoins, source: u.source === 'firestore' ? 'merged' : u.source }
              : u
          )
        );
        if (res.duplicate) {
          setWalletBanner({
            text: `Duplicate transaction blocked safely. Existing TX: ${res.transaction?.id || 'recorded'} · Balance: ${nextCoins.toLocaleString()} coins.`,
            tone: 'warn',
          });
        } else {
          setWalletBanner({
            text: `${walletMode === 'add' ? 'Added' : 'Deducted'} ${amount.toLocaleString()} coins for ${targetUser.name} (${res.transaction?.id || 'OK'}). New balance: ${nextCoins.toLocaleString()} coins.`,
            tone: 'ok',
          });
          notify(`${walletMode === 'add' ? 'Added' : 'Deducted'} ${amount.toLocaleString()} coins`);
        }
        setWalletReason('');
        setWalletIdempKey(null);
        const txRes = await fetchAdminWalletTransactionsApi(walletTxSearch, 150);
        setWalletTxs(txRes.transactions);
        if (!txRes.ok) {
          setWalletTxError(txRes.error || 'Failed to refresh transaction ledger.');
        } else {
          setWalletTxError(null);
        }
        await loadUsers('', 'all', 1);
      } finally {
        setWalletSubmitting(false);
      }
    };

    setConfirmState({
      title: walletMode === 'add' ? 'Confirm Coin Credit' : 'Confirm Coin Deduction',
      message: `${walletMode === 'add' ? 'Add' : 'Deduct'} ${amount.toLocaleString()} coins ${walletMode === 'add' ? 'to' : 'from'} ${targetUser.name} (UID: ${targetUser.uid || targetUser.id})?\nBalance: ${currentBalance.toLocaleString()} → ${projectedBalance.toLocaleString()} coins\nReason: ${reason}`,
      confirmLabel: walletMode === 'add' ? `Confirm +${amount.toLocaleString()}` : `Confirm -${amount.toLocaleString()}`,
      onConfirm: execute,
    });
  };

  const handleVipSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vipUserId) return;
    const res = await updateAdminVipLevelApi(vipUserId, {
      vipLevel: Math.max(0, Math.min(10, Math.floor(Number(vipLevelInput) || 0))),
      level: Math.max(0, Math.min(200, Math.floor(Number(levelInput) || 0))),
      equippedFrame: frameInput.trim(),
      entryEffect: entryEffectInput.trim(),
      reason: vipReasonInput.trim() || 'Super Admin VIP update',
    });
    if (!res.ok) {
      notify(res.error || 'Failed to update VIP/Level', 'err');
      return;
    }
    notify('VIP tier & level updated');
    await loadUsers('', 'all');
  };

  const handleCreateGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGift.name.trim()) {
      notify('Gift name is required', 'err');
      return;
    }
    const price = Math.max(1, Math.floor(Number(newGift.price) || 10));
    const res = await createAdminGiftApi({
      name: newGift.name.trim(),
      price,
      art: newGift.art,
      category: newGift.category,
      description: newGift.description.trim() || 'Admin catalog gift',
      effectLabel: newGift.effectLabel.trim() || newGift.name.trim(),
      enabled: true,
    });
    if (!res.ok) {
      notify(res.error || 'Failed to add gift', 'err');
      return;
    }
    if (res.gifts) setGifts(res.gifts);
    setNewGift({ name: '', price: '100', art: 'rose', category: 'Gifts', description: '', effectLabel: '' });
    notify('Gift added to catalog');
    onCatalogChanged?.();
  };

  const handleCreateStoreItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreItem.name.trim()) {
      notify('Store item name required', 'err');
      return;
    }
    const res = await createAdminStoreItemApi({
      type: newStoreItem.type,
      name: newStoreItem.name.trim(),
      coins: newStoreItem.type === 'coin_package' ? Math.max(1, Number(newStoreItem.coins) || 100) : undefined,
      label: newStoreItem.label.trim() || undefined,
      priceLabel: newStoreItem.type === 'coin_package' ? newStoreItem.priceLabel.trim() : undefined,
      bonus: newStoreItem.bonus.trim() || undefined,
      coinPrice: newStoreItem.type !== 'coin_package' ? Math.max(1, Number(newStoreItem.coinPrice) || 100) : undefined,
      vipLevel: newStoreItem.type === 'vip_package' ? Math.max(1, Number(newStoreItem.vipLevel) || 1) : undefined,
      art: newStoreItem.art,
      description: newStoreItem.description.trim() || 'Store catalog item',
      effectLabel: newStoreItem.effectLabel.trim() || undefined,
      enabled: true,
    });
    if (!res.ok) {
      notify(res.error || 'Failed to add store item', 'err');
      return;
    }
    if (res.items) setStoreItems(res.items);
    setNewStoreItem({
      type: 'coin_package',
      name: '',
      coins: '1000',
      label: '',
      priceLabel: '$9.99',
      bonus: '',
      coinPrice: '500',
      vipLevel: '1',
      art: 'box',
      description: '',
      effectLabel: '',
    });
    notify('Store item created');
    onCatalogChanged?.();
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyForm.title.trim() || !notifyForm.message.trim()) {
      notify('Title and message are required', 'err');
      return;
    }
    const targetUids =
      notifyForm.targetMode === 'uids'
        ? notifyForm.targetUidsRaw
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;
    const res = await sendAdminNotificationApi({
      targetMode: notifyForm.targetMode,
      minVipLevel: notifyForm.targetMode === 'vip' ? Number(notifyForm.minVipLevel || 1) : undefined,
      targetUids,
      title: notifyForm.title.trim(),
      message: notifyForm.message.trim(),
    });
    if (!res.ok) {
      notify(res.error || 'Failed to send broadcast', 'err');
      return;
    }
    notify(`Notification sent (${res.broadcast?.sentCount ?? 0} delivered)`);
    setNotifyForm((prev) => ({ ...prev, title: '', message: '' }));
    const list = await fetchAdminNotificationsApi();
    setBroadcasts(list);
  };

  const handleUpdateSettings = async (patch: Partial<PublicAppSettings>, successText?: string) => {
    const res = await updateAdminSettingsApi(patch);
    if (!res.ok || !res.settings) {
      notify(res.error || 'Failed to update platform settings', 'err');
      return;
    }
    setAdminSettings(res.settings);
    applyServerSettings(res.settings);
    void saveAppConfigToFirestore(res.settings);
    notify(successText || 'Settings saved');
  };

  const selectedVipUser = users.find((u) => u.id === vipUserId || u.uid === vipUserId);

  return (
    <div className="relative flex-1 flex flex-col vm-bg-app overflow-hidden">
      {/* Top Header */}
      <header className="px-3.5 pt-3 pb-2.5 border-b vm-divider flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label="Back to Profile"
            className="w-8 h-8 rounded-full vm-gloss-dark-btn flex items-center justify-center shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-[var(--vm-primary-bright)] shrink-0" />
              <h1 className="text-sm font-display font-extrabold text-slate-900 dark:text-white truncate">
                Super Admin Console
              </h1>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">
              {adminEmail || 'Verified Owner'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadActiveTab(activeTab)}
          aria-label="Refresh Admin Data"
          className="px-2.5 py-1.5 rounded-full vm-gloss-dark-btn text-[10px] font-bold flex items-center gap-1 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </header>

      {/* Scrollable 10-Section Tab Strip */}
      <div className="px-3 py-2 border-b vm-divider flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
        {ADMIN_TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-all shrink-0 ${
                active ? 'vm-gloss-red text-white' : 'vm-gloss-dark-btn text-slate-700 dark:text-zinc-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 no-scrollbar">
        {/* SECTION A: DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div className="space-y-3">
            {dashboard ? (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { label: 'Total Users', value: dashboard.metrics.totalUsers.toLocaleString() },
                    { label: 'Active Accounts', value: dashboard.metrics.activeUsers.toLocaleString() },
                    { label: 'Active Live', value: dashboard.metrics.activeLiveStreams.toLocaleString() },
                    { label: 'Active Rooms', value: dashboard.metrics.activeRooms.toLocaleString() },
                    { label: 'Coins Supply', value: dashboard.metrics.totalCoinsCirculation.toLocaleString() },
                    { label: 'Open Reports', value: `${dashboard.metrics.openReportsCount} / ${dashboard.metrics.totalReportsCount}` },
                  ].map((kpi) => (
                    <div key={kpi.label} className="vm-card rounded-2xl p-3">
                      <div className="text-[10px] font-medium text-slate-500 dark:text-zinc-400">
                        {kpi.label}
                      </div>
                      <div className="mt-1 text-lg font-display font-black font-mono-num text-slate-900 dark:text-white">
                        {kpi.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* System Health */}
                <div className="vm-card rounded-2xl p-3 space-y-2">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">System Health</div>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                    <span className={`px-2 py-1 rounded-lg border ${dashboard.health.firebaseAdminReady ? 'border-emerald-500/40 text-emerald-600 dark:text-emerald-300' : 'border-amber-500/40 text-amber-600 dark:text-amber-300'}`}>
                      Firebase Admin: {dashboard.health.firebaseAdminReady ? 'Ready' : 'Fallback'}
                    </span>
                    <span className={`px-2 py-1 rounded-lg border ${dashboard.health.agoraConfigured ? 'border-emerald-500/40 text-emerald-600 dark:text-emerald-300' : 'border-red-500/40 text-red-600 dark:text-red-300'}`}>
                      Agora RTC: {dashboard.health.agoraConfigured ? 'Configured' : 'Unconfigured'}
                    </span>
                    <span className="px-2 py-1 rounded-lg border border-slate-300 dark:border-white/15 text-slate-700 dark:text-zinc-300">
                      SSE Clients: {dashboard.health.sseConnectedClients}
                    </span>
                  </div>
                </div>

                {/* Recent Admin Events */}
                <div className="vm-card rounded-2xl p-3 space-y-2">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">Recent Admin Events</div>
                  {dashboard.recentAdminEvents.length === 0 ? (
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">No admin events recorded yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {dashboard.recentAdminEvents.slice(0, 8).map((ev) => (
                        <div key={ev.id} className="text-[11px] p-2 rounded-xl bg-black/5 dark:bg-white/5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-bold text-slate-900 dark:text-white">{ev.action}</span>
                            {ev.details && (
                              <span className="text-slate-500 dark:text-zinc-400"> — {ev.details}</span>
                            )}
                          </div>
                          <span className="text-[9px] text-slate-500 dark:text-zinc-400 shrink-0">
                            {new Date(ev.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="vm-card rounded-2xl p-5 text-center text-xs text-slate-500 dark:text-zinc-400">
                {loading ? 'Loading dashboard metrics...' : 'Tap Refresh to load dashboard metrics.'}
              </div>
            )}
          </div>
        )}

        {/* SECTION B: USERS */}
        {activeTab === 'users' && (() => {
          const totalPages = Math.max(1, Math.ceil(users.length / USERS_PAGE_SIZE));
          const safePage = Math.min(usersPage, totalPages);
          const pageStart = (safePage - 1) * USERS_PAGE_SIZE;
          const pagedUsers = users.slice(pageStart, pageStart + USERS_PAGE_SIZE);
          return (
            <div className="space-y-3">
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => {
                      setUserSearch(e.target.value);
                      setUsersPage(1);
                    }}
                    onKeyDown={(e) =>
                      e.key === 'Enter' && void loadUsers(userSearch, userStatusFilter, 1)
                    }
                    placeholder="Search UID, username, @handle, email..."
                    className="w-full h-9 pl-8 pr-3 rounded-xl vm-input text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void loadUsers(userSearch, userStatusFilter, 1)}
                  className="px-3 h-9 rounded-xl vm-gloss-red text-xs font-bold text-white"
                >
                  Find
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                  {(['all', 'active', 'banned', 'suspended', 'frozen', 'held'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setUserStatusFilter(st);
                        setUsersPage(1);
                        void loadUsers(userSearch, st, 1);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold capitalize shrink-0 ${
                        userStatusFilter === st ? 'vm-gloss-gold' : 'vm-gloss-dark-btn'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <span className="text-[10px] font-mono-num text-slate-500 dark:text-zinc-400 shrink-0">
                  {usersTotal} total
                </span>
              </div>

              {usersError && (
                <div className="p-3 rounded-2xl border border-red-500/40 bg-red-500/10 text-[11px] text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
                  <span>{usersError}</span>
                  <button
                    type="button"
                    onClick={() => void loadUsers(userSearch, userStatusFilter, safePage)}
                    className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[10px] font-bold shrink-0"
                  >
                    Retry
                  </button>
                </div>
              )}

              {usersLoading ? (
                <div className="vm-card rounded-2xl p-6 text-center text-xs text-slate-500 dark:text-zinc-400 flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-[#F5B82E]" />
                  <span>Loading registered users...</span>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    {pagedUsers.map((u) => (
                      <div key={u.id} className="vm-card rounded-2xl p-3 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <img
                              src={
                                u.avatar ||
                                'https://api.dicebear.com/9.x/avataaars/svg?seed=' +
                                  encodeURIComponent(u.id)
                              }
                              alt={u.name}
                              className="w-10 h-10 rounded-full object-cover border border-white/20 shrink-0"
                            />
                            <div className="min-w-0 space-y-0.5">
                              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {u.name}{' '}
                                <span className="text-[10px] font-normal text-slate-500 dark:text-zinc-400">
                                  {u.handle}
                                </span>
                              </div>
                              <div className="text-[10px] font-mono-num text-slate-500 dark:text-zinc-400 truncate">
                                UID: {u.uid || u.id}
                              </div>
                              {u.email && (
                                <div className="text-[10px] text-slate-600 dark:text-zinc-300 truncate">
                                  {u.email}
                                </div>
                              )}
                              <div className="text-[10px] font-semibold text-amber-700 dark:text-[#FFE07D] flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono-num">{u.coins.toLocaleString()} coins</span>
                                <span className="text-slate-400">·</span>
                                <span>VIP {u.vipLevel}</span>
                                <span className="text-slate-400">·</span>
                                <span>Lv.{u.level}</span>
                                {u.source === 'firestore' && (
                                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 text-[9px] font-bold">
                                    FB Profile
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[9px] font-bold uppercase shrink-0 ${STATUS_BADGE_MAP[u.accountStatus]}`}
                          >
                            {u.accountStatus}
                          </span>
                        </div>

                        {u.statusReason && (
                          <div className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-500/10 px-2.5 py-1 rounded-lg">
                            Reason: {u.statusReason}
                          </div>
                        )}

                        <div className="flex items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setWalletUserId(u.id);
                              setWalletBanner(null);
                              setWalletIdempKey(null);
                              setActiveTab('wallet');
                            }}
                            className="px-2.5 py-1.5 rounded-xl vm-gloss-gold text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0"
                          >
                            <Coins className="w-3 h-3" /> Coins
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUser(u);
                              setEditUserForm({
                                name: u.name,
                                handle: u.handle,
                                bio: u.bio || '',
                                city: u.city || '',
                                countryCode: u.countryCode || 'US',
                                verified: u.verified,
                                adminNotes: u.adminNotes || '',
                              });
                            }}
                            className="flex-1 py-1.5 rounded-xl vm-gloss-dark-btn text-[11px] font-bold inline-flex items-center justify-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setModeratingUser(u);
                              setModForm({
                                status: u.accountStatus === 'active' ? 'suspended' : 'active',
                                reason: u.statusReason || '',
                                durationHours: '24',
                              });
                            }}
                            className="flex-1 py-1.5 rounded-xl vm-gloss-red text-[11px] font-bold text-white"
                          >
                            Status
                          </button>
                        </div>
                      </div>
                    ))}
                    {pagedUsers.length === 0 && (
                      <div className="vm-card rounded-2xl p-6 text-center space-y-1">
                        <Users className="w-7 h-7 text-slate-400 mx-auto" />
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          No Registered Users Found
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                          Try clearing your search or status filter, or tap Refresh.
                        </p>
                      </div>
                    )}
                  </div>

                  {totalPages > 1 && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setUsersPage((p) => Math.max(1, p - 1))}
                        className="px-3 py-1.5 rounded-xl vm-gloss-dark-btn text-[11px] font-bold disabled:opacity-40"
                      >
                        Prev
                      </button>
                      <span className="text-[11px] font-mono-num text-slate-600 dark:text-zinc-300">
                        Page {safePage} of {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => setUsersPage((p) => Math.min(totalPages, p + 1))}
                        className="px-3 py-1.5 rounded-xl vm-gloss-dark-btn text-[11px] font-bold disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })()}

        {/* SECTION C: COINS & WALLET */}
        {activeTab === 'wallet' && (() => {
          const wq = walletUserSearch.trim().toLowerCase();
          const matchedWalletUsers = wq
            ? users.filter(
                (u) =>
                  u.id.toLowerCase().includes(wq) ||
                  (u.uid || '').toLowerCase().includes(wq) ||
                  u.name.toLowerCase().includes(wq) ||
                  u.handle.toLowerCase().includes(wq) ||
                  (u.email || '').toLowerCase().includes(wq)
              )
            : users;
          const selectedWalletUser =
            users.find((u) => u.id === walletUserId || u.uid === walletUserId) || null;
          const txq = walletTxSearch.trim().toLowerCase();
          const filteredTxs = txq
            ? walletTxs.filter(
                (t) =>
                  t.id.toLowerCase().includes(txq) ||
                  t.userId.toLowerCase().includes(txq) ||
                  t.targetName.toLowerCase().includes(txq) ||
                  t.reason.toLowerCase().includes(txq) ||
                  t.adminEmail.toLowerCase().includes(txq)
              )
            : walletTxs;

          return (
            <div className="space-y-3">
              {walletBanner && (
                <div
                  className={`p-3 rounded-2xl border text-[11px] font-semibold flex items-start justify-between gap-2 ${
                    walletBanner.tone === 'ok'
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : walletBanner.tone === 'warn'
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      : 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
                  }`}
                >
                  <span className="leading-snug">{walletBanner.text}</span>
                  <button
                    type="button"
                    onClick={() => setWalletBanner(null)}
                    aria-label="Dismiss"
                    className="shrink-0 opacity-75 hover:opacity-100"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <form onSubmit={handleWalletAdjust} className="vm-card rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Admin Coin Transfer (Confirmed & Idempotent)
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadActiveTab('wallet')}
                    className="text-[10px] font-bold text-[#F5B82E] inline-flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                    Sync
                  </button>
                </div>

                {/* Search & Select Real Registered User */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] text-slate-500 dark:text-zinc-400">
                    1. Search & Select Target User
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={walletUserSearch}
                      onChange={(e) => setWalletUserSearch(e.target.value)}
                      placeholder="Filter by UID, username, @handle, email..."
                      className="w-full h-9 pl-8 pr-3 rounded-xl vm-input text-xs"
                    />
                  </div>
                  <select
                    value={walletUserId}
                    onChange={(e) => {
                      setWalletUserId(e.target.value);
                      setWalletIdempKey(null);
                      setWalletBanner(null);
                    }}
                    className="w-full h-9 px-2.5 rounded-xl vm-input text-xs"
                  >
                    {matchedWalletUsers.length === 0 ? (
                      <option value="">No users match search</option>
                    ) : (
                      matchedWalletUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.uid || u.id}) — {u.coins.toLocaleString()} coins
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {/* Selected User Summary */}
                {selectedWalletUser && (
                  <div className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 border vm-divider flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={
                          selectedWalletUser.avatar ||
                          'https://api.dicebear.com/9.x/avataaars/svg?seed=' +
                            encodeURIComponent(selectedWalletUser.id)
                        }
                        alt={selectedWalletUser.name}
                        className="w-9 h-9 rounded-full object-cover border border-[#F5B82E]/60 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {selectedWalletUser.name}
                        </div>
                        <div className="text-[10px] font-mono-num text-slate-500 dark:text-zinc-400 truncate">
                          UID: {selectedWalletUser.uid || selectedWalletUser.id}
                        </div>
                        {selectedWalletUser.email && (
                          <div className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">
                            {selectedWalletUser.email}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[9px] text-slate-500 dark:text-zinc-400">Current Balance</div>
                      <div className="text-sm font-display font-black font-mono-num text-amber-600 dark:text-[#FFE07D]">
                        {selectedWalletUser.coins.toLocaleString()}
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={walletSubmitting}
                    onClick={() => {
                      setWalletMode('add');
                      setWalletIdempKey(null);
                    }}
                    className={`h-9 rounded-xl text-xs font-bold ${
                      walletMode === 'add' ? 'vm-gloss-gold' : 'vm-gloss-dark-btn'
                    }`}
                  >
                    + Add Coins
                  </button>
                  <button
                    type="button"
                    disabled={walletSubmitting}
                    onClick={() => {
                      setWalletMode('deduct');
                      setWalletIdempKey(null);
                    }}
                    className={`h-9 rounded-xl text-xs font-bold ${
                      walletMode === 'deduct' ? 'vm-gloss-red text-white' : 'vm-gloss-dark-btn'
                    }`}
                  >
                    - Deduct Coins
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1}
                    max={100000000}
                    disabled={walletSubmitting}
                    value={walletAmount}
                    onChange={(e) => {
                      setWalletAmount(e.target.value);
                      setWalletIdempKey(null);
                    }}
                    placeholder="Coin amount"
                    className="h-9 px-3 rounded-xl vm-input text-xs font-mono-num"
                  />
                  <input
                    type="text"
                    disabled={walletSubmitting}
                    value={walletReason}
                    onChange={(e) => {
                      setWalletReason(e.target.value);
                      setWalletIdempKey(null);
                    }}
                    placeholder="Mandatory reason (min 3 chars)"
                    className="h-9 px-3 rounded-xl vm-input text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={walletSubmitting || !selectedWalletUser}
                  className="w-full h-10 rounded-xl vm-gloss-red text-xs font-bold text-white disabled:opacity-50"
                >
                  {walletSubmitting
                    ? 'Processing Transfer...'
                    : walletMode === 'add'
                    ? 'Review & Add Coins'
                    : 'Review & Deduct Coins'}
                </button>
              </form>

              <div className="vm-card rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Transaction History ({filteredTxs.length})
                  </div>
                  <input
                    type="text"
                    value={walletTxSearch}
                    onChange={(e) => setWalletTxSearch(e.target.value)}
                    placeholder="Filter TX, UID, reason..."
                    className="h-7 w-40 px-2 rounded-lg vm-input text-[10px]"
                  />
                </div>

                {walletTxError && (
                  <div className="p-2.5 rounded-xl border border-red-500/40 bg-red-500/10 text-[10px] text-red-600 dark:text-red-300">
                    {walletTxError}
                  </div>
                )}

                {filteredTxs.length === 0 ? (
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    No admin wallet adjustments recorded yet.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {filteredTxs.slice(0, 50).map((tx) => (
                      <div
                        key={tx.id}
                        className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 space-y-1 text-[10px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-bold text-slate-900 dark:text-white truncate">
                            {tx.targetName} · {tx.reason}
                          </div>
                          <span
                            className={`font-bold font-mono-num shrink-0 ${
                              tx.mode === 'add'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-red-500'
                            }`}
                          >
                            {tx.mode === 'add'
                              ? `+${tx.amount.toLocaleString()}`
                              : `-${tx.amount.toLocaleString()}`}
                          </span>
                        </div>
                        <div className="text-[9px] font-mono-num text-slate-500 dark:text-zinc-400 flex flex-wrap gap-x-2 gap-y-0.5">
                          <span>TX: {tx.id}</span>
                          <span>Target: {tx.userId}</span>
                          <span>
                            Bal: {tx.balanceBefore.toLocaleString()} → {tx.balanceAfter.toLocaleString()}
                          </span>
                        </div>
                        <div className="text-[9px] text-slate-400 flex items-center justify-between gap-2">
                          <span className="truncate">
                            By: {tx.adminEmail}
                            {tx.adminUid ? ` (${tx.adminUid.slice(0, 10)})` : ''}
                          </span>
                          <span className="shrink-0">
                            {new Date(tx.createdAt).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* SECTION D: VIP & LEVELS */}
        {activeTab === 'vip' && (
          <div className="space-y-3">
            <form onSubmit={handleVipSave} className="vm-card rounded-2xl p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Assign VIP Tier, Level & Badges
              </div>

              <select
                value={vipUserId}
                onChange={(e) => setVipUserId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl vm-input text-xs"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} (VIP {u.vipLevel} · Lv.{u.level})
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-500 dark:text-zinc-400 mb-1">VIP Tier (0-10)</label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={vipLevelInput}
                    onChange={(e) => setVipLevelInput(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl vm-input text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 dark:text-zinc-400 mb-1">User Level (0-200)</label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={levelInput}
                    onChange={(e) => setLevelInput(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl vm-input text-xs font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={frameInput}
                  onChange={(e) => setFrameInput(e.target.value)}
                  placeholder="Profile Frame"
                  className="h-9 px-3 rounded-xl vm-input text-xs"
                />
                <input
                  type="text"
                  value={entryEffectInput}
                  onChange={(e) => setEntryEffectInput(e.target.value)}
                  placeholder="Entry Effect"
                  className="h-9 px-3 rounded-xl vm-input text-xs"
                />
              </div>

              <input
                type="text"
                value={vipReasonInput}
                onChange={(e) => setVipReasonInput(e.target.value)}
                placeholder="Reason for VIP/Level change"
                className="w-full h-9 px-3 rounded-xl vm-input text-xs"
              />

              <button type="submit" className="w-full h-10 rounded-xl vm-gloss-gold text-xs font-extrabold">
                Save VIP & Level
              </button>
            </form>

            {selectedVipUser?.vipHistory && selectedVipUser.vipHistory.length > 0 && (
              <div className="vm-card rounded-2xl p-3 space-y-1.5">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  VIP History · {selectedVipUser.name}
                </div>
                {selectedVipUser.vipHistory.map((h) => (
                  <div key={h.id} className="text-[10px] p-2 rounded-xl bg-black/5 dark:bg-white/5 flex justify-between">
                    <span>VIP {h.vipLevel} · Lv.{h.level} — {h.reason}</span>
                    <span className="text-slate-500 dark:text-zinc-400">{new Date(h.timestamp).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECTION E: GIFTS CATALOG */}
        {activeTab === 'gifts' && (
          <div className="space-y-3">
            <form onSubmit={handleCreateGift} className="vm-card rounded-2xl p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-slate-900 dark:text-white">Add New Gift</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newGift.name}
                  onChange={(e) => setNewGift((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Gift Name"
                  className="h-9 px-3 rounded-xl vm-input text-xs"
                />
                <input
                  type="number"
                  min={1}
                  value={newGift.price}
                  onChange={(e) => setNewGift((p) => ({ ...p, price: e.target.value }))}
                  placeholder="Coins Price"
                  className="h-9 px-3 rounded-xl vm-input text-xs font-mono-num"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newGift.art}
                  onChange={(e) => setNewGift((p) => ({ ...p, art: e.target.value as GiftArtId }))}
                  className="h-9 px-2.5 rounded-xl vm-input text-xs"
                >
                  {GIFT_ART_OPTIONS.map((art) => (
                    <option key={art} value={art}>{art}</option>
                  ))}
                </select>
                <select
                  value={newGift.category}
                  onChange={(e) => setNewGift((p) => ({ ...p, category: e.target.value as GiftItem['category'] }))}
                  className="h-9 px-2.5 rounded-xl vm-input text-xs"
                >
                  <option value="Gifts">Gifts</option>
                  <option value="Frames">Frames</option>
                  <option value="Entry">Entry</option>
                  <option value="VIP">VIP</option>
                </select>
              </div>
              <input
                type="text"
                value={newGift.description}
                onChange={(e) => setNewGift((p) => ({ ...p, description: e.target.value }))}
                placeholder="Description"
                className="w-full h-9 px-3 rounded-xl vm-input text-xs"
              />
              <button type="submit" className="w-full h-9 rounded-xl vm-gloss-red text-xs font-bold text-white">
                Add Gift to Catalog
              </button>
            </form>

            <div className="space-y-2">
              {gifts.map((g) => (
                <div key={g.id} className="vm-card rounded-2xl p-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <GiftArtwork id={g.art} className="w-9 h-9 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {g.name} · <span className="text-amber-600 dark:text-[#F5B82E] font-mono-num">{g.price}c</span>
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">
                        {g.category} · {g.enabled ? 'Enabled' : 'Disabled'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await updateAdminGiftApi(g.id, { enabled: !g.enabled });
                        if (res.ok && res.gifts) {
                          setGifts(res.gifts);
                          onCatalogChanged?.();
                        }
                      }}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold ${g.enabled ? 'vm-gloss-gold' : 'vm-gloss-dark-btn'}`}
                    >
                      {g.enabled ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingGift(g)}
                      aria-label={`Edit ${g.name}`}
                      className="w-7 h-7 rounded-lg vm-gloss-dark-btn flex items-center justify-center"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          title: 'Delete Gift',
                          message: `Delete "${g.name}" from the catalog?`,
                          confirmLabel: 'Delete Gift',
                          onConfirm: async () => {
                            const res = await deleteAdminGiftApi(g.id);
                            if (res.ok && res.gifts) {
                              setGifts(res.gifts);
                              onCatalogChanged?.();
                              notify(`Deleted ${g.name}`);
                            }
                          },
                        })
                      }
                      aria-label={`Delete ${g.name}`}
                      className="w-7 h-7 rounded-lg bg-red-500/20 text-red-500 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SECTION F: LIVE & ROOMS CONTROL */}
        {activeTab === 'rooms' && (
          <div className="space-y-3">
            <div className="vm-card rounded-2xl p-3 space-y-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Active Live Video Broadcasts ({activeLiveStreams.length})
              </div>
              {activeLiveStreams.length === 0 ? (
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">No active live video streams.</p>
              ) : (
                activeLiveStreams.map((s) => (
                  <div key={s.id} className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{s.title}</div>
                      <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                        Host: {s.hostName} · {s.viewers} watching
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          title: 'Force End Live Broadcast',
                          message: `Force end "${s.title}" hosted by ${s.hostName}?`,
                          confirmLabel: 'Force End',
                          onConfirm: async () => {
                            const res = await adminForceEndLiveApi(s.id);
                            if (res.ok) {
                              notify(`Ended live stream ${s.title}`);
                              await loadActiveTab('rooms');
                            } else {
                              notify(res.error || 'Failed to end stream', 'err');
                            }
                          },
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-[10px] font-bold shrink-0"
                    >
                      Force End
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="vm-card rounded-2xl p-3 space-y-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Active Party / Audio Rooms ({activePartyRooms.length})
              </div>
              {activePartyRooms.length === 0 ? (
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">No active party rooms.</p>
              ) : (
                activePartyRooms.map((r) => (
                  <div key={r.id} className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {r.title} <span className="text-[10px] font-normal">({r.roomCode})</span>
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                        Host: {r.hostName} · {r.members.length} members
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          title: 'Force Close Party Room',
                          message: `Force close room "${r.title}" (${r.roomCode})?`,
                          confirmLabel: 'Close Room',
                          onConfirm: async () => {
                            const res = await adminForceEndRoomApi(r.id);
                            if (res.ok) {
                              notify(`Closed room ${r.title}`);
                              await loadActiveTab('rooms');
                            } else {
                              notify(res.error || 'Failed to close room', 'err');
                            }
                          },
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-[10px] font-bold shrink-0"
                    >
                      Force Close
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* SECTION G: STORE CATALOG */}
        {activeTab === 'store' && (
          <div className="space-y-3">
            <form onSubmit={handleCreateStoreItem} className="vm-card rounded-2xl p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-slate-900 dark:text-white">Add Store Product / Coin Package</div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newStoreItem.type}
                  onChange={(e) => setNewStoreItem((p) => ({ ...p, type: e.target.value as StoreCatalogItem['type'] }))}
                  className="h-9 px-2.5 rounded-xl vm-input text-xs"
                >
                  <option value="coin_package">Coin Package</option>
                  <option value="vip_package">VIP Package</option>
                  <option value="frame">Profile Frame</option>
                  <option value="entry">Entry Effect</option>
                </select>
                <input
                  type="text"
                  value={newStoreItem.name}
                  onChange={(e) => setNewStoreItem((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Product Name"
                  className="h-9 px-3 rounded-xl vm-input text-xs"
                />
              </div>

              {newStoreItem.type === 'coin_package' ? (
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    min={1}
                    value={newStoreItem.coins}
                    onChange={(e) => setNewStoreItem((p) => ({ ...p, coins: e.target.value }))}
                    placeholder="Coins"
                    className="h-9 px-2.5 rounded-xl vm-input text-xs font-mono-num"
                  />
                  <input
                    type="text"
                    value={newStoreItem.priceLabel}
                    onChange={(e) => setNewStoreItem((p) => ({ ...p, priceLabel: e.target.value }))}
                    placeholder="$9.99"
                    className="h-9 px-2.5 rounded-xl vm-input text-xs"
                  />
                  <input
                    type="text"
                    value={newStoreItem.bonus}
                    onChange={(e) => setNewStoreItem((p) => ({ ...p, bonus: e.target.value }))}
                    placeholder="+100 Bonus"
                    className="h-9 px-2.5 rounded-xl vm-input text-xs"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1}
                    value={newStoreItem.coinPrice}
                    onChange={(e) => setNewStoreItem((p) => ({ ...p, coinPrice: e.target.value }))}
                    placeholder="Coin Price"
                    className="h-9 px-2.5 rounded-xl vm-input text-xs font-mono-num"
                  />
                  <select
                    value={newStoreItem.art}
                    onChange={(e) => setNewStoreItem((p) => ({ ...p, art: e.target.value as GiftArtId }))}
                    className="h-9 px-2.5 rounded-xl vm-input text-xs"
                  >
                    {GIFT_ART_OPTIONS.map((art) => (
                      <option key={art} value={art}>{art}</option>
                    ))}
                  </select>
                </div>
              )}

              <input
                type="text"
                value={newStoreItem.description}
                onChange={(e) => setNewStoreItem((p) => ({ ...p, description: e.target.value }))}
                placeholder="Short description"
                className="w-full h-9 px-3 rounded-xl vm-input text-xs"
              />
              <button type="submit" className="w-full h-9 rounded-xl vm-gloss-red text-xs font-bold text-white">
                Save Store Item
              </button>
            </form>

            <div className="space-y-2">
              {storeItems.map((item) => (
                <div key={item.id} className="vm-card rounded-2xl p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {item.name}{' '}
                      <span className="text-[10px] font-mono-num text-amber-600 dark:text-[#F5B82E]">
                        {item.type === 'coin_package'
                          ? `${(item.coins || 0).toLocaleString()}c (${item.priceLabel || ''})`
                          : `${(item.coinPrice || 0).toLocaleString()}c`}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">
                      {item.type} · {item.enabled ? 'Enabled' : 'Disabled'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await updateAdminStoreItemApi(item.id, { enabled: !item.enabled });
                        if (res.ok && res.items) {
                          setStoreItems(res.items);
                          onCatalogChanged?.();
                        }
                      }}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold ${item.enabled ? 'vm-gloss-gold' : 'vm-gloss-dark-btn'}`}
                    >
                      {item.enabled ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingStoreItem(item)}
                      className="w-7 h-7 rounded-lg vm-gloss-dark-btn flex items-center justify-center"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          title: 'Delete Store Item',
                          message: `Remove "${item.name}" from store catalog?`,
                          confirmLabel: 'Delete Item',
                          onConfirm: async () => {
                            const res = await deleteAdminStoreItemApi(item.id);
                            if (res.ok && res.items) {
                              setStoreItems(res.items);
                              onCatalogChanged?.();
                              notify(`Removed ${item.name}`);
                            }
                          },
                        })
                      }
                      className="w-7 h-7 rounded-lg bg-red-500/20 text-red-500 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SECTION H: NOTIFICATIONS */}
        {activeTab === 'notify' && (
          <div className="space-y-3">
            <form onSubmit={handleSendNotification} className="vm-card rounded-2xl p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-slate-900 dark:text-white">Broadcast Announcement</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['all', 'vip', 'uids'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setNotifyForm((p) => ({ ...p, targetMode: m }))}
                    className={`py-1.5 rounded-xl text-[11px] font-bold uppercase ${
                      notifyForm.targetMode === m ? 'vm-gloss-red text-white' : 'vm-gloss-dark-btn'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {notifyForm.targetMode === 'vip' && (
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={notifyForm.minVipLevel}
                  onChange={(e) => setNotifyForm((p) => ({ ...p, minVipLevel: e.target.value }))}
                  placeholder="Min VIP Level"
                  className="w-full h-9 px-3 rounded-xl vm-input text-xs"
                />
              )}

              {notifyForm.targetMode === 'uids' && (
                <input
                  type="text"
                  value={notifyForm.targetUidsRaw}
                  onChange={(e) => setNotifyForm((p) => ({ ...p, targetUidsRaw: e.target.value }))}
                  placeholder="Comma-separated User IDs"
                  className="w-full h-9 px-3 rounded-xl vm-input text-xs"
                />
              )}

              <input
                type="text"
                value={notifyForm.title}
                onChange={(e) => setNotifyForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Announcement Title"
                className="w-full h-9 px-3 rounded-xl vm-input text-xs"
              />
              <textarea
                rows={3}
                value={notifyForm.message}
                onChange={(e) => setNotifyForm((p) => ({ ...p, message: e.target.value }))}
                placeholder="Announcement message..."
                className="w-full p-2.5 rounded-xl vm-input text-xs resize-none"
              />
              <button type="submit" className="w-full h-10 rounded-xl vm-gloss-red text-xs font-bold text-white">
                Send Real-Time Notification
              </button>
            </form>

            <div className="vm-card rounded-2xl p-3 space-y-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white">Broadcast History</div>
              {broadcasts.length === 0 ? (
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">No broadcasts sent yet.</p>
              ) : (
                broadcasts.map((b) => (
                  <div key={b.id} className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5 space-y-0.5 text-[11px]">
                    <div className="flex justify-between font-bold text-slate-900 dark:text-white">
                      <span>{b.title}</span>
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
                        {b.targetMode.toUpperCase()} ({b.sentCount})
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-zinc-300">{b.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* SECTION I: REPORTS & MODERATION QUEUE */}
        {activeTab === 'reports' && (
          <div className="space-y-3">
            <div className="flex gap-1.5">
              {(['all', 'open', 'reviewed', 'dismissed'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={async () => {
                    setReportFilter(f);
                    const list = await fetchAdminReportsApi(f);
                    setReports(list);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold capitalize ${
                    reportFilter === f ? 'vm-gloss-gold' : 'vm-gloss-dark-btn'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {reports.length === 0 ? (
              <div className="vm-card rounded-2xl p-5 text-center text-xs text-slate-500 dark:text-zinc-400">
                No {reportFilter === 'all' ? '' : reportFilter} reports in queue.
              </div>
            ) : (
              reports.map((r) => (
                <div key={r.id} className="vm-card rounded-2xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white uppercase">
                      {r.targetType} · {r.targetId}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                      r.status === 'open'
                        ? 'bg-red-500/15 text-red-500'
                        : r.status === 'reviewed'
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-zinc-500/15 text-zinc-400'
                    }`}>
                      {r.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-zinc-300">
                    Reporter: <strong>{r.reporterName}</strong> — {r.reason}
                  </div>
                  {r.status === 'open' ? (
                    <div className="space-y-2 pt-1">
                      <input
                        type="text"
                        value={reportNotes[r.id] || ''}
                        onChange={(e) => setReportNotes((p) => ({ ...p, [r.id]: e.target.value }))}
                        placeholder="Resolution note..."
                        className="w-full h-8 px-2.5 rounded-lg vm-input text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await resolveAdminReportApi(r.id, {
                              status: 'reviewed',
                              resolutionNote: reportNotes[r.id] || 'Reviewed by Super Admin',
                            });
                            if (res.ok) {
                              notify('Report marked reviewed');
                              const list = await fetchAdminReportsApi(reportFilter);
                              setReports(list);
                            }
                          }}
                          className="py-1.5 rounded-xl vm-gloss-red text-[11px] font-bold text-white"
                        >
                          Mark Reviewed
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await resolveAdminReportApi(r.id, {
                              status: 'dismissed',
                              resolutionNote: reportNotes[r.id] || 'Dismissed',
                            });
                            if (res.ok) {
                              notify('Report dismissed');
                              const list = await fetchAdminReportsApi(reportFilter);
                              setReports(list);
                            }
                          }}
                          className="py-1.5 rounded-xl vm-gloss-dark-btn text-[11px] font-bold"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  ) : (
                    r.resolutionNote && (
                      <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                        Note: {r.resolutionNote}
                      </div>
                    )
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* SECTION J: THEMES, FEATURE SETTINGS & AUDIT LOGS */}
        {activeTab === 'settings' && (
          <div className="space-y-3.5">
            {/* Global 10-Theme Selector */}
            <div className="vm-card rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Global App Theme (10 Themes)
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                    Syncs live across all users & devices
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleUpdateSettings(
                      { allowPersonalThemes: !adminSettings.allowPersonalThemes },
                      !adminSettings.allowPersonalThemes
                        ? 'Personal user themes unlocked'
                        : 'Global theme locked for all users'
                    )
                  }
                  className={`px-2.5 py-1 rounded-xl text-[10px] font-bold inline-flex items-center gap-1 ${
                    adminSettings.allowPersonalThemes ? 'vm-gloss-dark-btn' : 'vm-gloss-gold'
                  }`}
                >
                  {adminSettings.allowPersonalThemes ? (
                    <>
                      <Unlock className="w-3 h-3" /> Personal Allowed
                    </>
                  ) : (
                    <>
                      <Lock className="w-3 h-3" /> Global Locked
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {VIDMATE_THEMES.map((t) => {
                  const selected = adminSettings.globalTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        void handleUpdateSettings(
                          { globalTheme: t.id as AppThemeId },
                          `Global theme set to ${t.name}`
                        )
                      }
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        selected
                          ? 'border-[var(--vm-primary-bright)] bg-[var(--vm-primary)]/10'
                          : 'border-slate-200 dark:border-white/10 hover:border-slate-400 dark:hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          {t.swatches.map((hex, i) => (
                            <span
                              key={i}
                              className="w-3.5 h-3.5 rounded-full border border-white/40"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        {selected && <Check className="w-3.5 h-3.5 text-[var(--vm-primary-bright)]" />}
                      </div>
                      <div className="mt-1.5 text-[11px] font-bold text-slate-900 dark:text-white">
                        {t.name}
                      </div>
                      <div className="text-[9px] text-slate-500 dark:text-zinc-400 truncate">
                        {t.isLight ? 'Light Mode' : 'Dark Mode'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Platform Feature Flags */}
            <div className="vm-card rounded-2xl p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-slate-900 dark:text-white">Platform Feature Controls</div>
              {[
                { key: 'storeEnabled' as const, label: 'Store Enabled' },
                { key: 'giftsEnabled' as const, label: 'Gifts Enabled' },
                { key: 'gamesEnabled' as const, label: 'Coin Games Enabled' },
                { key: 'liveEnabled' as const, label: 'Live Video Streaming Enabled' },
                { key: 'roomsEnabled' as const, label: 'Party Rooms Enabled' },
                { key: 'maintenanceMode' as const, label: 'Maintenance Mode (Owner Bypass)' },
              ].map((flag) => {
                const enabled = Boolean(adminSettings[flag.key]);
                return (
                  <div key={flag.key} className="flex items-center justify-between py-1 border-b vm-divider last:border-0">
                    <span className="text-xs text-slate-700 dark:text-zinc-200">{flag.label}</span>
                    <button
                      type="button"
                      onClick={() =>
                        void handleUpdateSettings(
                          { [flag.key]: !enabled },
                          `${flag.label}: ${!enabled ? 'ON' : 'OFF'}`
                        )
                      }
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                        enabled ? 'bg-[var(--vm-primary)]' : 'bg-slate-400 dark:bg-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white transition-transform ${
                          enabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Audit Logs */}
            <div className="vm-card rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">Audit Logs</span>
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Filter logs..."
                  className="h-7 w-36 px-2 rounded-lg vm-input text-[11px]"
                />
              </div>
              <div className="space-y-1.5 max-h-60 overflow-y-auto no-scrollbar">
                {filteredAudit.map((entry) => (
                  <div key={entry.id} className="p-2 rounded-xl bg-black/5 dark:bg-white/5 text-[10px]">
                    <div className="flex justify-between font-bold text-slate-900 dark:text-white">
                      <span>{entry.action}</span>
                      <span className={entry.allowed ? 'text-emerald-500' : 'text-red-500'}>
                        {entry.allowed ? 'OK' : 'DENIED'}
                      </span>
                    </div>
                    <div className="text-slate-600 dark:text-zinc-300">
                      {entry.actorEmail} {entry.targetId ? `→ ${entry.targetId}` : ''} {entry.details ? `· ${entry.details}` : ''}
                    </div>
                  </div>
                ))}
                {systemAuditEntries.slice(0, 10).map((sys) => (
                  <div key={sys.id} className="p-2 rounded-xl bg-black/5 dark:bg-white/5 text-[10px]">
                    <div className="flex justify-between font-semibold text-slate-800 dark:text-zinc-200">
                      <span>[SYS] {sys.action}</span>
                      <span>{sys.allowed ? 'OK' : 'DENIED'}</span>
                    </div>
                    <div className="text-slate-500 dark:text-zinc-400">
                      {sys.userId} ({sys.role}) {sys.reason ? `· ${sys.reason}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'cp' && <CpManagementPanel mode="admin" />}
        {activeTab === 'genc' && <GenCManagementPanel mode="admin" />}
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end">
          <form onSubmit={handleSaveUserEdit} className="w-full rounded-t-3xl vm-modal-sheet border-t p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-slate-900 dark:text-white">
                Edit User · {editingUser.name}
              </h2>
              <button type="button" onClick={() => setEditingUser(null)} className="w-7 h-7 rounded-full vm-gloss-dark-btn flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={editUserForm.name}
                onChange={(e) => setEditUserForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Display Name"
                className="h-9 px-3 rounded-xl vm-input text-xs"
              />
              <input
                type="text"
                value={editUserForm.handle}
                onChange={(e) => setEditUserForm((p) => ({ ...p, handle: e.target.value }))}
                placeholder="@handle"
                className="h-9 px-3 rounded-xl vm-input text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={editUserForm.city}
                onChange={(e) => setEditUserForm((p) => ({ ...p, city: e.target.value }))}
                placeholder="City"
                className="h-9 px-3 rounded-xl vm-input text-xs"
              />
              <input
                type="text"
                value={editUserForm.countryCode}
                onChange={(e) => setEditUserForm((p) => ({ ...p, countryCode: e.target.value.toUpperCase() }))}
                placeholder="Country Code (US)"
                className="h-9 px-3 rounded-xl vm-input text-xs"
              />
            </div>
            <input
              type="text"
              value={editUserForm.bio}
              onChange={(e) => setEditUserForm((p) => ({ ...p, bio: e.target.value }))}
              placeholder="Bio"
              className="w-full h-9 px-3 rounded-xl vm-input text-xs"
            />
            <input
              type="text"
              value={editUserForm.adminNotes}
              onChange={(e) => setEditUserForm((p) => ({ ...p, adminNotes: e.target.value }))}
              placeholder="Private Admin Notes"
              className="w-full h-9 px-3 rounded-xl vm-input text-xs"
            />
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-zinc-200">
              <input
                type="checkbox"
                checked={editUserForm.verified}
                onChange={(e) => setEditUserForm((p) => ({ ...p, verified: e.target.checked }))}
              />
              <span>Verified Creator Badge</span>
            </label>
            <button type="submit" className="w-full h-10 rounded-xl vm-gloss-red text-xs font-bold text-white">
              Save User Changes
            </button>
          </form>
        </div>
      )}

      {/* Moderate User Status Modal */}
      {moderatingUser && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end">
          <form onSubmit={handleSubmitModeration} className="w-full rounded-t-3xl vm-modal-sheet border-t p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-slate-900 dark:text-white">
                Moderate Status · {moderatingUser.name}
              </h2>
              <button type="button" onClick={() => setModeratingUser(null)} className="w-7 h-7 rounded-full vm-gloss-dark-btn flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['active', 'suspended', 'banned', 'frozen', 'held'] as AccountStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setModForm((p) => ({ ...p, status: st }))}
                  className={`py-1.5 rounded-xl text-[11px] font-bold uppercase ${
                    modForm.status === st ? 'vm-gloss-red text-white' : 'vm-gloss-dark-btn'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            {modForm.status === 'suspended' && (
              <input
                type="number"
                min={1}
                value={modForm.durationHours}
                onChange={(e) => setModForm((p) => ({ ...p, durationHours: e.target.value }))}
                placeholder="Duration Hours (e.g. 24)"
                className="w-full h-9 px-3 rounded-xl vm-input text-xs"
              />
            )}
            <input
              type="text"
              value={modForm.reason}
              onChange={(e) => setModForm((p) => ({ ...p, reason: e.target.value }))}
              placeholder="Mandatory moderation reason..."
              className="w-full h-9 px-3 rounded-xl vm-input text-xs"
            />
            <button type="submit" className="w-full h-10 rounded-xl vm-gloss-red text-xs font-bold text-white">
              Apply Status ({modForm.status.toUpperCase()})
            </button>
          </form>
        </div>
      )}

      {/* Edit Gift Modal */}
      {editingGift && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await updateAdminGiftApi(editingGift.id, editingGift);
              if (res.ok && res.gifts) {
                setGifts(res.gifts);
                onCatalogChanged?.();
                setEditingGift(null);
                notify('Gift updated');
              } else {
                notify(res.error || 'Failed to update gift', 'err');
              }
            }}
            className="w-full rounded-t-3xl vm-modal-sheet border-t p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-slate-900 dark:text-white">Edit Gift</h2>
              <button type="button" onClick={() => setEditingGift(null)} className="w-7 h-7 rounded-full vm-gloss-dark-btn flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={editingGift.name}
                onChange={(e) => setEditingGift((p) => (p ? { ...p, name: e.target.value } : p))}
                className="h-9 px-3 rounded-xl vm-input text-xs"
              />
              <input
                type="number"
                min={1}
                value={editingGift.price}
                onChange={(e) => setEditingGift((p) => (p ? { ...p, price: Number(e.target.value) || 1 } : p))}
                className="h-9 px-3 rounded-xl vm-input text-xs font-mono-num"
              />
            </div>
            <input
              type="text"
              value={editingGift.description}
              onChange={(e) => setEditingGift((p) => (p ? { ...p, description: e.target.value } : p))}
              className="w-full h-9 px-3 rounded-xl vm-input text-xs"
            />
            <button type="submit" className="w-full h-10 rounded-xl vm-gloss-red text-xs font-bold text-white">
              Save Gift
            </button>
          </form>
        </div>
      )}

      {/* Edit Store Item Modal */}
      {editingStoreItem && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await updateAdminStoreItemApi(editingStoreItem.id, editingStoreItem);
              if (res.ok && res.items) {
                setStoreItems(res.items);
                onCatalogChanged?.();
                setEditingStoreItem(null);
                notify('Store item updated');
              } else {
                notify(res.error || 'Failed to update store item', 'err');
              }
            }}
            className="w-full rounded-t-3xl vm-modal-sheet border-t p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-slate-900 dark:text-white">Edit Store Item</h2>
              <button type="button" onClick={() => setEditingStoreItem(null)} className="w-7 h-7 rounded-full vm-gloss-dark-btn flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={editingStoreItem.name}
              onChange={(e) => setEditingStoreItem((p) => (p ? { ...p, name: e.target.value } : p))}
              className="w-full h-9 px-3 rounded-xl vm-input text-xs"
            />
            {editingStoreItem.type === 'coin_package' ? (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={1}
                  value={editingStoreItem.coins || 0}
                  onChange={(e) => setEditingStoreItem((p) => (p ? { ...p, coins: Number(e.target.value) || 1 } : p))}
                  className="h-9 px-3 rounded-xl vm-input text-xs font-mono-num"
                />
                <input
                  type="text"
                  value={editingStoreItem.priceLabel || ''}
                  onChange={(e) => setEditingStoreItem((p) => (p ? { ...p, priceLabel: e.target.value } : p))}
                  className="h-9 px-3 rounded-xl vm-input text-xs"
                />
              </div>
            ) : (
              <input
                type="number"
                min={1}
                value={editingStoreItem.coinPrice || 0}
                onChange={(e) => setEditingStoreItem((p) => (p ? { ...p, coinPrice: Number(e.target.value) || 1 } : p))}
                className="w-full h-9 px-3 rounded-xl vm-input text-xs font-mono-num"
              />
            )}
            <button type="submit" className="w-full h-10 rounded-xl vm-gloss-red text-xs font-bold text-white">
              Save Store Item
            </button>
          </form>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmState && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full max-w-xs rounded-3xl vm-modal-sheet border p-4 space-y-3">
            <div className="flex items-center gap-2 text-amber-500">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white">
                {confirmState.title}
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-zinc-300 whitespace-pre-line">{confirmState.message}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="flex-1 h-9 rounded-xl vm-gloss-dark-btn text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = confirmState.onConfirm;
                  setConfirmState(null);
                  await fn();
                }}
                className="flex-1 h-9 rounded-xl bg-red-600 text-white text-xs font-bold"
              >
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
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
