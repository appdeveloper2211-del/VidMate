import React, { Component, ErrorInfo, ReactNode, useEffect, useState } from 'react';
import {
  Play,
  Radio,
  Users,
  UserPlus,
  Gift,
  ShoppingCart,
  Coins,
  Crown,
  Maximize2,
  X,
  Gamepad2,
} from 'lucide-react';
import {
  CallRecord,
  CoinPackage,
  DirectMessage,
  GiftItem,
  InboxThread,
  LiveStreamItem,
  MinimizedSession,
  NotificationItem,
  RoomItem,
  RoomRole,
  ScreenId,
  StoreCatalogItem,
  UserProfile,
  VideoPost,
  WalletTransaction,
} from './types';
import {
  DEFAULT_AVATAR_SVG,
  EMPTY_USER_PROFILE,
  INITIAL_CALL_HISTORY,
  INITIAL_NOTIFICATIONS,
  INITIAL_THREADS,
  INITIAL_TRANSACTIONS,
  INITIAL_VIDEOS,
  STORE_GIFTS,
} from './data/mockData';
import { AppIconBadge, BottomNav } from './components/VidMateBrand';
import { LoginScreen, RegisterScreen, SplashScreen } from './screens/AuthScreens';
import {
  CreateVideoScreen,
  DiscoverScreen,
  HomeFeedScreen,
} from './screens/HomeAndDiscoverScreens';
import { GuestLiveScreen } from './screens/LiveAndRoomsScreens';
import { LiveVideoScreen } from './screens/LiveVideoModule';
import { RoomsModuleScreen } from './screens/RoomsModule';
import {
  InboxScreen,
  NotificationsScreen,
  ProfileScreen,
} from './screens/ProfileAndSocialScreens';
import {
  GiftsScreen,
  SettingsScreen,
  StoreScreen,
  VipScreen,
  WalletScreen,
} from './screens/CommerceAndSettingsScreens';
import { GamesScreen } from './screens/GamesScreen';
import { AdminPanelScreen } from './screens/AdminPanelScreen';
import { CpManagementPanel } from './screens/CpManagementPanel';
import { GenCManagementPanel } from './screens/GenCManagementPanel';
import { ThemeProvider, useTheme } from './theme/ThemeContext';
import {
  auth,
  getFreshFirebaseIdToken,
  logoutFirebase,
  registerPushMessaging,
  subscribeFirebaseIdToken,
  testFirestoreConnection,
  waitForAuthReady,
} from './services/firebaseClient';
import {
  cleanupOwnStaleSessionsFirestore,
  fetchAppConfigFromFirestore,
  fetchRecentVideosFromFirestore,
  fetchUserProfileFromFirestore,
  publishVideoToFirestore,
  saveFcmTokenToFirestore,
  syncUserProfileToFirestore,
  touchLiveSessionFirestore,
  touchRoomFirestore,
  updateLiveSessionFirestore,
  updateRoomFirestore,
} from './services/firebaseDataService';
import {
  clearBackendSessionToken,
  createBackendSession,
  endLiveStreamApi,
  endRoomApi,
  fetchAdminStatusApi,
  fetchDevSandboxApi,
  fetchInboxThreadsApi,
  fetchOwnProfileApi,
  fetchPublicSettingsApi,
  fetchServerVideosApi,
  fetchWalletApi,
  heartbeatLiveStreamApi,
  heartbeatRoomApi,
  leaveLiveStreamApi,
  leaveRoomApi,
  publishVideoApi,
  registerFirebaseTokenProvider,
  seedDevSandboxApi,
  ServerUserProfile,
  setFirebaseIdToken,
  spendWalletApi,
  startDmThreadApi,
  subscribeRealtimeEvents,
  topupWalletApi,
  updateProfileApi,
} from './services/permissionsApi';
import { agoraService } from './services/agoraService';

