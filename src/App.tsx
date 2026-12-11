import React, { useEffect, useState } from 'react';
import {
  Play,
  Radio,
  Users,
  UserPlus,
  Gift,
  ShoppingCart,
  Coins,
  Crown,
  Wifi,
  BatteryFull,
  Signal,
} from 'lucide-react';
import {
  CallRecord,
  CoinPackage,
  GiftItem,
  InboxThread,
  NotificationItem,
  ScreenId,
  UserProfile,
  VideoPost,
  WalletTransaction,
} from './types';
import {
  INITIAL_CALL_HISTORY,
  INITIAL_NOTIFICATIONS,
  INITIAL_THREADS,
  INITIAL_TRANSACTIONS,
  INITIAL_USER,
  INITIAL_VIDEOS,
  PORTRAITS,
} from './data/mockData';
import { AppIconBadge, BottomNav } from './components/VidMateBrand';
import { LoginScreen, RegisterScreen, SplashScreen } from './screens/AuthScreens';
import {
  CreateVideoScreen,
  DiscoverScreen,
  HomeFeedScreen,
} from './screens/HomeAndDiscoverScreens';
import {
  GuestLiveScreen,
  PkBattleScreen,
} from './screens/LiveAndRoomsScreens';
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

const FEATURE_PILLS: {
  label: string;
  screen: ScreenId;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { label: 'Short Videos', screen: 'home', icon: Play },
  { label: 'Live Streaming', screen: 'live', icon: Radio },
  { label: 'Rooms & Chat', screen: 'rooms', icon: Users },
  { label: 'Guest Live', screen: 'guest', icon: UserPlus },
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
  { id: 'pk', label: 'PK Battle' },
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

export default function App() {
  const [screen, setScreen] = useState<ScreenId>('splash');
  const [coins, setCoins] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('vm_coins');
      return saved ? Number(saved) : 52680;
    } catch {
      return 52680;
    }
  });
  const [user, setUser] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem('vm_user');
      return saved ? { ...INITIAL_USER, ...JSON.parse(saved) } : INITIAL_USER;
    } catch {
      return INITIAL_USER;
    }
  });
  const [videos, setVideos] = useState<VideoPost[]>(INITIAL_VIDEOS);
  const [threads, setThreads] = useState<InboxThread[]>(INITIAL_THREADS);
  const [callHistory, setCallHistory] = useState<CallRecord[]>(INITIAL_CALL_HISTORY);
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [transactions, setTransactions] =
    useState<WalletTransaction[]>(INITIAL_TRANSACTIONS);

  useEffect(() => {
    try {
      localStorage.setItem('vm_coins', String(coins));
    } catch {
      // ignore storage quota
    }
  }, [coins]);

  useEffect(() => {
    try {
      localStorage.setItem('vm_user', JSON.stringify(user));
    } catch {
      // ignore storage quota
    }
  }, [user]);

  const handleToggleLike = (videoId: string) => {
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id !== videoId) return v;
        const liked = !v.likedByMe;
        const nextCount = v.likes + (liked ? 1 : -1);
        const formatted =
          nextCount >= 1000
            ? `${(nextCount / 1000).toFixed(1)}K`
            : String(nextCount);
        return { ...v, likedByMe: liked, likes: nextCount, likesDisplay: formatted };
      })
    );
  };

  const handlePublishVideo = (caption: string, hashtags: string, sound: string) => {
    const newPost: VideoPost = {
      id: `v-${Date.now()}`,
      handle: user.handle,
      displayName: user.name,
      verified: user.verified,
      avatar: user.avatar,
      poster: PORTRAITS.sania,
      caption,
      hashtags,
      likes: 1,
      likesDisplay: '1',
      commentsDisplay: '0',
      sharesDisplay: '0',
      viewsDisplay: '1',
      category: 'For You',
      soundName: sound,
      likedByMe: true,
    };
    setVideos((prev) => [newPost, ...prev]);
    setUser((u) => ({ ...u, videosCount: u.videosCount + 1 }));
    setScreen('home');
  };

  const handleSpendCoins = (gift: GiftItem, count = 1): boolean => {
    const total = gift.price * count;
    if (coins < total) return false;
    setCoins((c) => c - total);
    setTransactions((prev) => [
      {
        id: `tx-${Date.now()}`,
        title: `Sent ${gift.name}${count > 1 ? ` x${count}` : ''}`,
        amount: -total,
        type: 'gift',
        time: 'Just now',
      },
      ...prev,
    ]);
    return true;
  };

  const handleBuyCoins = (pkg: CoinPackage) => {
    setCoins((c) => c + pkg.coins);
    setTransactions((prev) => [
      {
        id: `tx-${Date.now()}`,
        title: `Top Up — ${pkg.label}`,
        amount: pkg.coins,
        type: 'topup',
        time: 'Just now',
      },
      ...prev,
    ]);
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
  };

  const handleUpgradeVip = (level: number, cost: number): boolean => {
    if (coins < cost) return false;
    setCoins((c) => c - cost);
    setUser((u) => ({ ...u, vipLevel: level }));
    setTransactions((prev) => [
      {
        id: `tx-${Date.now()}`,
        title: `Upgraded to VIP ${level}`,
        amount: -cost,
        type: 'gift',
        time: 'Just now',
      },
      ...prev,
    ]);
    return true;
  };

  const handleSendMessage = (
    threadId: string,
    payload: {
      text: string;
      kind?: 'text' | 'image' | 'video' | 'voice' | 'gift';
      mediaUrl?: string;
      durationSec?: number;
      giftName?: string;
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
                  id: `tm-${Date.now()}`,
                  fromMe: true,
                  text: payload.text,
                  time: 'Just now',
                  kind: payload.kind || 'text',
                  mediaUrl: payload.mediaUrl,
                  durationSec: payload.durationSec,
                  giftName: payload.giftName,
                },
              ],
            }
          : t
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

  const unreadInboxCount = threads.reduce((acc, t) => acc + t.unread, 0);

  const showBottomNav =
    screen !== 'splash' &&
    screen !== 'login' &&
    screen !== 'register' &&
    screen !== 'create';

  const renderActiveScreen = () => {
    switch (screen) {
      case 'splash':
        return <SplashScreen onDone={() => setScreen('register')} />;
      case 'register':
        return (
          <RegisterScreen
            onNavigate={setScreen}
            onAuthenticated={(name) => {
              if (name) setUser((u) => ({ ...u, name }));
              setScreen('home');
            }}
          />
        );
      case 'login':
        return (
          <LoginScreen
            onNavigate={setScreen}
            onAuthenticated={() => setScreen('home')}
          />
        );
      case 'home':
        return (
          <HomeFeedScreen
            videos={videos}
            onToggleLike={handleToggleLike}
            onNavigate={setScreen}
          />
        );
      case 'live':
        return (
          <LiveVideoScreen
            user={user}
            coins={coins}
            onSpendCoins={handleSpendCoins}
            onNavigate={setScreen}
          />
        );
      case 'guest':
        return <GuestLiveScreen onNavigate={setScreen} />;
      case 'rooms':
        return (
          <RoomsModuleScreen
            user={user}
            coins={coins}
            onSpendCoins={handleSpendCoins}
            onNavigate={setScreen}
          />
        );
      case 'pk':
        return (
          <PkBattleScreen
            coins={coins}
            onSendGift={(g) => handleSpendCoins(g, 1)}
            onNavigate={setScreen}
          />
        );
      case 'discover':
        return <DiscoverScreen onNavigate={setScreen} />;
      case 'create':
        return (
          <CreateVideoScreen
            onNavigate={setScreen}
            onPublishVideo={handlePublishVideo}
          />
        );
      case 'inbox':
        return (
          <InboxScreen
            threads={threads}
            notifications={notifications}
            callHistory={callHistory}
            profilePoints={user.profilePoints}
            coins={coins}
            onSendMessage={handleSendMessage}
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
            onNavigate={setScreen}
          />
        );
      case 'notifications':
        return (
          <NotificationsScreen
            items={notifications}
            onMarkAllRead={() =>
              setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
            }
            onNavigate={setScreen}
          />
        );
      case 'profile':
        return (
          <ProfileScreen
            user={user}
            videos={videos}
            coins={coins}
            onUpdateProfile={(updates) => setUser((u) => ({ ...u, ...updates }))}
            onNavigate={setScreen}
          />
        );
      case 'store':
        return (
          <StoreScreen
            coins={coins}
            onBuyGift={(g) => handleSpendCoins(g, 1)}
            onNavigate={setScreen}
          />
        );
      case 'gifts':
        return (
          <GiftsScreen
            coins={coins}
            onSendGift={handleSpendCoins}
            onNavigate={setScreen}
          />
        );
      case 'wallet':
        return (
          <WalletScreen
            coins={coins}
            transactions={transactions}
            onBuyCoins={handleBuyCoins}
            onEarnDaily={handleEarnDaily}
            onNavigate={setScreen}
          />
        );
      case 'vip':
        return (
          <VipScreen
            vipLevel={user.vipLevel}
            coins={coins}
            onUpgradeVip={handleUpgradeVip}
            onNavigate={setScreen}
          />
        );
      case 'settings':
        return (
          <SettingsScreen
            onNavigate={setScreen}
            onLogout={() => setScreen('login')}
          />
        );
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#050102] text-white relative overflow-hidden flex items-center justify-center">
      {/* Ambient Royal Crimson Studio Background Glow on Desktop */}
      <div
        aria-hidden="true"
        className="hidden lg:block fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 18% 25%, rgba(229,9,20,0.22), transparent 45%), radial-gradient(circle at 75% 55%, rgba(160,10,22,0.18), transparent 50%), radial-gradient(circle at 50% 100%, rgba(245,184,46,0.08), transparent 40%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[1260px] mx-auto flex flex-col lg:flex-row items-center justify-center lg:justify-between gap-8 lg:px-8 lg:py-5">
        {/* Desktop Left Brand Showcase & 18-Screen Quick Navigation */}
        <aside className="hidden lg:flex flex-col w-[460px] shrink-0 space-y-5">
          <div className="flex items-center gap-6">
            <AppIconBadge />
            <div>
              <div className="font-display font-black text-4xl tracking-tight leading-none flex items-baseline gap-2">
                <span className="bg-gradient-to-b from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
                  VidMate
                </span>
                <span className="italic text-[#FF2436] drop-shadow-[0_0_16px_rgba(229,9,20,0.8)]">
                  LIVE
                </span>
              </div>
              <p className="mt-2 text-sm text-zinc-300 tracking-wide">
                Short Video &nbsp;|&nbsp; Live &nbsp;|&nbsp; Rooms &nbsp;|&nbsp; Guest
              </p>
            </div>
          </div>

          {/* Glossy 3D Feature Pill Buttons matching Reference Artwork */}
          <div className="grid grid-cols-2 gap-2.5">
            {FEATURE_PILLS.map((pill) => {
              const Icon = pill.icon;
              const isActive = screen === pill.screen;
              return (
                <button
                  key={pill.screen}
                  type="button"
                  onClick={() => setScreen(pill.screen)}
                  className={`h-11 rounded-full px-2 flex items-center gap-2.5 text-left transition-all hover:brightness-115 ${
                    isActive ? 'vm-feature-pill-active' : 'vm-feature-pill'
                  }`}
                >
                  <div className="w-8 h-8 rounded-full vm-gloss-red flex items-center justify-center text-white shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-[13px] font-bold text-white truncate">
                    {pill.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Complete 18-Screen Selector */}
          <div className="vm-card rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#F5B82E]">
                All 18 VidMate LIVE Screens
              </span>
              <span className="text-[11px] text-zinc-400 font-mono-num">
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
                    onClick={() => setScreen(item.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all ${
                      active
                        ? 'vm-gloss-red text-white'
                        : 'bg-black/60 border border-white/15 text-zinc-300 hover:border-[#ff3a4a]/60 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Interactive Phone Viewport (Edge-to-Edge on mobile, Glossy Crimson/Gold Bezel on desktop) */}
        <main className="w-full sm:w-[392px] h-[100dvh] sm:h-[812px] sm:rounded-[44px] sm:p-[7px] vm-phone-bezel flex flex-col shrink-0 overflow-hidden">
          <div className="relative flex-1 w-full h-full sm:rounded-[38px] bg-[#060204] overflow-hidden flex flex-col">
            {/* Subtle Smartphone Status Bar */}
            <div className="shrink-0 h-6 px-5 pt-1 bg-black/70 flex items-center justify-between text-[10px] font-semibold text-zinc-200 z-30 select-none">
              <span className="font-mono-num">9:41</span>
              <div className="hidden sm:block w-24 h-3.5 rounded-full bg-black border border-white/10" />
              <div className="flex items-center gap-1.5">
                <Signal className="w-3 h-3" />
                <Wifi className="w-3 h-3" />
                <BatteryFull className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Active Screen Content */}
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
              {renderActiveScreen()}
            </div>

            {/* Persistent 5-Tab Bottom Navigation */}
            {showBottomNav && (
              <BottomNav
                activeScreen={screen}
                onNavigate={setScreen}
                unreadInbox={unreadInboxCount}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
