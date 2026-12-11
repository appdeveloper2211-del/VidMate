import React, { useState } from 'react';
import {
  ArrowLeft,
  Settings,
  ChevronRight,
  Gift,
  Sparkles,
  Crown,
  Frame,
  Receipt,
  Coins,
  ArrowUpRight,
  History,
  Shield,
  Lock,
  Bell,
  Radio,
  MessageSquare,
  Sliders,
  HelpCircle,
  Info,
  Search,
  Check,
  LogOut,
  X,
} from 'lucide-react';
import {
  COIN_PACKAGES,
  STORE_GIFTS,
} from '../data/mockData';
import { CoinPackage, GiftItem, ScreenId, WalletTransaction } from '../types';
import {
  CoinIcon,
  CoinStackIcon,
  CrownIcon,
  GiftArtwork,
} from '../components/VidMateBrand';
import {
  logoutFirebase,
  sendVerificationEmailFirebase,
  auth,
} from '../services/firebaseClient';
import { updatePrivacySettingsInFirestore } from '../services/firebaseDataService';


interface StoreProps {
  coins: number;
  onBuyGift: (gift: GiftItem) => boolean;
  onNavigate: (screen: ScreenId) => void;
}

export const StoreScreen: React.FC<StoreProps> = ({
  coins,
  onBuyGift,
  onNavigate,
}) => {
  const [category, setCategory] = useState<'All' | 'Gifts' | 'Frames' | 'Entry' | 'VIP'>('All');
  const [toast, setToast] = useState<string | null>(null);

  const visibleItems =
    category === 'All'
      ? STORE_GIFTS
      : STORE_GIFTS.filter((g) => g.category === category);

  const handlePurchase = (item: GiftItem) => {
    const ok = onBuyGift(item);
    if (!ok) {
      setToast('Not enough coins — opening Wallet');
      setTimeout(() => {
        setToast(null);
        onNavigate('wallet');
      }, 900);
      return;
    }
    setToast(`Purchased ${item.name}!`);
    setTimeout(() => setToast(null), 1600);
  };

  return (
    <div className="relative flex-1 flex flex-col bg-[#060204] overflow-hidden">
      {/* Header: < Store Settings */}
      <header className="px-4 pt-3 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="w-8 h-8 flex items-center justify-center text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-display font-bold text-white">Store</h1>
        <button
          type="button"
          onClick={() => onNavigate('wallet')}
          className="px-2.5 py-1 rounded-full vm-gloss-dark-btn text-[10px] font-bold text-[#F5B82E] flex items-center gap-1 font-mono-num"
        >
          <CoinIcon className="w-3.5 h-3.5" />
          <span>{coins.toLocaleString()}</span>
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-3.5 pb-4 space-y-3.5 no-scrollbar">
        {/* Hero VIP Membership Banner */}
        <div className="vm-card-gold rounded-2xl p-3.5 flex items-center gap-3 relative overflow-hidden">
          <div className="w-16 h-14 flex items-center justify-center shrink-0">
            <CrownIcon className="w-14 h-10" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-display font-extrabold text-[#FFE07D]">
              VIP Membership
            </h2>
            <p className="text-[11px] text-zinc-200 mt-0.5">
              Get Exclusive Privileges
            </p>
            <button
              type="button"
              onClick={() => onNavigate('vip')}
              className="mt-2 px-4 py-1 rounded-full vm-gloss-gold text-[11px] font-extrabold"
            >
              Upgrade Now
            </button>
          </div>
        </div>

        {/* 4 Category Tiles: Gifts | Frames | Entry | VIP */}
        <div className="grid grid-cols-4 gap-2">
          {[
            { label: 'Gifts' as const, icon: Gift, color: 'text-[#FF3847]' },
            { label: 'Frames' as const, icon: Frame, color: 'text-purple-400' },
            { label: 'Entry' as const, icon: Sparkles, color: 'text-[#F5B82E]' },
            { label: 'VIP' as const, icon: Crown, color: 'text-[#FFE07D]' },
          ].map((tile) => {
            const Icon = tile.icon;
            const active = category === tile.label;
            return (
              <button
                key={tile.label}
                type="button"
                onClick={() => setCategory(active ? 'All' : tile.label)}
                className={`rounded-2xl py-2.5 flex flex-col items-center gap-1 transition-all ${
                  active ? 'vm-card-gold' : 'vm-card hover:brightness-110'
                }`}
              >
                <div className="w-9 h-9 rounded-xl bg-black/50 border border-white/15 flex items-center justify-center">
                  <Icon className={`w-5 h-5 ${tile.color}`} />
                </div>
                <span className="text-[11px] font-semibold text-white">{tile.label}</span>
              </button>
            );
          })}
        </div>

        {/* Section Header */}
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-display font-bold text-white">Hot Gifts</h3>
          <button
            type="button"
            onClick={() => onNavigate('gifts')}
            className="text-xs text-zinc-300 hover:text-white inline-flex items-center gap-0.5"
          >
            <span>View All</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Gift & Product Cards Grid */}
        <div className="grid grid-cols-3 gap-2.5">
          {visibleItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handlePurchase(item)}
              className="vm-card rounded-2xl p-2.5 flex flex-col items-center text-center hover:brightness-115 active:scale-95 transition-all"
            >
              <div className="w-12 h-12 flex items-center justify-center">
                <GiftArtwork id={item.art} className="w-11 h-11" />
              </div>
              <span className="mt-1.5 text-[11px] font-semibold text-white truncate w-full">
                {item.name}
              </span>
              <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#F5B82E] font-mono-num">
                <CoinIcon className="w-3.5 h-3.5" />
                {item.price}
              </span>
            </button>
          ))}
        </div>
      </div>

      {toast && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full vm-gloss-gold text-xs font-extrabold shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
};