const TEST_ACCOUNT_EMAIL = 'appdeveloper2211@gmail.com';
const TEST_ACCOUNT_COINS = 5_000_000;

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('AppErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string };
        if (parsed?.error) friendly = parsed.error;
      } catch {
        // plain string error
      }
      return (
        <div className="min-h-screen w-full vm-bg-app flex items-center justify-center p-6">
          <div className="max-w-sm w-full vm-card-gold rounded-3xl p-6 text-center space-y-3">
            <h1 className="text-base font-display font-bold text-amber-700 dark:text-[#FFE07D]">
              Something went wrong
            </h1>
            <p className="text-xs text-slate-600 dark:text-zinc-300">{friendly}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-5 py-2 rounded-full vm-gloss-red text-xs font-bold text-white"
            >
              Continue
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const FEATURE_PILLS: {
  label: string;
  screen: ScreenId;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { label: 'Short Videos', screen: 'home', icon: Play },
  { label: 'Live Streaming', screen: 'live', icon: Radio },
  { label: 'Rooms & Chat', screen: 'rooms', icon: Users },
  { label: 'Guest Live', screen: 'guest', icon: UserPlus },
  { label: 'Games', screen: 'games', icon: Gamepad2 },
  { label: 'Gifts & Effects', screen: 'gifts', icon: Gift },
  { label: 'Store', screen: 'store', icon: ShoppingCart },
  { label: 'Coins & Wallet', screen: 'wallet', icon: Coins },
  { label: 'VIP & Levels', screen: 'vip', icon: Crown },
];

const ALL_SCREEN_CHIPS: { id: ScreenId; label: string }[] = [
  { id: 'splash', label: 'Splash' },
  { id: 'login', label: 'Login' },
  { id: 'register', label: 'Register' },
  { id: 'home', label: 'Home Feed' },
  { id: 'live', label: 'Live' },
  { id: 'guest', label: 'Guest Live' },
  { id: 'rooms', label: 'Rooms' },
  { id: 'games', label: 'Games' },
  { id: 'discover', label: 'Discover' },
  { id: 'create', label: 'Create Video' },
  { id: 'inbox', label: 'Inbox' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'profile', label: 'Profile' },
  { id: 'store', label: 'Store' },
  { id: 'gifts', label: 'Gifts' },
  { id: 'wallet', label: 'Wallet' },
  { id: 'vip', label: 'VIP' },
  { id: 'settings', label: 'Settings' },
];

const COUNTRY_META: Record<string, { name: string; flag: string }> = {
  US: { name: 'Global / US', flag: '🌐' },
  PK: { name: 'Pakistan', flag: '🇵🇰' },
  AE: { name: 'UAE', flag: '🇦🇪' },
  SA: { name: 'Saudi Arabia', flag: '🇸🇦' },
  UK: { name: 'United Kingdom', flag: '🇬🇧' },
};

function mergeServerProfile(
  base: UserProfile,
  srv: Partial<ServerUserProfile> | null | undefined
): UserProfile {
  if (!srv) return base;
  const code = srv.countryCode || base.countryCode || 'US';
  const country = COUNTRY_META[code] || COUNTRY_META.US;
  return {
    ...base,
    id: srv.id || base.id,
    uid: srv.uid || base.uid,
    name: srv.name || base.name,
    handle: srv.handle || base.handle,
    bio: srv.bio ?? base.bio,
    avatar: srv.avatar || base.avatar || DEFAULT_AVATAR_SVG,
    coverId: (srv.coverId as UserProfile['coverId']) || base.coverId,
    customCoverUrl:
      srv.customCoverUrl !== undefined
        ? srv.customCoverUrl || undefined
        : base.customCoverUrl,
    countryCode: code,
    countryName: country.name,
    countryFlag: country.flag,
    city: srv.city ?? base.city,
    gender: srv.gender ?? base.gender,
    birthday: srv.birthday ?? base.birthday,
    vipLevel: typeof srv.vipLevel === 'number' ? srv.vipLevel : base.vipLevel,
    level: typeof srv.level === 'number' ? srv.level : base.level,
    followersCount:
      typeof srv.followersCount === 'number' ? srv.followersCount : base.followersCount,
    followersDisplay:
      typeof srv.followersCount === 'number'
        ? String(srv.followersCount)
        : base.followersDisplay,
    followingCount:
      typeof srv.followingCount === 'number' ? srv.followingCount : base.followingCount,
    videosCount: typeof srv.videosCount === 'number' ? srv.videosCount : base.videosCount,
    visitorsCount:
      typeof srv.visitorsCount === 'number' ? srv.visitorsCount : base.visitorsCount,
    profilePoints:
      typeof srv.profilePoints === 'number' ? srv.profilePoints : base.profilePoints,
    verified: typeof srv.verified === 'boolean' ? srv.verified : base.verified,
    equippedFrame: srv.equippedFrame ?? base.equippedFrame,
    entryEffect: srv.entryEffect ?? base.entryEffect,
    personalTheme: srv.personalTheme ?? base.personalTheme,
    accountStatus: srv.accountStatus ?? base.accountStatus,
    nameUpdatedAt: srv.nameUpdatedAt ?? base.nameUpdatedAt,
    handleUpdatedAt: srv.handleUpdatedAt ?? base.handleUpdatedAt,
  };
}

function createLocalUserProfile(): UserProfile {
  const generatedId = String(Math.floor(20000000 + Math.random() * 79999999));
  return {
    ...EMPTY_USER_PROFILE,
    id: generatedId,
    handle: `@user_${generatedId.slice(-5)}`,
    avatar: DEFAULT_AVATAR_SVG,
  };
}

function VidMateAppContent() {
  const { settings, applyServerSettings, syncPersonalThemeFromProfile } = useTheme();
  const [screen, setScreen] = useState<ScreenId>('splash');
  const [immersiveActive, setImmersiveActive] = useState(false);
  const [giftsCatalog, setGiftsCatalog] = useState<GiftItem[]>(STORE_GIFTS);
  const [storeCatalog, setStoreCatalog] = useState<StoreCatalogItem[]>([]);
  const [serverAdminVerified, setServerAdminVerified] = useState(false);
  const [accountAlert, setAccountAlert] = useState<string | null>(null);

  const [coins, setCoins] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('vm_coins_v2');
      return saved ? Math.max(0, Number(saved)) : 0;
    } catch {
      return 0;
    }
  });

  const [user, setUser] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem('vm_user_v2');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<UserProfile>;
        if (parsed && parsed.id && parsed.id !== '10293847') {
          return { ...EMPTY_USER_PROFILE, ...parsed };
        }
      }
      return createLocalUserProfile();
    } catch {
      return createLocalUserProfile();
    }
  });

  const [videos, setVideos] = useState<VideoPost[]>(INITIAL_VIDEOS);
  const [threads, setThreads] = useState<InboxThread[]>(INITIAL_THREADS);
  const [callHistory, setCallHistory] = useState<CallRecord[]>(INITIAL_CALL_HISTORY);
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [transactions, setTransactions] =
    useState<WalletTransaction[]>(INITIAL_TRANSACTIONS);

  // Minimized Live / Party Room floating mini-bar state
  const [minimizedSession, setMinimizedSession] = useState<MinimizedSession | null>(null);
  const [restoreRoomPayload, setRestoreRoomPayload] = useState<{
    room: RoomItem;
    role: RoomRole;
  } | null>(null);
  const [restoreLivePayload, setRestoreLivePayload] = useState<{
    stream: LiveStreamItem;
    isOwnBroadcast: boolean;
  } | null>(null);

  const [activeAccountEmail, setActiveAccountEmail] = useState<string | null>(null);
  const normalizedAuthEmail = (activeAccountEmail || auth.currentUser?.email || '')
    .trim()
    .toLowerCase();
  const isTestAccount = normalizedAuthEmail === TEST_ACCOUNT_EMAIL;

  // Other-user Profile navigation & Inbox deep link
  const [viewingProfileId, setViewingProfileId] = useState<string | null>(null);
  const [initialInboxThreadId, setInitialInboxThreadId] = useState<string | null>(null);

  // Isolated Dev/Test Sandbox State (strictly separated from real accounts & localStorage)
  const [isSandboxSession, setIsSandboxSession] = useState(false);
  const [sandboxAccounts, setSandboxAccounts] = useState<
    Array<{ profile: ServerUserProfile; coins: number }>
  >([]);
  const [sandboxMessage, setSandboxMessage] = useState<string | null>(null);
  const [sandboxBusy, setSandboxBusy] = useState(false);
  const realSnapshotRef = React.useRef<{
    user: UserProfile;
    coins: number;
    email: string | null;
  } | null>(null);

  // Persistent Auth & Startup Hydration Tracking
  const [authResolved, setAuthResolved] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [hasAuthenticatedSession, setHasAuthenticatedSession] = useState(false);
  const canOpenAdmin = Boolean(
    hasAuthenticatedSession &&
      !isSandboxSession &&
      auth.currentUser?.emailVerified === true &&
      normalizedAuthEmail === TEST_ACCOUNT_EMAIL &&
      serverAdminVerified
  );
  const wasFirebaseSignedInRef = React.useRef(false);
  const hydratedUidRef = React.useRef<string | null>(null);
  const isSandboxRef = React.useRef(false);

  useEffect(() => {
    isSandboxRef.current = isSandboxSession;
  }, [isSandboxSession]);

  useEffect(() => {
    if (isSandboxSession) return;
    try {
      const coinKey = user.uid ? `vm_coins_v2_${user.uid}` : 'vm_coins_v2';
      localStorage.setItem(coinKey, String(coins));
    } catch {
      // ignore storage quota
    }
  }, [coins, user.uid, isSandboxSession]);

  useEffect(() => {
    if (isSandboxSession) return;
    try {
      localStorage.setItem('vm_user_v2', JSON.stringify(user));
    } catch {
      // ignore storage quota
    }
  }, [user, isSandboxSession]);

  const refreshCatalogs = React.useCallback(async () => {
    const pub = await fetchPublicSettingsApi();
    if (!pub) return;
    if (pub.settings) {
      applyServerSettings(pub.settings);
    }
    if (Array.isArray(pub.gifts) && pub.gifts.length > 0) {
      setGiftsCatalog(pub.gifts.filter((g) => g.enabled !== false));
    }
    if (Array.isArray(pub.storeItems)) {
      setStoreCatalog(pub.storeItems.filter((item) => item.enabled !== false));
    }
  }, [applyServerSettings]);

  const resetLocalSessionState = React.useCallback(() => {
    const freshLocal = createLocalUserProfile();
    hydratedUidRef.current = null;
    clearBackendSessionToken();
    setFirebaseIdToken(null);
    setIsSandboxSession(false);
    setActiveAccountEmail(null);
    setHasAuthenticatedSession(false);
    setServerAdminVerified(false);
    setAccountAlert(null);
    setViewingProfileId(null);
    setInitialInboxThreadId(null);
    setMinimizedSession(null);
    setUser(freshLocal);
    setCoins(0);
    setThreads(INITIAL_THREADS);
    setTransactions(INITIAL_TRANSACTIONS);
    setNotifications(INITIAL_NOTIFICATIONS);
    try {
      localStorage.removeItem('vm_user_v2');
      localStorage.removeItem('vm_coins_v2');
      localStorage.removeItem('vm_last_auth_uid');
    } catch {
      // ignore storage error
    }
    return freshLocal;
  }, []);

  useEffect(() => {
    registerFirebaseTokenProvider(getFreshFirebaseIdToken);
    void testFirestoreConnection();

    let cancelled = false;

    const hydratePublicFeedAndSandbox = async () => {
      const [serverVideos, sandboxData] = await Promise.all([
        fetchServerVideosApi(),
        fetchDevSandboxApi(),
        refreshCatalogs(),
      ]);
      if (cancelled) return;
      if (serverVideos.length > 0) {
        setVideos(serverVideos);
      }
      if (sandboxData.accounts.length > 0) {
        setSandboxAccounts(sandboxData.accounts);
      }
    };

    const hydrateAuthenticatedFirebaseUser = async (
      fbUser: NonNullable<Awaited<ReturnType<typeof waitForAuthReady>>>,
      freshIdToken: string | null
    ) => {
      setFirebaseIdToken(freshIdToken);
      wasFirebaseSignedInRef.current = true;
      setHasAuthenticatedSession(true);
      setIsSandboxSession(false);
      setActiveAccountEmail(fbUser.email || null);

      const isTokenRefreshOnly = hydratedUidRef.current === fbUser.uid;
      if (isTokenRefreshOnly) {
        // Silent Firebase ID token refresh: sync backend session silently without resetting active UI state
        await createBackendSession({
          userId: fbUser.uid,
          username: fbUser.displayName || undefined,
          avatar: fbUser.photoURL || undefined,
          role: 'VIEWER',
        }).catch(() => null);
        if ((fbUser.email || '').trim().toLowerCase() === TEST_ACCOUNT_EMAIL) {
          const adm = await fetchAdminStatusApi().catch(() => null);
          if (!cancelled) setServerAdminVerified(Boolean(adm?.isAdmin));
        }
        return;
      }

      let previousAuthUid: string | null = null;
      try {
        previousAuthUid = localStorage.getItem('vm_last_auth_uid');
      } catch {
        previousAuthUid = null;
      }

      const switchedAccount = Boolean(previousAuthUid && previousAuthUid !== fbUser.uid);
      if (switchedAccount) {
        setThreads(INITIAL_THREADS);
        setTransactions(INITIAL_TRANSACTIONS);
        setNotifications(INITIAL_NOTIFICATIONS);
        setMinimizedSession(null);
        setViewingProfileId(null);
        setInitialInboxThreadId(null);
        try {
          localStorage.removeItem('vm_user_v2');
        } catch {
          // ignore
        }
      }

      try {
        localStorage.setItem('vm_last_auth_uid', fbUser.uid);
      } catch {
        // ignore
      }
      hydratedUidRef.current = fbUser.uid;

      const fbEmail = (fbUser.email || '').trim().toLowerCase();
      const isDevTestUser = fbEmail === TEST_ACCOUNT_EMAIL;

      const sessionData = await createBackendSession({
        userId: fbUser.uid,
        username: fbUser.displayName || undefined,
        avatar: fbUser.photoURL || undefined,
        role: 'VIEWER',
      }).catch(() => null);

      const [ownSrvProfile, fsProfile, walletData, serverThreads, adminStatus, fsAppConfig] =
        await Promise.all([
          fetchOwnProfileApi().catch(() => null),
          fetchUserProfileFromFirestore(fbUser.uid).catch(() => null),
          fetchWalletApi().catch(() => null),
          fetchInboxThreadsApi().catch(() => []),
          fetchAdminStatusApi().catch(() => null),
          fetchAppConfigFromFirestore().catch(() => null),
        ]);
      void cleanupOwnStaleSessionsFirestore(fbUser.uid);

      if (cancelled) return;

      setServerAdminVerified(Boolean(adminStatus?.isAdmin));
      if (fsAppConfig && fsAppConfig.globalTheme) {
        applyServerSettings({
          ...settings,
          ...fsAppConfig,
        });
      }

      if (serverThreads.length > 0) {
        setThreads(serverThreads);
      }

      const resolvedRealName =
        fsProfile?.name && fsProfile.name !== 'VidMate User'
          ? fsProfile.name
          : fbUser.displayName?.trim() || '';
      const resolvedRealAvatar =
        fsProfile?.avatar && fsProfile.avatar !== DEFAULT_AVATAR_SVG
          ? fsProfile.avatar
          : fbUser.photoURL?.trim() || '';

      const srvNeedsNameUpgrade =
        Boolean(resolvedRealName) &&
        (!ownSrvProfile?.name || ownSrvProfile.name === 'VidMate User');
      const srvNeedsAvatarUpgrade =
        Boolean(resolvedRealAvatar) &&
        (!ownSrvProfile?.avatar || ownSrvProfile.avatar === DEFAULT_AVATAR_SVG);

      let upgradedSrvProfile: ServerUserProfile | null = ownSrvProfile;
      if (srvNeedsNameUpgrade || srvNeedsAvatarUpgrade) {
        const upRes = await updateProfileApi(fbUser.uid, {
          ...(srvNeedsNameUpgrade ? { name: resolvedRealName } : {}),
          ...(srvNeedsAvatarUpgrade ? { avatar: resolvedRealAvatar } : {}),
        }).catch(() => null);
        if (upRes?.ok && upRes.profile) {
          upgradedSrvProfile = upRes.profile;
        }
      }

      const resolvedPersonalTheme =
        fsProfile?.personalTheme || upgradedSrvProfile?.personalTheme || null;
      if (resolvedPersonalTheme) {
        syncPersonalThemeFromProfile(resolvedPersonalTheme);
      }

      if (upgradedSrvProfile?.accountStatus && upgradedSrvProfile.accountStatus !== 'active') {
        const reason = upgradedSrvProfile.statusReason
          ? ` (${upgradedSrvProfile.statusReason})`
          : '';
        setAccountAlert(
          `Your account status is ${upgradedSrvProfile.accountStatus.toUpperCase()}${reason}.`
        );
      } else {
        setAccountAlert(null);
      }

      setUser((prev) => {
        const baseProfile: UserProfile = switchedAccount
          ? {
              ...EMPTY_USER_PROFILE,
              id: fbUser.uid,
              uid: fbUser.uid,
              name: resolvedRealName || 'VidMate Creator',
              handle: `@user_${fbUser.uid.slice(-5)}`,
              avatar: resolvedRealAvatar || DEFAULT_AVATAR_SVG,
            }
          : {
              ...prev,
              uid: fbUser.uid,
              id: fbUser.uid,
            };

        let merged: UserProfile = { ...baseProfile };
        if (resolvedRealName && (!merged.name || merged.name === EMPTY_USER_PROFILE.name)) {
          merged.name = resolvedRealName;
        }
        if (resolvedRealAvatar && (!merged.avatar || merged.avatar === DEFAULT_AVATAR_SVG)) {
          merged.avatar = resolvedRealAvatar;
        }
        if (sessionData?.profile) {
          merged = mergeServerProfile(merged, sessionData.profile);
        }
        if (upgradedSrvProfile) {
          merged = mergeServerProfile(merged, upgradedSrvProfile);
        }
        if (fsProfile) {
          merged = mergeServerProfile(merged, {
            name: fsProfile.name,
            handle: fsProfile.handle,
            bio: fsProfile.bio,
            avatar: fsProfile.avatar,
            coverId: fsProfile.coverId,
            customCoverUrl: fsProfile.customCoverUrl,
            countryCode: fsProfile.countryCode,
            city: fsProfile.city,
            gender: fsProfile.gender,
            birthday: fsProfile.birthday,
            vipLevel: fsProfile.vipLevel,
            level: fsProfile.level,
            followersCount: fsProfile.followersCount,
            followingCount: fsProfile.followingCount,
            videosCount: fsProfile.videosCount,
            verified: fsProfile.verified,
            personalTheme: fsProfile.personalTheme,
            nameUpdatedAt: fsProfile.nameUpdatedAt,
            handleUpdatedAt: fsProfile.handleUpdatedAt,
          });
        }
        return merged;
      });

      const userCoinKey = `vm_coins_v2_${fbUser.uid}`;
      const seededKey = `vm_test_coins_seeded_${fbUser.uid}`;
      let savedUserCoins = 0;
      try {
        savedUserCoins = Math.max(0, Number(localStorage.getItem(userCoinKey) || 0));
      } catch {
        savedUserCoins = 0;
      }

      if (isDevTestUser) {
        const alreadySeeded = localStorage.getItem(seededKey) === '1';
        const resolved = !alreadySeeded
          ? Math.max(TEST_ACCOUNT_COINS, walletData?.coins || sessionData?.coins || 0)
          : Math.max(savedUserCoins, walletData?.coins || 0);
        setCoins(resolved);
        try {
          localStorage.setItem(seededKey, '1');
          localStorage.setItem(userCoinKey, String(resolved));
        } catch {
          // ignore
        }
        if (!alreadySeeded) {
          setTransactions((prev) => [
            {
              id: `tx-test-${Date.now()}`,
              title: 'Test Account Grant (5,000,000 Coins)',
              amount: TEST_ACCOUNT_COINS,
              type: 'earn',
              time: 'Just now',
            },
            ...prev,
          ]);
        }
      } else {
        setCoins(Math.max(savedUserCoins, walletData?.coins || 0));
      }

      const recent = await fetchRecentVideosFromFirestore();
      if (!cancelled && recent.length > 0) {
        setVideos((prev) => {
          const existingIds = new Set(prev.map((v) => v.id));
          const merged = recent.filter((r) => !existingIds.has(r.id));
          return merged.length > 0 ? [...merged, ...prev] : prev;
        });
      }

      const fcmToken = await registerPushMessaging((title, body) => {
        setNotifications((prev) => [
          {
            id: `push-${Date.now()}`,
            type: 'system',
            actor: title,
            text: body,
            time: 'Just now',
            unread: true,
          },
          ...prev,
        ]);
      });
      if (fcmToken) {
        void saveFcmTokenToFirestore(fcmToken);
      }
    };

    void (async () => {
      const restoredUser = await waitForAuthReady().catch(() => null);
      if (cancelled) return;

      if (!restoredUser) {
        let hadPriorAuthUid = false;
        try {
          hadPriorAuthUid = Boolean(localStorage.getItem('vm_last_auth_uid'));
        } catch {
          hadPriorAuthUid = false;
        }
        if (hadPriorAuthUid) {
          resetLocalSessionState();
        }
        clearBackendSessionToken();
        setHasAuthenticatedSession(false);
        setAuthResolved(true);
      } else {
        const freshToken = await restoredUser.getIdToken().catch(() => null);
        await hydrateAuthenticatedFirebaseUser(restoredUser, freshToken);
        if (!cancelled) {
          setAuthResolved(true);
        }
      }

      await hydratePublicFeedAndSandbox();
    })();

    const unsub = subscribeFirebaseIdToken(async (fbUser, freshIdToken) => {
      if (cancelled) return;
      if (!fbUser) {
        setFirebaseIdToken(null);
        setActiveAccountEmail(null);
        setHasAuthenticatedSession(false);
        setServerAdminVerified(false);

        if (wasFirebaseSignedInRef.current && !isSandboxRef.current) {
          wasFirebaseSignedInRef.current = false;
          void agoraService.leaveAudioRoom().catch(() => {});
          void agoraService.leaveVideoLive().catch(() => {});
          resetLocalSessionState();
          setScreen((curr) => (curr === 'register' || curr === 'splash' ? curr : 'login'));
        }
        setAuthResolved(true);
        return;
      }

      await hydrateAuthenticatedFirebaseUser(fbUser, freshIdToken);
      if (!cancelled) {
        setAuthResolved(true);
      }
    });

    return () => {
      cancelled = true;
      registerFirebaseTokenProvider(null);
      unsub();
    };
  }, [resetLocalSessionState, refreshCatalogs, applyServerSettings, syncPersonalThemeFromProfile]);

  useEffect(() => {
    const activeUid = user.uid || user.id;
    const unsub = subscribeRealtimeEvents({
      onCatalogUpdated: () => {
        void refreshCatalogs();
      },
      onNotificationsUpdated: (data) => {
        const targetMode = String(data?.targetMode || 'all');
        const targetUids = Array.isArray(data?.targetUids) ? (data.targetUids as string[]) : [];
        const minVip = Number(data?.minVipLevel || 0);
        const isTargeted =
          targetMode === 'all' ||
          (targetMode === 'vip' && (user.vipLevel || 0) >= minVip) ||
          (targetMode === 'uids' && (targetUids.includes(activeUid) || targetUids.includes(user.id)));
        if (!isTargeted) return;
        const title = String(data?.title || 'Platform Notice');
        const message = String(data?.message || '');
        if (!message) return;
        setNotifications((prev) => [
          {
            id: String(data?.id || `adm-notif-${Date.now()}`),
            type: 'system',
            actor: title,
            text: message,
            time: 'Just now',
            unread: true,
          },
          ...prev,
        ]);
      },
      onWalletUpdated: (data) => {
        if (data?.userId === activeUid || data?.userId === user.id) {
          void fetchWalletApi().then((w) => {
            if (w && typeof w.coins === 'number') {
              setCoins(w.coins);
              if (Array.isArray(w.transactions)) {
                setTransactions(w.transactions);
              }
            }
          });
        }
      },
      onProfileUpdated: (data) => {
        if (data?.userId === activeUid || data?.userId === user.id) {
          void fetchOwnProfileApi().then((srv) => {
            if (!srv) return;
            setUser((prev) => mergeServerProfile(prev, srv));
            if (srv.accountStatus && srv.accountStatus !== 'active') {
              setAccountAlert(
                `Your account status is ${srv.accountStatus.toUpperCase()}${
                  srv.statusReason ? ` (${srv.statusReason})` : ''
                }.`
              );
            } else {
              setAccountAlert(null);
            }
          });
        }
      },
    });
    return unsub;
  }, [refreshCatalogs, user.id, user.uid, user.vipLevel]);

  useEffect(() => {
    if (!authResolved) return;
    if (screen === 'splash' && splashDone) {
      setScreen(hasAuthenticatedSession ? 'home' : 'register');
      return;
    }
    if (hasAuthenticatedSession && !isSandboxSession && (screen === 'login' || screen === 'register')) {
      setScreen('home');
    }
    if (screen === 'admin' && !canOpenAdmin) {
      setScreen('home');
    }
  }, [authResolved, splashDone, hasAuthenticatedSession, isSandboxSession, screen, canOpenAdmin]);

  useEffect(() => {
    if (screen !== 'live' && screen !== 'rooms') {
      setImmersiveActive(false);
    }
  }, [screen]);

  useEffect(() => {
    if (!minimizedSession) return;
    const isHostMinimized =
      minimizedSession.kind === 'room'
        ? minimizedSession.role === 'host'
        : minimizedSession.isOwnBroadcast;
    const id =
      minimizedSession.kind === 'room'
        ? minimizedSession.room.id
        : minimizedSession.stream.id;

    const hb = window.setInterval(() => {
      if (minimizedSession.kind === 'room') {
        void heartbeatRoomApi(id);
      } else {
        void heartbeatLiveStreamApi(id);
      }
    }, 15000);

    const fsKeepalive = isHostMinimized
      ? window.setInterval(() => {
          if (minimizedSession.kind === 'room') {
            void touchRoomFirestore(id);
          } else {
            void touchLiveSessionFirestore(id);
          }
        }, 120000)
      : null;

    return () => {
      window.clearInterval(hb);
      if (fsKeepalive) window.clearInterval(fsKeepalive);
    };
  }, [minimizedSession]);

  const navigateTopLevel = (nextScreen: ScreenId) => {
    if (nextScreen === 'profile') {
      setViewingProfileId(null);
    }
    setScreen(nextScreen);
  };

  const openUserProfile = (targetUserId: string) => {
    if (
      !targetUserId ||
      targetUserId === user.id ||
      (Boolean(user.uid) && targetUserId === user.uid)
    ) {
      setViewingProfileId(null);
    } else {
      setViewingProfileId(targetUserId);
    }
    setScreen('profile');
  };

  const handleEnterSandboxTest = async (sandboxTestId: string) => {
    setSandboxBusy(true);
    setSandboxMessage(null);
    try {
      await agoraService.leaveAudioRoom().catch(() => {});
      await agoraService.leaveVideoLive().catch(() => {});
      setMinimizedSession(null);

      if (!isSandboxSession) {
        realSnapshotRef.current = {
          user,
          coins,
          email: activeAccountEmail,
        };
      }

      const res = await createBackendSession({
        sandboxTestId,
        role: sandboxTestId === 'test_host_01' ? 'HOST' : 'VIEWER',
      });

      setIsSandboxSession(true);
      setServerAdminVerified(false);
      setActiveAccountEmail(null);
      setUser(
        mergeServerProfile(
          {
            ...EMPTY_USER_PROFILE,
            id: res.userId,
            name: res.username,
            handle: `@${res.userId}`,
            avatar: DEFAULT_AVATAR_SVG,
          },
          res.profile
        )
      );
      setCoins(res.coins ?? 0);
      setViewingProfileId(null);
      if (screen === 'login' || screen === 'register' || screen === 'splash') {
        setScreen('rooms');
      }
      setSandboxMessage(`Active Sandbox: ${res.username} (${res.userId})`);
    } catch {
      setSandboxMessage('Could not switch sandbox test ID.');
    } finally {
      setSandboxBusy(false);
    }
  };

  const handleExitSandbox = async () => {
    setSandboxBusy(true);
    try {
      await agoraService.leaveAudioRoom().catch(() => {});
      await agoraService.leaveVideoLive().catch(() => {});
      setMinimizedSession(null);

      const snap = realSnapshotRef.current;
      const restoredUser = snap?.user || createLocalUserProfile();
      const restoredCoins = snap?.coins ?? 0;
      setIsSandboxSession(false);
      setActiveAccountEmail(snap?.email || null);
      setUser(restoredUser);
      setCoins(restoredCoins);

      await createBackendSession({
        userId: restoredUser.uid || restoredUser.id,
        username: restoredUser.name,
        avatar: restoredUser.avatar,
        role: 'VIEWER',
      }).catch(() => {});
      setSandboxMessage('Returned to real user session.');
    } finally {
      setSandboxBusy(false);
    }
  };

  const handleSeedSandboxData = async () => {
    setSandboxBusy(true);
    setSandboxMessage(null);
    try {
      const res = await seedDevSandboxApi();
      if (res?.ok) {
        setSandboxMessage(
          `Seeded Test Room (${res.room?.roomCode || '990101'}) & Test Live Stream.`
        );
      } else {
        setSandboxMessage('Could not seed sandbox data.');
      }
    } finally {
      setSandboxBusy(false);
    }
  };

  const handleToggleLike = (videoId: string) => {
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id !== videoId) return v;
        const liked = !v.likedByMe;
        const nextCount = Math.max(0, v.likes + (liked ? 1 : -1));
        const formatted =
          nextCount >= 1000
            ? `${(nextCount / 1000).toFixed(1)}K`
            : String(nextCount);
        return { ...v, likedByMe: liked, likes: nextCount, likesDisplay: formatted };
      })
    );
  };

  const handlePublishVideo = async (payload: {
    caption: string;
    hashtags: string;
    sound: string;
    videoUrl?: string;
    poster: string;
  }) => {
    const serverVideo = await publishVideoApi({
      caption: payload.caption,
      hashtags: payload.hashtags,
      category: 'For You',
      poster: payload.poster,
      videoUrl: payload.videoUrl,
      soundName: payload.sound,
    });

    const newPost: VideoPost = serverVideo || {
      id: `v-${Date.now()}`,
      authorId: user.id,
      handle: user.handle,
      displayName: user.name,
      verified: user.verified,
      avatar: user.avatar || DEFAULT_AVATAR_SVG,
      poster: payload.poster || user.avatar || DEFAULT_AVATAR_SVG,
      videoUrl: payload.videoUrl,
      caption: payload.caption,
      hashtags: payload.hashtags,
      likes: 0,
      likesDisplay: '0',
      commentsDisplay: '0',
      sharesDisplay: '0',
      viewsDisplay: '1',
      category: 'For You',
      soundName: payload.sound,
      likedByMe: false,
    };

    setVideos((prev) => [newPost, ...prev]);
    setUser((u) => ({ ...u, videosCount: u.videosCount + 1 }));
    void publishVideoToFirestore(newPost).catch(() => {});
    setScreen('home');
  };

  const handleSpendCoins = (gift: GiftItem, count = 1): boolean => {
    const total = gift.price * count;
    if (coins < total) return false;
    setCoins((c) => c - total);
    const title = `Sent ${gift.name}${count > 1 ? ` x${count}` : ''}`;
    setTransactions((prev) => [
      {
        id: `tx-${Date.now()}`,
        title,
        amount: -total,
        type: 'gift',
        time: 'Just now',
      },
      ...prev,
    ]);
    void spendWalletApi(total, title).catch(() => {});
    return true;
  };

  const handleBuyCoins = (pkg: CoinPackage) => {
    setCoins((c) => c + pkg.coins);
    const title = `Top Up — ${pkg.label}`;
    setTransactions((prev) => [
      {
        id: `tx-${Date.now()}`,
        title,
        amount: pkg.coins,
        type: 'topup',
        time: 'Just now',
      },
      ...prev,
    ]);
    void topupWalletApi(pkg.coins, title, 'topup').catch(() => {});
  };

  const handleEarnDaily = () => {
    setCoins((c) => c + 250);
    setTransactions((prev) => [
      {
        id: `tx-${Date.now()}`,
        title: 'Daily Check-In Bonus',
        amount: 250,
        type: 'earn',
        time: 'Just now',
      },
      ...prev,
    ]);
    void topupWalletApi(250, 'Daily Check-In Bonus', 'earn').catch(() => {});
  };

  const handleUpgradeVip = (level: number, cost: number): boolean => {
    if (coins < cost) return false;
    setCoins((c) => c - cost);
    setUser((u) => ({ ...u, vipLevel: level }));
    const title = `Upgraded to VIP ${level}`;
    setTransactions((prev) => [
      {
        id: `tx-${Date.now()}`,
        title,
        amount: -cost,
        type: 'gift',
        time: 'Just now',
      },
      ...prev,
    ]);
    void spendWalletApi(cost, title).catch(() => {});
    return true;
  };

  const handleCreateOrFocusThread = (thread: InboxThread) => {
    setThreads((prev) => {
      if (prev.some((t) => t.id === thread.id)) return prev;
      return [thread, ...prev];
    });
  };

  const handleSendMessage = (
    threadId: string,
    payload: {
      id?: string;
      text: string;
      kind?: 'text' | 'image' | 'video' | 'voice' | 'gift';
      mediaUrl?: string;
      durationSec?: number;
      giftName?: string;
      replyToId?: string;
      replyToText?: string;
      replyToSender?: string;
    }
  ) => {
    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? {
              ...t,
              lastMessage: payload.text,
              time: 'now',
              unread: 0,
              messages: [
                ...t.messages,
                {
                  id: payload.id || `tm-${Date.now()}`,
                  senderId: user.id,
                  fromMe: true,
                  text: payload.text,
                  time: 'Just now',
                  kind: payload.kind || 'text',
                  mediaUrl: payload.mediaUrl,
                  durationSec: payload.durationSec,
                  giftName: payload.giftName,
                  replyToId: payload.replyToId,
                  replyToText: payload.replyToText,
                  replyToSender: payload.replyToSender,
                },
              ],
            }
          : t
      )
    );
  };

  const handleEditMessage = (
    threadId: string,
    msgId: string,
    text: string,
    updated?: DirectMessage
  ) => {
    setThreads((prev) =>
      prev.map((t) =>
        t.id !== threadId
          ? t
          : {
              ...t,
              messages: t.messages.map((m) =>
                m.id === msgId
                  ? updated
                    ? { ...m, ...updated, fromMe: true }
                    : { ...m, text, edited: true }
                  : m
              ),
            }
      )
    );
  };

  const handleDeleteMessage = (
    threadId: string,
    msgId: string,
    updated?: DirectMessage
  ) => {
    setThreads((prev) =>
      prev.map((t) =>
        t.id !== threadId
          ? t
          : {
              ...t,
              messages: t.messages.map((m) =>
                m.id === msgId
                  ? updated
                    ? { ...m, ...updated, fromMe: true }
                    : { ...m, text: 'This message was deleted', deleted: true }
                  : m
              ),
            }
      )
    );
  };

  const handleRecordCall = (record: CallRecord, deduct50AudioPoints: boolean) => {
    setCallHistory((prev) => [record, ...prev]);
    if (deduct50AudioPoints) {
      setUser((u) => ({
        ...u,
        profilePoints: Math.max(0, u.profilePoints - 50),
      }));
      setTransactions((prev) => [
        {
          id: `tx-${Date.now()}`,
          title: `Audio Call Fee (${record.name})`,
          amount: -50,
          type: 'call',
          time: 'Just now',
        },
        ...prev,
      ]);
    }
  };

  const handleStartDirectChatFromProfile = async (target: {
    id: string;
    name: string;
    avatar: string;
  }) => {
    const created = await startDmThreadApi(target.id, target.name, target.avatar);
    const thread: InboxThread = created || {
      id: `dm-${target.id}`,
      targetUserId: target.id,
      name: target.name,
      handle: `@${target.name.replace(/\s+/g, '').toLowerCase()}`,
      avatar: target.avatar || DEFAULT_AVATAR_SVG,
      lastMessage: '',
      time: 'now',
      unread: 0,
      online: true,
      messages: [],
    };
    handleCreateOrFocusThread(thread);
    setInitialInboxThreadId(thread.id);
    setScreen('inbox');
  };

  const handleExpandMinimized = () => {
    if (!minimizedSession) return;
    if (minimizedSession.kind === 'room') {
      setRestoreRoomPayload({
        room: minimizedSession.room,
        role: minimizedSession.role,
      });
      setMinimizedSession(null);
      setScreen('rooms');
    } else {
      setRestoreLivePayload({
        stream: minimizedSession.stream,
        isOwnBroadcast: minimizedSession.isOwnBroadcast,
      });
      setMinimizedSession(null);
      setScreen('live');
    }
  };

  const handleCloseMinimized = async () => {
    if (!minimizedSession) return;
    if (minimizedSession.kind === 'room') {
      await agoraService.leaveAudioRoom().catch(() => {});
      if (minimizedSession.role === 'host') {
        await Promise.all([
          endRoomApi(minimizedSession.room.id).catch(() => {}),
          updateRoomFirestore(minimizedSession.room.id, { status: 'closed' }),
          cleanupOwnStaleSessionsFirestore(user.uid || user.id, {
            cleanLive: false,
            cleanRooms: true,
          }),
        ]);
      } else {
        await leaveRoomApi(minimizedSession.room.id).catch(() => {});
      }
    } else {
      await agoraService.leaveVideoLive().catch(() => {});
      if (minimizedSession.isOwnBroadcast) {
        await Promise.all([
          endLiveStreamApi(minimizedSession.stream.id).catch(() => {}),
          updateLiveSessionFirestore(minimizedSession.stream.id, { status: 'ended' }),
          cleanupOwnStaleSessionsFirestore(user.uid || user.id, {
            cleanLive: true,
            cleanRooms: false,
          }),
        ]);
      } else {
        await leaveLiveStreamApi(minimizedSession.stream.id).catch(() => {});
      }
    }
    setMinimizedSession(null);
  };

  const unreadInboxCount = threads.reduce((acc, t) => acc + t.unread, 0);

  const showBottomNav =
    !immersiveActive &&
    screen !== 'splash' &&
    screen !== 'login' &&
    screen !== 'register' &&
    screen !== 'create';

  const renderActiveScreen = () => {
    switch (screen) {
      case 'splash':
        return <SplashScreen onDone={() => setSplashDone(true)} />;
      case 'register':
        return (
          <RegisterScreen
            onNavigate={navigateTopLevel}
            onAuthenticated={async (name, fbUser) => {
              const targetId = fbUser?.uid || user.uid || user.id;
              const updatedName = name?.trim() || fbUser?.displayName || user.name;
              const idToken = fbUser ? await fbUser.getIdToken().catch(() => null) : null;
              if (idToken) setFirebaseIdToken(idToken);
              setUser((u) => ({
                ...u,
                id: targetId,
                uid: fbUser?.uid || u.uid,
                name: updatedName,
              }));
              await createBackendSession({
                userId: targetId,
                username: updatedName,
                avatar: fbUser?.photoURL || user.avatar,
                role: 'VIEWER',
              }).catch(() => {});
              setScreen('home');
            }}
          />
        );
      case 'login':
        return (
          <LoginScreen
            onNavigate={navigateTopLevel}
            onAuthenticated={async (_name, fbUser) => {
              const targetId = fbUser?.uid || user.uid || user.id;
              const idToken = fbUser ? await fbUser.getIdToken().catch(() => null) : null;
              if (idToken) setFirebaseIdToken(idToken);
              await createBackendSession({
                userId: targetId,
                username: fbUser?.displayName || user.name,
                avatar: fbUser?.photoURL || user.avatar,
                role: 'VIEWER',
              }).catch(() => {});
              setScreen('home');
            }}
            onLaunchSandboxTest={handleEnterSandboxTest}
          />
        );
      case 'home':
        return (
          <HomeFeedScreen
            user={user}
            videos={videos}
            onToggleLike={handleToggleLike}
            onNavigate={navigateTopLevel}
            onViewProfile={openUserProfile}
          />
        );
      case 'live':
        return (
          <LiveVideoScreen
            user={user}
            coins={coins}
            giftsCatalog={giftsCatalog}
            externalActiveStream={restoreLivePayload}
            onClearExternalStream={() => setRestoreLivePayload(null)}
            onClearMinimizedSession={() => setMinimizedSession(null)}
            onMinimizeLive={(stream, isOwnBroadcast) => {
              setMinimizedSession({ kind: 'live', stream, isOwnBroadcast });
              setImmersiveActive(false);
            }}
            onSpendCoins={handleSpendCoins}
            onNavigate={navigateTopLevel}
            onViewProfile={openUserProfile}
            onImmersiveChange={setImmersiveActive}
          />
        );
      case 'guest':
        return (
          <GuestLiveScreen
            onNavigate={navigateTopLevel}
            onSelectStream={(s) => {
              const effectiveUid = user.uid || user.id;
              const isOwn = Boolean(s.hostId && effectiveUid && s.hostId === effectiveUid);
              const count = Math.max(1, Number(s.viewers || 1));
              setRestoreLivePayload({
                isOwnBroadcast: isOwn,
                stream: {
                  id: s.id,
                  hostId: s.hostId,
                  hostName: s.hostName,
                  avatar: s.hostAvatar || DEFAULT_AVATAR_SVG,
                  thumbnail: s.hostAvatar || DEFAULT_AVATAR_SVG,
                  viewers: count >= 1000 ? `${(count / 1000).toFixed(1)}K` : String(count),
                  viewerCount: count,
                  category: s.category === 'Following' ? 'Following' : 'Popular',
                  title: s.title || `${s.hostName} Live`,
                  level: s.level || 0,
                  vipLevel: s.vipLevel || 0,
                  channelName: s.channelName,
                  isLive: s.isLive,
                },
              });
              navigateTopLevel('live');
            }}
          />
        );
      case 'rooms':
        return (
          <RoomsModuleScreen
            user={user}
            coins={coins}
            giftsCatalog={giftsCatalog}
            externalActiveRoom={restoreRoomPayload}
            onClearExternalRoom={() => setRestoreRoomPayload(null)}
            onClearMinimizedSession={() => setMinimizedSession(null)}
            onMinimizeRoom={(room, role) => {
              setMinimizedSession({
                kind: 'room',
                room,
                role,
                channelName: `room_${room.roomCode}`,
              });
              setImmersiveActive(false);
            }}
            onSpendCoins={handleSpendCoins}
            onNavigate={navigateTopLevel}
            onViewProfile={openUserProfile}
            onImmersiveChange={setImmersiveActive}
          />
        );
      case 'discover':
        return (
          <DiscoverScreen
            currentUser={user}
            onNavigate={navigateTopLevel}
            onViewProfile={openUserProfile}
          />
        );
      case 'create':
        return (
          <CreateVideoScreen
            user={user}
            onNavigate={navigateTopLevel}
            onPublishVideo={handlePublishVideo}
          />
        );
      case 'inbox':
        return (
          <InboxScreen
            currentUser={user}
            threads={threads}
            initialThreadId={initialInboxThreadId}
            onClearInitialThread={() => setInitialInboxThreadId(null)}
            notifications={notifications}
            callHistory={callHistory}
            profilePoints={user.profilePoints}
            coins={coins}
            giftsCatalog={giftsCatalog}
            onCreateThread={handleCreateOrFocusThread}
            onSendMessage={handleSendMessage}
            onEditMessage={handleEditMessage}
            onDeleteMessage={handleDeleteMessage}
            onDeleteThread={(id) =>
              setThreads((prev) => prev.filter((t) => t.id !== id))
            }
            onToggleBlockThread={(id) =>
              setThreads((prev) =>
                prev.map((t) => (t.id === id ? { ...t, blocked: true } : t))
              )
            }
            onAcceptRequest={(id) =>
              setThreads((prev) =>
                prev.map((t) => (t.id === id ? { ...t, isRequest: false } : t))
              )
            }
            onMarkAllRead={() =>
              setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
            }
            onRecordCall={handleRecordCall}
            onSpendGiftInChat={(g) => handleSpendCoins(g, 1)}
            onNavigate={navigateTopLevel}
          />
        );
      case 'notifications':
        return (
          <NotificationsScreen
            items={notifications}
            onMarkAllRead={() =>
              setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
            }
            onNavigate={navigateTopLevel}
          />
        );
      case 'profile':
        return (
          <ProfileScreen
            user={user}
            viewingUserId={viewingProfileId}
            canOpenAdmin={canOpenAdmin}
            videos={videos}
            coins={coins}
            onUpdateProfile={(updates) => {
              setUser((u) => {
                const next = { ...u, ...updates };
                if (!isSandboxSession && (u.uid || next.uid)) {
                  void syncUserProfileToFirestore(next, u.uid || next.uid).catch(() => {});
                }
                return next;
              });
            }}
            onBackToOwnProfile={() => setViewingProfileId(null)}
            onStartDirectChat={handleStartDirectChatFromProfile}
            onNavigate={navigateTopLevel}
          />
        );
      case 'store':
        return (
          <StoreScreen
            coins={coins}
            storeCatalog={storeCatalog}
            giftsCatalog={giftsCatalog}
            onBuyGift={(g) => handleSpendCoins(g, 1)}
            onNavigate={navigateTopLevel}
          />
        );
      case 'gifts':
        return (
          <GiftsScreen
            coins={coins}
            giftsCatalog={giftsCatalog}
            onSendGift={handleSpendCoins}
            onNavigate={navigateTopLevel}
          />
        );
      case 'wallet':
        return (
          <WalletScreen
            coins={coins}
            transactions={transactions}
            storeCatalog={storeCatalog}
            onBuyCoins={handleBuyCoins}
            onEarnDaily={handleEarnDaily}
            onNavigate={navigateTopLevel}
          />
        );
      case 'vip':
        return (
          <VipScreen
            vipLevel={user.vipLevel}
            coins={coins}
            onUpgradeVip={handleUpgradeVip}
            onNavigate={navigateTopLevel}
          />
        );
      case 'games':
        return (
          <GamesScreen
            coins={coins}
            isTestAccount={isTestAccount}
            onGameSettled={(nextCoins, tx) => {
              setCoins(nextCoins);
              if (tx) {
                setTransactions((prev) => [tx, ...prev]);
              }
            }}
            onNavigate={navigateTopLevel}
          />
        );
      case 'settings':
        return (
          <SettingsScreen
            canOpenAdmin={canOpenAdmin}
            onNavigate={navigateTopLevel}
            onLogout={() => {
              wasFirebaseSignedInRef.current = false;
              setServerAdminVerified(false);
              void handleCloseMinimized();
              void agoraService.leaveAudioRoom().catch(() => {});
              void agoraService.leaveVideoLive().catch(() => {});
              void logoutFirebase().catch(() => {});
              resetLocalSessionState();
              setScreen('login');
            }}
          />
        );
      case 'admin':
        return canOpenAdmin ? (
          <AdminPanelScreen
            canOpenAdmin={canOpenAdmin}
            adminEmail={activeAccountEmail || auth.currentUser?.email || null}
            onNavigate={navigateTopLevel}
            onCatalogChanged={() => void refreshCatalogs()}
          />
        ) : (
          <HomeFeedScreen
            user={user}
            videos={videos}
            onToggleLike={handleToggleLike}
            onNavigate={navigateTopLevel}
            onViewProfile={openUserProfile}
          />
        );
      case 'cp':
        return (
          <CpManagementPanel
            mode="portal"
            onBack={() => navigateTopLevel('settings')}
            defaultName={user.name}
            defaultEmail={activeAccountEmail || auth.currentUser?.email || ''}
          />
        );
      case 'genc':
        return (
          <GenCManagementPanel
            mode="portal"
            onBack={() => navigateTopLevel('settings')}
            defaultName={user.name}
            defaultEmail={activeAccountEmail || auth.currentUser?.email || ''}
          />
        );
    }
  };

  return (
    <div className="min-h-screen w-full vm-bg-app vm-themed-shell relative overflow-hidden flex items-center justify-center">
      {/* Ambient Theme Studio Background Glow on Desktop */}
      <div
        aria-hidden="true"
        className="hidden lg:block fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 18% 25%, var(--vm-glow), transparent 45%), radial-gradient(circle at 75% 55%, var(--vm-glow), transparent 50%), radial-gradient(circle at 50% 100%, rgba(245,184,46,0.08), transparent 40%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[1260px] mx-auto flex flex-col lg:flex-row items-center justify-center lg:justify-between gap-8 lg:px-8 lg:py-5">
        {/* Desktop Left Brand Showcase & Quick Navigation */}
        <aside className="hidden lg:flex flex-col w-[460px] shrink-0 space-y-5">
          <div className="flex items-center gap-6">
            <AppIconBadge />
            <div>
              <div className="font-display font-black text-4xl tracking-tight leading-none flex items-baseline gap-2">
                <span className="bg-gradient-to-b from-slate-900 via-slate-700 to-slate-500 dark:from-white dark:via-zinc-200 dark:to-zinc-400 bg-clip-text text-transparent">
                  VidMate
                </span>
                <span className="italic text-[var(--vm-primary-bright)] drop-shadow-[0_0_16px_var(--vm-glow)]">
                  LIVE
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-600 dark:text-zinc-300 tracking-wide">
                Short Video &nbsp;|&nbsp; Live &nbsp;|&nbsp; Rooms &nbsp;|&nbsp; Guest
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {FEATURE_PILLS.map((pill) => {
              const Icon = pill.icon;
              const isActive = screen === pill.screen;
              return (
                <button
                  key={pill.screen}
                  type="button"
                  onClick={() => navigateTopLevel(pill.screen)}
                  className={`h-11 rounded-full px-2 flex items-center gap-2.5 text-left transition-all hover:brightness-110 ${
                    isActive ? 'vm-feature-pill-active' : 'vm-feature-pill'
                  }`}
                >
                  <div className="w-8 h-8 rounded-full vm-gloss-red flex items-center justify-center text-white shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span
                    className={`text-[13px] font-bold truncate ${
                      isActive ? 'text-white' : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {pill.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="vm-card rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-700 dark:text-[#F5B82E]">
                All VidMate LIVE Screens
              </span>
              <span className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono-num">
                Coins: {coins.toLocaleString()}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_SCREEN_CHIPS.map((item) => {
                const active = screen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTopLevel(item.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all ${
                      active
                        ? 'vm-gloss-red text-white'
                        : 'bg-white/80 dark:bg-black/60 border border-slate-300 dark:border-white/15 text-slate-700 dark:text-zinc-300 hover:border-[#ff3a4a]/60 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="vm-card rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-amber-700 dark:text-[#FFE07D]">
                Dev Sandbox Test IDs (Isolated)
              </span>
              <div className="flex items-center gap-1.5">
                {isSandboxSession && (
                  <button
                    type="button"
                    disabled={sandboxBusy}
                    onClick={() => void handleExitSandbox()}
                    className="px-2 py-0.5 rounded-full bg-emerald-600/85 text-[10px] font-bold text-white"
                  >
                    Exit Sandbox
                  </button>
                )}
                <button
                  type="button"
                  disabled={sandboxBusy}
                  onClick={() => void handleSeedSandboxData()}
                  className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-white/10 hover:bg-slate-300 dark:hover:bg-white/20 text-[10px] font-semibold text-slate-800 dark:text-zinc-200"
                >
                  Seed Test Room &amp; Live
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(sandboxAccounts.length > 0
                ? sandboxAccounts.map((a) => ({
                    id: a.profile.id,
                    label: a.profile.name.replace('[Test] ', ''),
                  }))
                : [
                    { id: 'test_host_01', label: 'Host Sandbox 01' },
                    { id: 'test_cohost_02', label: 'Co-Host Sandbox 02' },
                    { id: 'test_speaker_03', label: 'Speaker Sandbox 03' },
                    { id: 'test_viewer_04', label: 'Viewer Sandbox 04' },
                  ]
              ).map((acc) => {
                const active = isSandboxSession && user.id === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    disabled={sandboxBusy}
                    onClick={() => void handleEnterSandboxTest(acc.id)}
                    className={`px-2.5 py-1.5 rounded-xl text-[10px] font-semibold text-left truncate border transition-all ${
                      active
                        ? 'vm-gloss-red border-[#FF4657] text-white'
                        : 'bg-white/80 dark:bg-black/55 border-slate-300 dark:border-white/10 text-slate-800 dark:text-zinc-300 hover:border-[#F5B82E]/60'
                    }`}
                  >
                    {acc.label}
                  </button>
                );
              })}
            </div>
            {sandboxMessage && (
              <div className="text-[10px] text-amber-700 dark:text-[#FFE07D] truncate">
                {sandboxMessage}
              </div>
            )}
          </div>
        </aside>

        {/* Interactive Phone Viewport */}
        <main className="w-full sm:w-[392px] h-[100dvh] sm:h-[812px] sm:rounded-[44px] sm:p-[7px] vm-phone-bezel flex flex-col shrink-0 overflow-hidden">
          <div className="relative flex-1 w-full h-full sm:rounded-[38px] vm-bg-app overflow-hidden flex flex-col">
            {settings.maintenanceMode && !canOpenAdmin && (
              <div className="px-3 py-1.5 bg-amber-500/20 border-b border-amber-500/40 text-center text-[10px] font-bold text-amber-800 dark:text-amber-200">
                Scheduled Maintenance Mode is active — some actions may be limited.
              </div>
            )}
            {accountAlert && (
              <div className="px-3 py-1.5 bg-red-500/20 border-b border-red-500/40 text-center text-[10px] font-bold text-red-700 dark:text-red-200">
                {accountAlert}
              </div>
            )}
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
              {renderActiveScreen()}
            </div>

            {/* Minimized Party Room / Live Video Floating Mini-Bar */}
            {minimizedSession && !immersiveActive && (
              <div className="mx-3 mb-2 px-3 py-2 rounded-2xl vm-card-gold flex items-center justify-between gap-2 shadow-[0_0_20px_rgba(229,9,20,0.45)] z-30">
                <button
                  type="button"
                  onClick={handleExpandMinimized}
                  className="flex-1 flex items-center gap-2.5 min-w-0 text-left"
                >
                  <div className="relative shrink-0">
                    <img
                      src={
                        minimizedSession.kind === 'room'
                          ? minimizedSession.room.hostAvatar || DEFAULT_AVATAR_SVG
                          : minimizedSession.stream.avatar || DEFAULT_AVATAR_SVG
                      }
                      alt="Active Session"
                      className="w-9 h-9 rounded-full object-cover border border-[#F5B82E]"
                    />
                    <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#FF2436] border border-black animate-pulse" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                      {minimizedSession.kind === 'room'
                        ? minimizedSession.room.title
                        : minimizedSession.stream.title}
                    </div>
                    <div className="text-[9px] text-amber-700 dark:text-[#FFE07D] flex items-center gap-1">
                      <Maximize2 className="w-2.5 h-2.5" />
                      <span>
                        {minimizedSession.kind === 'room'
                          ? 'Party Room Active · Tap to Return'
                          : 'Video Live Active · Tap to Return'}
                      </span>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => void handleCloseMinimized()}
                  aria-label="Leave Minimized Session"
                  className="w-7 h-7 rounded-full bg-slate-200 dark:bg-black/70 border border-slate-300 dark:border-white/20 flex items-center justify-center text-slate-800 dark:text-zinc-200 hover:text-slate-950 dark:hover:text-white shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Persistent 5-Tab Bottom Navigation (Auto-hidden in Active Fullscreen Live/Rooms) */}
            {showBottomNav && (
              <BottomNav
                activeScreen={screen}
                onNavigate={navigateTopLevel}
                unreadInbox={unreadInboxCount}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <ThemeProvider>
        <VidMateAppContent />
      </ThemeProvider>
    </AppErrorBoundary>
  );
}
