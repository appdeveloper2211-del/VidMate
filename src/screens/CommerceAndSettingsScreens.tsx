import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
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
  Palette,
  Briefcase,
  Building2,
} from 'lucide-react';
import {
  COIN_PACKAGES,
  STORE_GIFTS,
} from '../data/mockData';
import {
  CoinPackage,
  GiftArtId,
  GiftItem,
  ScreenId,
  StoreCatalogItem,
  WalletTransaction,
} from '../types';
import {
  ALPHA_PARTY_LOGO_SMALL_URL,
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
import { useTheme } from '../theme/ThemeContext';
import { getThemeDefinition, VIDMATE_THEMES } from '../theme/themes';

const VALID_ARTS = new Set<GiftArtId>(['rose', 'car', 'castle', 'wings', 'lion', 'heart', 'box']);

function toGiftArt(val?: string): GiftArtId {
  return val && VALID_ARTS.has(val as GiftArtId) ? (val as GiftArtId) : 'box';
}

interface StoreProps {
  coins: number;
  storeCatalog?: StoreCatalogItem[];
  giftsCatalog?: GiftItem[];
  onBuyGift: (gift: GiftItem) => boolean;
  onNavigate: (screen: ScreenId) => void;
}

export const StoreScreen: React.FC<StoreProps> = ({
  coins,
  storeCatalog,
  giftsCatalog,
  onBuyGift,
  onNavigate,
}) => {
  const [category, setCategory] = useState<'All' | 'Gifts' | 'Frames' | 'Entry' | 'VIP'>('All');
  const [toast, setToast] = useState<string | null>(null);

  const combinedItems = useMemo<GiftItem[]>(() => {
    const baseGifts = giftsCatalog && giftsCatalog.length > 0 ? giftsCatalog : STORE_GIFTS;
    const extraStoreItems: GiftItem[] = (storeCatalog || [])
      .filter((s) => s.enabled !== false && s.type !== 'coin_package')
      .map((s) => ({
        id: s.id,
        name: s.name,
        price: Number(s.coinPrice || 500),
        art: toGiftArt(s.art),
        category:
          s.type === 'vip_package'
            ? 'VIP'
            : s.type === 'frame'
            ? 'Frames'
            : 'Entry',
        description: s.description || 'Store catalog item',
        effectLabel: s.effectLabel || s.name,
      }));
    const existingIds = new Set(baseGifts.map((g) => g.id));
    return [...baseGifts, ...extraStoreItems.filter((item) => !existingIds.has(item.id))];
  }, [giftsCatalog, storeCatalog]);

  const visibleItems =
    category === 'All'
      ? combinedItems
      : combinedItems.filter((g) => g.category === category);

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
    <div className="relative flex-1 flex flex-col vm-bg-app overflow-hidden">
      <header className="px-4 pt-3 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="w-8 h-8 flex items-center justify-center text-slate-900 dark:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-display font-bold text-slate-900 dark:text-white">Store</h1>
        <button
          type="button"
          onClick={() => onNavigate('wallet')}
          className="px-2.5 py-1 rounded-full vm-gloss-dark-btn text-[10px] font-bold text-amber-600 dark:text-[#F5B82E] flex items-center gap-1 font-mono-num"
        >
          <CoinIcon className="w-3.5 h-3.5" />
          <span>{coins.toLocaleString()}</span>
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-3.5 pb-4 space-y-3.5 no-scrollbar">
        <div className="vm-card-gold rounded-2xl p-3.5 flex items-center gap-3 relative overflow-hidden">
          <div className="w-16 h-14 flex items-center justify-center shrink-0">
            <CrownIcon className="w-14 h-10" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-display font-extrabold text-amber-700 dark:text-[#FFE07D]">
              VIP Membership
            </h2>
            <p className="text-[11px] text-slate-600 dark:text-zinc-200 mt-0.5">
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

        <div className="grid grid-cols-4 gap-2">
          {[
            { label: 'Gifts' as const, icon: Gift, color: 'text-[#FF3847]' },
            { label: 'Frames' as const, icon: Frame, color: 'text-purple-500 dark:text-purple-400' },
            { label: 'Entry' as const, icon: Sparkles, color: 'text-amber-500 dark:text-[#F5B82E]' },
            { label: 'VIP' as const, icon: Crown, color: 'text-amber-600 dark:text-[#FFE07D]' },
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
                <div className="w-9 h-9 rounded-xl bg-slate-200/70 dark:bg-black/50 border border-slate-300 dark:border-white/15 flex items-center justify-center">
                  <Icon className={`w-5 h-5 ${tile.color}`} />
                </div>
                <span className="text-[11px] font-semibold text-slate-900 dark:text-white">{tile.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between">
          <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white">Hot Gifts</h3>
          <button
            type="button"
            onClick={() => onNavigate('gifts')}
            className="text-xs text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-0.5"
          >
            <span>View All</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {visibleItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handlePurchase(item)}
              className="vm-card rounded-2xl p-2.5 flex flex-col items-center text-center hover:brightness-110 active:scale-95 transition-all"
            >
              <div className="w-12 h-12 flex items-center justify-center">
                <GiftArtwork id={item.art} className="w-11 h-11" />
              </div>
              <span className="mt-1.5 text-[11px] font-semibold text-slate-900 dark:text-white truncate w-full">
                {item.name}
              </span>
              <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-[#F5B82E] font-mono-num">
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
  giftsCatalog?: GiftItem[];
  onSendGift: (gift: GiftItem, count?: number) => boolean;
  onNavigate: (screen: ScreenId) => void;
}> = ({ coins, giftsCatalog, onSendGift, onNavigate }) => {
  const catalog = useMemo(
    () => (giftsCatalog && giftsCatalog.length > 0 ? giftsCatalog : STORE_GIFTS),
    [giftsCatalog]
  );
  const [selected, setSelected] = useState<GiftItem>(catalog[0]);
  const [combo, setCombo] = useState<1 | 10 | 99>(1);
  const [playBurstKey, setPlayBurstKey] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!catalog.some((g) => g.id === selected.id) && catalog.length > 0) {
      setSelected(catalog[0]);
    }
  }, [catalog, selected.id]);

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
    <div className="relative flex-1 flex flex-col vm-bg-app overflow-hidden">
      <header className="px-4 pt-3 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('store')}
          className="w-8 h-8 flex items-center justify-center text-slate-900 dark:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-display font-bold text-slate-900 dark:text-white">Gifts & Effects</h1>
        <button
          type="button"
          onClick={() => onNavigate('wallet')}
          className="px-2.5 py-1 rounded-full vm-gloss-dark-btn text-[10px] font-bold text-amber-600 dark:text-[#F5B82E] flex items-center gap-1 font-mono-num"
        >
          <CoinIcon className="w-3.5 h-3.5" />
          <span>{coins.toLocaleString()}</span>
        </button>
      </header>

      <div className="mx-4 mt-1 h-48 rounded-3xl vm-card-gold relative overflow-hidden flex flex-col items-center justify-center p-4">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(229,9,20,0.28),transparent_70%)] pointer-events-none" />

        <div
          key={playBurstKey}
          className="relative z-10 flex flex-col items-center animate-vm-glow"
        >
          <GiftArtwork id={selected.art} className="w-24 h-24 drop-shadow-[0_0_24px_rgba(245,184,46,0.65)]" />
          <div className="mt-1.5 text-sm font-display font-extrabold text-slate-900 dark:text-white">
            {selected.name}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-zinc-300 text-center max-w-[230px]">
            {selected.description}
          </p>
        </div>

        {statusMsg && (
          <div className="absolute top-3 px-3 py-1 rounded-full vm-gloss-red text-[11px] font-bold text-white shadow-lg">
            {statusMsg}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 grid grid-cols-3 gap-2.5 no-scrollbar">
        {catalog.map((gift) => {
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
              <span className="mt-1 text-[11px] font-semibold text-slate-900 dark:text-white truncate w-full text-center">
                {gift.name}
              </span>
              <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-[#F5B82E] font-mono-num">
                <CoinIcon className="w-3 h-3" />
                {gift.price}
              </span>
            </button>
          );
        })}
      </div>

      <div className="p-3.5 border-t vm-divider flex items-center gap-2">
        <div className="flex items-center gap-1 p-1 rounded-full vm-gloss-dark-btn">
          {([1, 10, 99] as const).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setCombo(n)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold font-mono-num ${
                combo === n ? 'vm-gloss-gold' : 'text-slate-600 dark:text-zinc-300'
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
  storeCatalog?: StoreCatalogItem[];
  onBuyCoins: (pkg: CoinPackage) => void;
  onEarnDaily: () => void;
  onNavigate: (screen: ScreenId) => void;
}

export const WalletScreen: React.FC<WalletProps> = ({
  coins,
  transactions,
  storeCatalog,
  onBuyCoins,
  onEarnDaily,
  onNavigate,
}) => {
  const [subPanel, setSubPanel] = useState<'packages' | 'history'>('packages');
  const [toast, setToast] = useState<string | null>(null);

  const coinPackages = useMemo<CoinPackage[]>(() => {
    const dynamic = (storeCatalog || [])
      .filter((item) => item.enabled !== false && item.type === 'coin_package' && Number(item.coins || 0) > 0)
      .map((item) => ({
        id: item.id,
        coins: Number(item.coins || 0),
        label: item.label || `${Number(item.coins || 0).toLocaleString()} Coins`,
        price: item.priceLabel || '$4.99',
        bonus: item.bonus,
      }));
    return dynamic.length > 0 ? dynamic : COIN_PACKAGES;
  }, [storeCatalog]);

  const handleTopUp = (pkg: CoinPackage) => {
    onBuyCoins(pkg);
    setToast(`+${pkg.coins.toLocaleString()} Coins added!`);
    setTimeout(() => setToast(null), 1800);
  };

  return (
    <div className="relative flex-1 flex flex-col vm-bg-app overflow-hidden">
      <header className="px-4 pt-3 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="w-8 h-8 flex items-center justify-center text-slate-900 dark:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-display font-bold text-slate-900 dark:text-white">Wallet</h1>
        <button
          type="button"
          onClick={() => setSubPanel(subPanel === 'packages' ? 'history' : 'packages')}
          aria-label="History"
          className="w-8 h-8 flex items-center justify-center text-slate-600 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white"
        >
          <History className="w-4 h-4" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-3.5 pb-4 space-y-3.5 no-scrollbar">
        <div className="vm-card-gold rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-600 dark:text-zinc-300">My Coins</div>
              <div className="mt-1 flex items-center gap-2">
                <CoinIcon className="w-7 h-7" />
                <span className="text-[28px] font-display font-black text-slate-900 dark:text-white leading-none font-mono-num">
                  {coins.toLocaleString()}
                </span>
              </div>
            </div>
            <CoinStackIcon className="w-16 h-14 shrink-0" />
          </div>

          <button
            type="button"
            onClick={() => handleTopUp(coinPackages[2] || coinPackages[0])}
            className="w-full h-10 rounded-full vm-gloss-red font-bold text-sm text-white tracking-wide"
          >
            Top Up
          </button>
        </div>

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
                <div className="w-11 h-11 rounded-full vm-gloss-dark-btn flex items-center justify-center text-amber-600 dark:text-[#FFE07D] group-hover:brightness-110">
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-medium text-slate-600 dark:text-zinc-300 whitespace-nowrap">
                  {act.label}
                </span>
              </button>
            );
          })}
        </div>

        {subPanel === 'packages' ? (
          <>
            <div className="flex items-center justify-between pt-1">
              <h2 className="text-sm font-display font-bold text-slate-900 dark:text-white">Coin Packages</h2>
              <button
                type="button"
                onClick={() => setSubPanel('history')}
                className="text-xs text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-0.5"
              >
                <span>All</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {coinPackages.map((pkg) => (
                <div
                  key={pkg.id}
                  className="vm-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <CoinIcon className="w-6 h-6" />
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white font-mono-num">
                        {pkg.label}
                      </div>
                      {pkg.bonus && (
                        <div className="text-[10px] text-amber-600 dark:text-[#F5B82E]">{pkg.bonus}</div>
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
              <h2 className="text-sm font-display font-bold text-slate-900 dark:text-white">Recent Transactions</h2>
              <button
                type="button"
                onClick={() => setSubPanel('packages')}
                className="text-xs text-amber-600 dark:text-[#F5B82E]"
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
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">{tx.title}</div>
                  <div className="text-[10px] text-slate-500 dark:text-zinc-400">{tx.time}</div>
                </div>
                <span
                  className={`text-xs font-bold font-mono-num ${
                    tx.amount >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#FF4657]'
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
    <div className="relative flex-1 flex flex-col vm-bg-app overflow-hidden">
      <header className="px-4 pt-3 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="w-8 h-8 flex items-center justify-center text-slate-900 dark:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-display font-bold text-slate-900 dark:text-white">VIP & Levels</h1>
        <span className="px-2.5 py-0.5 rounded-full vm-gloss-gold text-[10px] font-black">
          VIP {vipLevel}
        </span>
      </header>

      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-4 no-scrollbar">
        <div className="vm-card-gold rounded-3xl p-5 flex flex-col items-center text-center relative overflow-hidden">
          <CrownIcon className="w-16 h-11" />
          <h2 className="mt-2 text-lg font-display font-extrabold text-amber-700 dark:text-[#FFE07D]">
            {activeTier.title}
          </h2>
          <p className="text-[11px] text-slate-600 dark:text-zinc-300 mt-0.5">
            Current Balance: <span className="text-amber-600 dark:text-[#F5B82E] font-bold font-mono-num">{coins.toLocaleString()} Coins</span>
          </p>

          <div className="w-full mt-3.5">
            <div className="flex justify-between text-[10px] text-slate-600 dark:text-zinc-300 mb-1">
              <span>Current: VIP {vipLevel}</span>
              <span>Target: VIP {activeTier.level}</span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-black/70 border border-slate-300 dark:border-white/20 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#E50914] to-[#FFD166]"
                style={{ width: `${Math.min(100, (vipLevel / 5) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {tiers.map((t) => (
            <button
              key={t.level}
              type="button"
              onClick={() => setSelectedTier(t.level)}
              className={`py-2 rounded-xl text-[11px] font-bold transition-all ${
                selectedTier === t.level
                  ? 'vm-gloss-gold'
                  : 'vm-gloss-dark-btn text-slate-700 dark:text-zinc-300'
              }`}
            >
              VIP {t.level}
            </button>
          ))}
        </div>

        <div className="vm-card rounded-2xl p-4 space-y-2.5">
          <div className="text-xs font-bold text-slate-900 dark:text-white">Exclusive Privileges</div>
          {activeTier.perks.map((perk) => (
            <div key={perk} className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-zinc-200">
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
              ? 'vm-gloss-dark-btn text-slate-400 dark:text-zinc-400 cursor-default'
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
  const { effectiveTheme, globalTheme, allowPersonalThemes, setPersonalTheme } = useTheme();
  const [activeItem, setActiveItem] = useState<string | null>(null);
  const [showThemePicker, setShowThemePicker] = useState(false);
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
    { id: 'about', label: 'About Alpha Party Live', icon: Info },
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

  const activeThemeDef = getThemeDefinition(effectiveTheme);

  return (
    <div className="relative flex-1 flex flex-col vm-bg-app overflow-hidden">
      <header className="px-4 pt-3 pb-2.5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="w-8 h-8 flex items-center justify-center text-slate-900 dark:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-display font-bold text-slate-900 dark:text-white">Settings</h1>
        <button
          type="button"
          onClick={() => onNavigate('discover')}
          aria-label="Search settings"
          className="w-8 h-8 flex items-center justify-center text-slate-600 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white"
        >
          <Search className="w-4 h-4" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2.5 no-scrollbar">

        {/* Separate CP Portal & GenC Agency Directory Entries */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onNavigate('cp')}
            className="vm-card rounded-2xl px-3 py-2.5 flex items-center gap-2 hover:brightness-110 transition-all text-left"
          >
            <div className="w-7 h-7 rounded-full bg-amber-500/20 border border-[#F5B82E]/50 flex items-center justify-center text-[#F5B82E] shrink-0">
              <Briefcase className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-[12px] font-bold text-slate-900 dark:text-white truncate">CP Portal</div>
              <div className="text-[9px] text-slate-500 dark:text-zinc-400 truncate">Separate Role</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('genc')}
            className="vm-card rounded-2xl px-3 py-2.5 flex items-center gap-2 hover:brightness-110 transition-all text-left"
          >
            <div className="w-7 h-7 rounded-full bg-red-500/20 border border-[#FF3847]/50 flex items-center justify-center text-[#FF3847] shrink-0">
              <Building2 className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-[12px] font-bold text-slate-900 dark:text-white truncate">GenC Agencies</div>
              <div className="text-[9px] text-slate-500 dark:text-zinc-400 truncate">Directory</div>
            </div>
          </button>
        </div>

        {/* App Theme (10 Themes) Picker */}
        <button
          type="button"
          onClick={() => setShowThemePicker(true)}
          className="w-full vm-card rounded-2xl px-4 py-3 flex items-center justify-between hover:brightness-110 transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full vm-gloss-red flex items-center justify-center text-white shrink-0">
              <Palette className="w-4 h-4" />
            </div>
            <div className="text-left">
              <div className="text-[13px] font-semibold text-slate-900 dark:text-white">App Theme</div>
              <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                {activeThemeDef.name} {!allowPersonalThemes ? '· Global Locked' : ''}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {activeThemeDef.swatches.map((hex, i) => (
              <span
                key={i}
                className="w-3 h-3 rounded-full border border-slate-400/50 dark:border-white/40"
                style={{ backgroundColor: hex }}
              />
            ))}
            <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-400" />
          </div>
        </button>

        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveItem(item.label)}
              className="w-full vm-card rounded-2xl px-4 py-3 flex items-center justify-between hover:brightness-110 transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full vm-gloss-red flex items-center justify-center text-white shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-[13px] font-semibold text-slate-900 dark:text-white">{item.label}</span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-400" />
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="w-full mt-2 h-11 rounded-2xl vm-gloss-dark-btn border-red-500/40 text-xs font-bold text-[#E50914] dark:text-[#FF4657] flex items-center justify-center gap-2 hover:brightness-110"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>

        <div className="pt-4 pb-2 flex flex-col items-center gap-1.5 opacity-90">
          <img
            src={ALPHA_PARTY_LOGO_SMALL_URL}
            alt="Alpha Party Live"
            className="w-10 h-10 object-contain drop-shadow-[0_0_10px_rgba(217,70,239,0.45)]"
          />
          <div className="text-[11px] font-display font-bold tracking-wide text-slate-700 dark:text-zinc-300">
            Alpha Party Live
          </div>
          <div className="text-[9px] font-semibold tracking-[0.22em] text-slate-500 dark:text-zinc-500">
            ALPHA
          </div>
        </div>
      </div>

      {/* 10-Theme Picker Modal */}
      {showThemePicker && (
        <div className="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="rounded-t-3xl vm-modal-sheet border-t p-5 space-y-3.5 max-h-[82%] flex flex-col">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-display font-bold text-slate-900 dark:text-white">
                  Choose App Theme (10 Themes)
                </h2>
                <p className="text-[10px] text-slate-500 dark:text-zinc-400">
                  Global Default: {getThemeDefinition(globalTheme).name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowThemePicker(false)}
                className="w-8 h-8 rounded-full vm-gloss-dark-btn flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!allowPersonalThemes && (
              <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-[11px] text-amber-800 dark:text-amber-200 flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>Personal theme selection is currently locked by the platform owner.</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 overflow-y-auto no-scrollbar pr-0.5">
              {VIDMATE_THEMES.map((theme) => {
                const selected = effectiveTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    disabled={!allowPersonalThemes}
                    onClick={async () => {
                      const res = await setPersonalTheme(theme.id);
                      if (!res.ok) {
                        notify(res.error || 'Theme locked by administrator');
                        return;
                      }
                      notify(`Theme switched to ${theme.name}`);
                    }}
                    className={`p-2.5 rounded-2xl border text-left transition-all ${
                      selected
                        ? 'border-[var(--vm-primary-bright)] bg-[var(--vm-primary)]/10'
                        : 'border-slate-200 dark:border-white/10'
                    } ${!allowPersonalThemes ? 'opacity-60 cursor-not-allowed' : 'hover:brightness-110'}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        {theme.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="w-3.5 h-3.5 rounded-full border border-slate-400/50 dark:border-white/40"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      {selected && <Check className="w-3.5 h-3.5 text-[var(--vm-primary-bright)]" />}
                    </div>
                    <div className="mt-1.5 text-xs font-bold text-slate-900 dark:text-white">
                      {theme.name}
                    </div>
                    <div className="text-[9px] text-slate-500 dark:text-zinc-400 truncate">
                      {theme.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowThemePicker(false)}
              className="w-full h-10 rounded-full vm-gloss-red font-bold text-xs text-white shrink-0"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Interactive Settings Detail Modal */}
      {activeItem && (
        <div className="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="rounded-t-3xl vm-modal-sheet border-t p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-slate-900 dark:text-white">{activeItem}</h2>
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                className="w-8 h-8 rounded-full vm-gloss-dark-btn flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeItem === 'Account & Security' && (
              <div className="vm-card rounded-2xl p-3 space-y-2">
                <div className="text-xs text-slate-600 dark:text-zinc-300">
                  Signed in as:{' '}
                  <span className="font-bold text-slate-900 dark:text-white">
                    {auth.currentUser?.email || auth.currentUser?.phoneNumber || 'Guest Session'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 dark:text-zinc-400">
                    Email Verified:{' '}
                    <strong className={auth.currentUser?.emailVerified ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-300'}>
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

            {activeItem === 'About Alpha Party Live' ? (
              <div className="vm-card rounded-2xl p-4 space-y-2 text-xs text-slate-600 dark:text-zinc-300">
                <div className="flex items-center gap-3">
                  <img
                    src={ALPHA_PARTY_LOGO_SMALL_URL}
                    alt="Alpha Party Live"
                    className="w-16 h-16 object-contain shrink-0 drop-shadow-[0_0_12px_rgba(217,70,239,0.5)]"
                  />
                  <div className="space-y-1">
                    <div className="text-sm font-display font-extrabold text-slate-900 dark:text-white">
                      Alpha Party Live
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      Short Video, Live Streaming, Audio &amp; Party Rooms, Luxury Gifts, Store, Wallet &amp; VIP.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t vm-divider text-[11px]">
                  <span className="text-slate-500 dark:text-zinc-400">Short Name</span>
                  <span className="font-bold text-slate-900 dark:text-white">ALPHA</span>
                </div>
              </div>
            ) : activeItem === 'Help & Support' ? (
              <div className="vm-card rounded-2xl p-4 space-y-2 text-xs text-slate-600 dark:text-zinc-300">
                <div className="flex items-center gap-3">
                  <img
                    src={ALPHA_PARTY_LOGO_SMALL_URL}
                    alt="Alpha Party Live"
                    className="w-16 h-16 object-contain shrink-0 drop-shadow-[0_0_12px_rgba(217,70,239,0.5)]"
                  />
                  <div className="space-y-1">
                    <div className="text-sm font-display font-bold text-slate-900 dark:text-white">
                      Alpha Party Live Support
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      For account, wallet, live room, agency, or safety assistance, use the in-app Report button or contact the Alpha Party Live support team.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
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
                  className="flex items-center justify-between py-1.5 border-b vm-divider"
                >
                  <span className="text-xs text-slate-700 dark:text-zinc-200">{opt.label}</span>
                  <button
                    type="button"
                    onClick={() => toggleKey(opt.key)}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                      toggles[opt.key] ? 'bg-[var(--vm-primary)]' : 'bg-slate-400 dark:bg-zinc-700'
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
            )}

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