export const GiftsScreen: React.FC<{
  coins: number;
  onSendGift: (gift: GiftItem, count?: number) => boolean;
  onNavigate: (screen: ScreenId) => void;
}> = ({ coins, onSendGift, onNavigate }) => {
  const [selected, setSelected] = useState<GiftItem>(STORE_GIFTS[0]);
  const [combo, setCombo] = useState<1 | 10 | 99>(1);
  const [playBurstKey, setPlayBurstKey] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleSend = () => {
    const ok = onSendGift(selected, combo);
    if (!ok) {
      setStatusMsg('Insufficient coins! Redirecting to Wallet...');
      setTimeout(() => onNavigate('wallet'), 900);
      return;
    }
    setPlayBurstKey((k) => k + 1);
    setStatusMsg(`${selected.effectLabel} x${combo}!`);
    setTimeout(() => setStatusMsg(null), 2000);
  };

  return (
    <div className="relative flex-1 flex flex-col bg-[#060204] overflow-hidden">
      <header className="px-4 pt-3 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('store')}
          className="w-8 h-8 flex items-center justify-center text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-display font-bold text-white">Gifts & Effects</h1>
        <button
          type="button"
          onClick={() => onNavigate('wallet')}
          className="px-2.5 py-1 rounded-full vm-gloss-dark-btn text-[10px] font-bold text-[#F5B82E] flex items-center gap-1 font-mono-num"
        >
          <CoinIcon className="w-3.5 h-3.5" />
          <span>{coins.toLocaleString()}</span>
        </button>
      </header>

      {/* Interactive Gift Animation Preview Stage */}
      <div className="mx-4 mt-1 h-48 rounded-3xl vm-card-gold relative overflow-hidden flex flex-col items-center justify-center p-4">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(229,9,20,0.38),transparent_70%)] pointer-events-none" />

        <div
          key={playBurstKey}
          className="relative z-10 flex flex-col items-center animate-vm-glow"
        >
          <GiftArtwork id={selected.art} className="w-24 h-24 drop-shadow-[0_0_24px_rgba(245,184,46,0.65)]" />
          <div className="mt-1.5 text-sm font-display font-extrabold text-white">
            {selected.name}
          </div>
          <p className="text-[11px] text-zinc-300 text-center max-w-[230px]">
            {selected.description}
          </p>
        </div>

        {statusMsg && (
          <div className="absolute top-3 px-3 py-1 rounded-full vm-gloss-red text-[11px] font-bold text-white shadow-lg">
            {statusMsg}
          </div>
        )}
      </div>

      {/* Gift Grid */}
      <div className="flex-1 overflow-y-auto px-4 py-3 grid grid-cols-3 gap-2.5 no-scrollbar">
        {STORE_GIFTS.map((gift) => {
          const isSel = selected.id === gift.id;
          return (
            <button
              key={gift.id}
              type="button"
              onClick={() => {
                setSelected(gift);
                setPlayBurstKey((k) => k + 1);
              }}
              className={`rounded-2xl p-2.5 flex flex-col items-center transition-all ${
                isSel ? 'vm-card-gold scale-[1.02]' : 'vm-card hover:brightness-110'
              }`}
            >
              <GiftArtwork id={gift.art} className="w-11 h-11" />
              <span className="mt-1 text-[11px] font-semibold text-white truncate w-full text-center">
                {gift.name}
              </span>
              <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-[#F5B82E] font-mono-num">
                <CoinIcon className="w-3 h-3" />
                {gift.price}
              </span>
            </button>
          );
        })}
      </div>

      {/* Combo & Send Bar */}
      <div className="p-3.5 border-t border-white/10 flex items-center gap-2">
        <div className="flex items-center gap-1 p-1 rounded-full vm-gloss-dark-btn">
          {([1, 10, 99] as const).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setCombo(n)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold font-mono-num ${
                combo === n ? 'vm-gloss-gold' : 'text-zinc-300'
              }`}
            >
              x{n}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleSend}
          className="flex-1 h-10 rounded-full vm-gloss-red font-bold text-xs text-white"
        >
          Send ({(selected.price * combo).toLocaleString()} Coins)
        </button>
      </div>
    </div>
  );
};

interface WalletProps {
  coins: number;
  transactions: WalletTransaction[];
  onBuyCoins: (pkg: CoinPackage) => void;
  onEarnDaily: () => void;
  onNavigate: (screen: ScreenId) => void;
}

export const WalletScreen: React.FC<WalletProps> = ({
  coins,
  transactions,
  onBuyCoins,
  onEarnDaily,
  onNavigate,
}) => {
  const [subPanel, setSubPanel] = useState<'packages' | 'history'>('packages');
  const [toast, setToast] = useState<string | null>(null);

  const handleTopUp = (pkg: CoinPackage) => {
    onBuyCoins(pkg);
    setToast(`+${pkg.coins.toLocaleString()} Coins added!`);
    setTimeout(() => setToast(null), 1800);
  };

  return (
    <div className="relative flex-1 flex flex-col bg-[#060204] overflow-hidden">
      {/* Header matching reference: < Wallet Icon */}
      <header className="px-4 pt-3 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="w-8 h-8 flex items-center justify-center text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-display font-bold text-white">Wallet</h1>
        <button
          type="button"
          onClick={() => setSubPanel(subPanel === 'packages' ? 'history' : 'packages')}
          aria-label="History"
          className="w-8 h-8 flex items-center justify-center text-zinc-200 hover:text-white"
        >
          <History className="w-4 h-4" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-3.5 pb-4 space-y-3.5 no-scrollbar">
        {/* My Coins Balance Hero Card */}
        <div className="vm-card-gold rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-zinc-300">My Coins</div>
              <div className="mt-1 flex items-center gap-2">
                <CoinIcon className="w-7 h-7" />
                <span className="text-[28px] font-display font-black text-white leading-none font-mono-num">
                  {coins.toLocaleString()}
                </span>
              </div>
            </div>
            <CoinStackIcon className="w-16 h-14 shrink-0" />
          </div>

          <button
            type="button"
            onClick={() => handleTopUp(COIN_PACKAGES[2])}
            className="w-full h-10 rounded-full vm-gloss-red font-bold text-sm text-white tracking-wide"
          >
            Top Up
          </button>
        </div>

        {/* 4 Quick Action Buttons */}
        <div className="grid grid-cols-4 gap-2 text-center">
          {[
            {
              label: 'Transaction',
              icon: Receipt,
              onClick: () => setSubPanel('history'),
            },
            {
              label: 'Earn Coins',
              icon: Coins,
              onClick: () => {
                onEarnDaily();
                setToast('+250 Daily Bonus Coins!');
                setTimeout(() => setToast(null), 1600);
              },
            },
            {
              label: 'Withdraw',
              icon: ArrowUpRight,
              onClick: () => {
                setToast('Creator payout ready (Min 5,000)');
                setTimeout(() => setToast(null), 1800);
              },
            },
            {
              label: 'History',
              icon: History,
              onClick: () => setSubPanel(subPanel === 'history' ? 'packages' : 'history'),
            },
          ].map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.label}
                type="button"
                onClick={act.onClick}
                className="flex flex-col items-center gap-1.5 group"
              >
                <div className="w-11 h-11 rounded-full vm-gloss-dark-btn flex items-center justify-center text-[#FFE07D] group-hover:brightness-125">
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-medium text-zinc-300 whitespace-nowrap">
                  {act.label}
                </span>
              </button>
            );
          })}
        </div>

        {subPanel === 'packages' ? (
          <>
            <div className="flex items-center justify-between pt-1">
              <h2 className="text-sm font-display font-bold text-white">Coin Packages</h2>
              <button
                type="button"
                onClick={() => setSubPanel('history')}
                className="text-xs text-zinc-300 hover:text-white inline-flex items-center gap-0.5"
              >
                <span>All</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {COIN_PACKAGES.map((pkg) => (
                <div
                  key={pkg.id}
                  className="vm-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <CoinIcon className="w-6 h-6" />
                    <div>
                      <div className="text-xs font-bold text-white font-mono-num">
                        {pkg.label}
                      </div>
                      {pkg.bonus && (
                        <div className="text-[10px] text-[#F5B82E]">{pkg.bonus}</div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTopUp(pkg)}
                    className="px-4 py-1.5 rounded-full vm-gloss-red text-xs font-bold text-white font-mono-num"
                  >
                    {pkg.price}
                  </button>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between pt-1">
              <h2 className="text-sm font-display font-bold text-white">Recent Transactions</h2>
              <button
                type="button"
                onClick={() => setSubPanel('packages')}
                className="text-xs text-[#F5B82E]"
              >
                Packages
              </button>
            </div>
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="vm-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-semibold text-white">{tx.title}</div>
                  <div className="text-[10px] text-zinc-400">{tx.time}</div>
                </div>
                <span
                  className={`text-xs font-bold font-mono-num ${
                    tx.amount >= 0 ? 'text-emerald-400' : 'text-[#FF4657]'
                  }`}
                >
                  {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {toast && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full vm-gloss-gold text-xs font-extrabold shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
};

export const VipScreen: React.FC<{
  vipLevel: number;
  coins: number;
  onUpgradeVip: (level: number, cost: number) => boolean;
  onNavigate: (screen: ScreenId) => void;
}> = ({ vipLevel, coins, onUpgradeVip, onNavigate }) => {
  const [selectedTier, setSelectedTier] = useState(Math.min(5, vipLevel + 1));
  const [msg, setMsg] = useState<string | null>(null);

  const tiers = [
    {
      level: 1,
      title: 'VIP 1 · Baron',
      cost: 1500,
      perks: ['Crimson Name Glow', '10% Gift Bonus', 'VIP Chat Badge'],
    },
    {
      level: 2,
      title: 'VIP 2 · Viscount',
      cost: 3500,
      perks: ['Gold Profile Frame', 'Priority Room Entry', 'Custom Bio Emblem'],
    },
    {
      level: 3,
      title: 'VIP 3 · Crimson Phoenix',
      cost: 7500,
      perks: ['Phoenix Wings Cover', 'Royal Crown Badge', 'Room Entry Spotlight +5%'],
    },
    {
      level: 4,
      title: 'VIP 4 · Royal Duke',
      cost: 15000,
      perks: ['Supercar Live Entrance', '20% Store Discount', 'Invisible Room Visit'],
    },
    {
      level: 5,
      title: 'VIP 5 · Emperor',
      cost: 30000,
      perks: ['Angel Wings Aura', 'Dedicated VIP Concierge', 'Global Live Announcement'],
    },
  ];

  const activeTier = tiers.find((t) => t.level === selectedTier) || tiers[2];

  const handleUpgrade = () => {
    const ok = onUpgradeVip(activeTier.level, activeTier.cost);
    if (!ok) {
      setMsg('Insufficient coins — opening Wallet');
      setTimeout(() => onNavigate('wallet'), 900);
      return;
    }
    setMsg(`Upgraded to ${activeTier.title}!`);
    setTimeout(() => setMsg(null), 1800);
  };

  return (
    <div className="relative flex-1 flex flex-col bg-[#060204] overflow-hidden">
      <header className="px-4 pt-3 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="w-8 h-8 flex items-center justify-center text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-display font-bold text-white">VIP & Levels</h1>
        <span className="px-2.5 py-0.5 rounded-full vm-gloss-gold text-[10px] font-black">
          VIP {vipLevel}
        </span>
      </header>

      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-4 no-scrollbar">
        {/* Royal Crown Hero */}
        <div className="vm-card-gold rounded-3xl p-5 flex flex-col items-center text-center relative overflow-hidden">
          <CrownIcon className="w-16 h-11" />
          <h2 className="mt-2 text-lg font-display font-extrabold text-[#FFE07D]">
            {activeTier.title}
          </h2>
          <p className="text-[11px] text-zinc-300 mt-0.5">
            Current Balance: <span className="text-[#F5B82E] font-bold font-mono-num">{coins.toLocaleString()} Coins</span>
          </p>

          {/* Level Progress Bar */}
          <div className="w-full mt-3.5">
            <div className="flex justify-between text-[10px] text-zinc-300 mb-1">
              <span>Current: VIP {vipLevel}</span>
              <span>Target: VIP {activeTier.level}</span>
            </div>
            <div className="h-2 rounded-full bg-black/70 border border-white/20 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#E50914] to-[#FFD166]"
                style={{ width: `${Math.min(100, (vipLevel / 5) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Tier Selector Pills */}
        <div className="grid grid-cols-5 gap-1.5">
          {tiers.map((t) => (
            <button
              key={t.level}
              type="button"
              onClick={() => setSelectedTier(t.level)}
              className={`py-2 rounded-xl text-[11px] font-bold transition-all ${
                selectedTier === t.level
                  ? 'vm-gloss-gold'
                  : 'vm-gloss-dark-btn text-zinc-300'
              }`}
            >
              VIP {t.level}
            </button>
          ))}
        </div>

        {/* Privileges List */}
        <div className="vm-card rounded-2xl p-4 space-y-2.5">
          <div className="text-xs font-bold text-white">Exclusive Privileges</div>
          {activeTier.perks.map((perk) => (
            <div key={perk} className="flex items-center gap-2.5 text-xs text-zinc-200">
              <div className="w-5 h-5 rounded-full vm-gloss-red flex items-center justify-center shrink-0">
                <Check className="w-3 h-3 text-white" />
              </div>
              <span>{perk}</span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={handleUpgrade}
          disabled={vipLevel >= activeTier.level}
          className={`w-full h-11 rounded-full font-extrabold text-xs tracking-wide ${
            vipLevel >= activeTier.level
              ? 'vm-gloss-dark-btn text-zinc-400 cursor-default'
              : 'vm-gloss-gold'
          }`}
        >
          {vipLevel >= activeTier.level
            ? `VIP ${activeTier.level} Unlocked`
            : `Activate ${activeTier.title} · ${activeTier.cost.toLocaleString()} Coins`}
        </button>
      </div>

      {msg && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full vm-gloss-gold text-xs font-extrabold shadow-lg whitespace-nowrap">
          {msg}
        </div>
      )}
    </div>
  );
};

export const SettingsScreen: React.FC<{
  onNavigate: (screen: ScreenId) => void;
  onLogout: () => void;
}> = ({ onNavigate, onLogout }) => {
  const [activeItem, setActiveItem] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [toggles, setToggles] = useState<Record<string, boolean>>({
    twoFactor: true,
    privateAccount: false,
    pushAlerts: true,
    hdStream: true,
    beautyFilter: true,
    readReceipts: true,
    autoPlay: true,
    allowMessages: true,
    showOnline: true,
  });

  const menuItems = [
    { id: 'account', label: 'Account & Security', icon: Shield },
    { id: 'privacy', label: 'Privacy', icon: Lock },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'live', label: 'Live Settings', icon: Radio },
    { id: 'chat', label: 'Chat Settings', icon: MessageSquare },
    { id: 'general', label: 'General', icon: Sliders },
    { id: 'help', label: 'Help & Support', icon: HelpCircle },
    { id: 'about', label: 'About VidMate', icon: Info },
  ];

  const notify = (msg: string) => {
    setStatusToast(msg);
    setTimeout(() => setStatusToast(null), 2000);
  };

  const toggleKey = (key: string) => {
    setToggles((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (key === 'privateAccount' || key === 'allowMessages' || key === 'showOnline') {
        void updatePrivacySettingsInFirestore({
          privacyPrivateAccount: next.privateAccount,
          privacyAllowMessages: next.allowMessages,
          privacyShowOnline: next.showOnline,
        }).catch(() => {});
      }
      return next;
    });
  };

  const handleSignOut = async () => {
    try {
      await logoutFirebase();
    } catch {
      // ignore if preview local session
    }
    onLogout();
  };

  const handleResendVerification = async () => {
    try {
      const sent = await sendVerificationEmailFirebase();
      notify(sent ? 'Verification email sent!' : 'Sign in with email first to verify');
    } catch {
      notify('Unable to send verification email right now');
    }
  };

  return (
    <div className="relative flex-1 flex flex-col bg-[#060204] overflow-hidden">
      {/* Header matching reference: < Settings Search */}
      <header className="px-4 pt-3 pb-2.5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="w-8 h-8 flex items-center justify-center text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-display font-bold text-white">Settings</h1>
        <button
          type="button"
          onClick={() => onNavigate('discover')}
          aria-label="Search settings"
          className="w-8 h-8 flex items-center justify-center text-zinc-200 hover:text-white"
        >
          <Search className="w-4 h-4" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2.5 no-scrollbar">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveItem(item.label)}
              className="w-full vm-card rounded-2xl px-4 py-3 flex items-center justify-between hover:brightness-115 transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full vm-gloss-red flex items-center justify-center text-white shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-[13px] font-semibold text-white">{item.label}</span>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="w-full mt-2 h-11 rounded-2xl vm-gloss-dark-btn border-[#ff3a4a]/60 text-xs font-bold text-[#FF4657] flex items-center justify-center gap-2 hover:brightness-115"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Interactive Settings Detail Modal */}
      {activeItem && (
        <div className="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110408] border-t border-[#ff3a4a]/60 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-white">{activeItem}</h2>
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeItem === 'Account & Security' && (
              <div className="vm-card rounded-2xl p-3 space-y-2">
                <div className="text-xs text-zinc-300">
                  Signed in as:{' '}
                  <span className="font-bold text-white">
                    {auth.currentUser?.email || auth.currentUser?.phoneNumber || 'Guest Session'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-zinc-400">
                    Email Verified:{' '}
                    <strong className={auth.currentUser?.emailVerified ? 'text-emerald-400' : 'text-amber-300'}>
                      {auth.currentUser?.emailVerified ? 'Verified' : 'Pending / N/A'}
                    </strong>
                  </span>
                  {auth.currentUser && !auth.currentUser.emailVerified && (
                    <button
                      type="button"
                      onClick={() => void handleResendVerification()}
                      className="px-2.5 py-1 rounded-full vm-gloss-gold text-[10px] font-bold"
                    >
                      Verify Email
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-3">
              {[
                { key: 'twoFactor', label: 'Two-Factor Verification' },
                { key: 'hdStream', label: '1080p HD Live Streaming' },
                { key: 'beautyFilter', label: 'Studio Beauty Enhancement' },
                { key: 'pushAlerts', label: 'Gift & Room Live Alerts' },
                { key: 'privateAccount', label: 'Private Profile Mode' },
                { key: 'allowMessages', label: 'Allow Direct Messages' },
                { key: 'showOnline', label: 'Show Online Presence' },
              ].map((opt) => (
                <div
                  key={opt.key}
                  className="flex items-center justify-between py-1.5 border-b border-white/10"
                >
                  <span className="text-xs text-zinc-200">{opt.label}</span>
                  <button
                    type="button"
                    onClick={() => toggleKey(opt.key)}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                      toggles[opt.key] ? 'bg-[#E50914]' : 'bg-zinc-700'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        toggles[opt.key] ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setActiveItem(null)}
              className="w-full h-10 rounded-full vm-gloss-red font-bold text-xs text-white"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {statusToast && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full vm-gloss-gold text-xs font-extrabold shadow-lg whitespace-nowrap">
          {statusToast}
        </div>
      )}
    </div>
  );
};
