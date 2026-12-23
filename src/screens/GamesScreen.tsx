import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Crown,
  Dice5,
  Disc,
  Gift,
  History,
  Sparkles,
  Trophy,
  Wallet,
} from 'lucide-react';
import { GameId, GameRoundResult, ScreenId, WalletTransaction } from '../types';
import { CoinIcon, SilkBackdrop } from '../components/VidMateBrand';
import { fetchGameHistoryApi, playGameApi } from '../services/permissionsApi';

interface GamesScreenProps {
  coins: number;
  isTestAccount?: boolean;
  onGameSettled: (nextCoins: number, tx?: WalletTransaction) => void;
  onNavigate: (screen: ScreenId) => void;
}

const BET_PRESETS = [10, 50, 100, 500, 1000, 5000] as const;

const WHEEL_SEGMENTS = [
  { label: 'x0', color: '#27070c', text: '#f87171' },
  { label: 'x1.5', color: '#7f0614', text: '#FFE07D' },
  { label: 'x0.5', color: '#1b1128', text: '#c084fc' },
  { label: 'x2', color: '#b91c1c', text: '#ffffff' },
  { label: 'x0', color: '#140508', text: '#f87171' },
  { label: 'x3', color: '#a16207', text: '#FFF4B5' },
  { label: 'x1.5', color: '#6b0f56', text: '#f5d0fe' },
  { label: 'x5', color: '#E50914', text: '#FFE07D' },
];

export const GamesScreen: React.FC<GamesScreenProps> = ({
  coins,
  isTestAccount = false,
  onGameSettled,
  onNavigate,
}) => {
  const [activeGame, setActiveGame] = useState<GameId>('dice');
  const [bet, setBet] = useState<number>(50);
  const [diceChoice, setDiceChoice] = useState<'low' | 'seven' | 'high'>('high');
  const [playing, setPlaying] = useState(false);
  const [wheelDeg, setWheelDeg] = useState(0);
  const [lastRound, setLastRound] = useState<GameRoundResult | null>(null);
  const [history, setHistory] = useState<GameRoundResult[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    void fetchGameHistoryApi().then(setHistory);
  }, []);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const handlePlay = async (gameId: GameId, pickedIndex?: number) => {
    if (playing) return;
    if (coins < bet) {
      notify('Not enough coins — tap Wallet to Top Up or Earn Coins');
      return;
    }

    setPlaying(true);
    if (gameId === 'wheel') {
      setWheelDeg((prev) => prev + 720 + Math.floor(Math.random() * 360));
    }

    const res = await playGameApi({
      gameId,
      bet,
      choice: gameId === 'dice' ? diceChoice : undefined,
      pickedIndex: gameId === 'treasure' ? pickedIndex : undefined,
    });

    if (gameId === 'wheel') {
      await new Promise((r) => setTimeout(r, 700));
    }

    setPlaying(false);

    if (!res.ok || !res.round || typeof res.coins !== 'number') {
      notify(res.error || 'Could not complete round');
      return;
    }

    setLastRound(res.round);
    setHistory((prev) => [res.round!, ...prev].slice(0, 25));
    onGameSettled(res.coins, res.transaction);

    if (res.round.payout > 0) {
      notify(`Won +${res.round.payout.toLocaleString()} coins!`);
    } else {
      notify('No luck this round — try again!');
    }
  };

  const insufficientBalance = coins < 10;

  return (
    <div className="relative flex-1 flex flex-col vm-bg-app overflow-hidden">
      {/* HEADER */}
      <header className="px-4 pt-3 pb-2 flex items-center justify-between gap-2 border-b vm-divider">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          aria-label="Back to Home"
          className="w-8 h-8 flex items-center justify-center text-slate-900 dark:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="text-center">
          <h1 className="text-base font-display font-extrabold text-slate-900 dark:text-white tracking-tight">
            Alpha Party Games
          </h1>
          <p className="text-[10px] text-amber-600 dark:text-[#FFE07D]">Play with Coins · Instant Rewards</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('wallet')}
          className="px-2.5 py-1 rounded-full vm-gloss-dark-btn text-[11px] font-bold text-amber-600 dark:text-[#F5B82E] flex items-center gap-1 font-mono-num"
        >
          <CoinIcon className="w-3.5 h-3.5" />
          <span>{coins.toLocaleString()}</span>
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3 no-scrollbar">
        {/* ROYAL GAMES HERO BANNER */}
        <div className="relative rounded-2xl overflow-hidden vm-card-gold p-3.5 flex items-center justify-between gap-3">
          <SilkBackdrop variant="banner" />
          <div className="relative z-10 space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-[#FFE07D] uppercase tracking-wider">
              <Crown className="w-3.5 h-3.5" />
              <span>{isTestAccount ? 'Test Coin Balance Active' : 'Open to All Players'}</span>
            </div>
            <div className="text-lg font-display font-black text-white font-mono-num flex items-center gap-2">
              <CoinIcon className="w-5 h-5" />
              <span>{coins.toLocaleString()} Coins</span>
            </div>
            <p className="text-[10px] text-zinc-200">
              Place a wager in Dice Arena, Crimson Wheel, or Treasure Flip.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('wallet')}
            className="relative z-10 px-3 py-1.5 rounded-full vm-gloss-red text-[10px] font-bold text-white flex items-center gap-1 shrink-0"
          >
            <Wallet className="w-3 h-3" />
            <span>Wallet</span>
          </button>
        </div>

        {/* ZERO / LOW BALANCE CALLOUT */}
        {insufficientBalance && (
          <div className="rounded-2xl bg-[#24060b] border border-[#FF3847]/60 p-3 flex items-center justify-between gap-2">
            <div className="text-[11px] text-zinc-200">
              Minimum bet is <strong className="text-[#FFE07D]">10 coins</strong>. Visit Wallet to earn daily bonus coins or top up.
            </div>
            <button
              type="button"
              onClick={() => onNavigate('wallet')}
              className="px-3 py-1.5 rounded-full vm-gloss-gold text-[10px] font-extrabold shrink-0"
            >
              Get Coins
            </button>
          </div>
        )}

        {/* GAME SELECTOR TABS */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'dice' as const, label: 'Royal Dice', icon: Dice5 },
            { id: 'wheel' as const, label: 'Lucky Wheel', icon: Disc },
            { id: 'treasure' as const, label: 'Treasure Flip', icon: Gift },
          ].map((g) => {
            const Icon = g.icon;
            const active = activeGame === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setActiveGame(g.id)}
                className={`rounded-2xl py-2.5 px-2 flex flex-col items-center gap-1 transition-all ${
                  active ? 'vm-card-gold' : 'vm-card hover:brightness-110'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'text-amber-600 dark:text-[#FFE07D]' : 'text-[#FF4657]'}`} />
                <span className="text-[11px] font-bold text-slate-900 dark:text-white">{g.label}</span>
              </button>
            );
          })}
        </div>

        {/* WAGER SELECTOR */}
        <div className="vm-card rounded-2xl p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-900 dark:text-white">Select Coin Wager</span>
            <span className="font-bold text-amber-600 dark:text-[#FFE07D] font-mono-num">
              Bet: {bet.toLocaleString()} Coins
            </span>
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {BET_PRESETS.map((amt) => {
              const selected = bet === amt;
              const canAfford = coins >= amt;
              return (
                <button
                  key={amt}
                  type="button"
                  disabled={!canAfford}
                  onClick={() => setBet(amt)}
                  className={`py-1.5 rounded-xl text-[10px] font-extrabold font-mono-num transition-all ${
                    selected
                      ? 'vm-gloss-gold'
                      : canAfford
                      ? 'vm-gloss-dark-btn text-slate-700 dark:text-zinc-200'
                      : 'bg-slate-200 dark:bg-black/40 border border-slate-300 dark:border-white/10 text-slate-400 dark:text-zinc-600 cursor-not-allowed'
                  }`}
                >
                  {amt >= 1000 ? `${amt / 1000}K` : amt}
                </button>
              );
            })}
          </div>
        </div>

        {/* ACTIVE GAME ARENA */}
        {activeGame === 'dice' && (
          <div className="vm-card-gold rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-display font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Dice5 className="w-4 h-4 text-amber-600 dark:text-[#FFE07D]" />
                <span>Royal Dice Arena</span>
              </div>
              <span className="text-[10px] text-amber-600 dark:text-[#FFE07D] font-semibold">Up to x5 Payout</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'low' as const, label: 'Under 7', sub: '2x Coins' },
                { id: 'seven' as const, label: 'Lucky 7', sub: '5x Coins' },
                { id: 'high' as const, label: 'Over 7', sub: '2x Coins' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDiceChoice(opt.id)}
                  className={`rounded-xl p-2.5 text-center border transition-all ${
                    diceChoice === opt.id
                      ? 'vm-gloss-red border-[#FFE07D] text-white'
                      : 'bg-slate-100 dark:bg-black/60 border-slate-300 dark:border-white/15 text-slate-700 dark:text-zinc-300'
                  }`}
                >
                  <div className="text-xs font-extrabold">{opt.label}</div>
                  <div className="text-[9px] text-amber-600 dark:text-[#FFE07D] font-mono-num">{opt.sub}</div>
                </button>
              ))}
            </div>

            {lastRound?.gameId === 'dice' && lastRound.dice && (
              <div className="rounded-xl bg-black/70 border border-white/15 p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {lastRound.dice.map((d, i) => (
                    <div
                      key={i}
                      className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FFE07D] to-[#D68810] text-black font-display font-black text-lg flex items-center justify-center shadow"
                    >
                      {d}
                    </div>
                  ))}
                  <div className="text-[11px] text-zinc-200 ml-1">
                    Total:{' '}
                    <strong className="text-white font-mono-num">
                      {lastRound.dice[0] + lastRound.dice[1]}
                    </strong>
                  </div>
                </div>
                <span
                  className={`text-xs font-extrabold font-mono-num ${
                    lastRound.won ? 'text-emerald-400' : 'text-[#FF4657]'
                  }`}
                >
                  {lastRound.won ? `+${lastRound.payout.toLocaleString()}` : `-${lastRound.bet}`}
                </span>
              </div>
            )}

            <button
              type="button"
              disabled={playing || coins < bet}
              onClick={() => void handlePlay('dice')}
              className="w-full h-11 rounded-full vm-gloss-red text-xs font-extrabold text-white disabled:opacity-50"
            >
              {playing
                ? 'Rolling Dice...'
                : `Roll Dice · ${bet.toLocaleString()} Coins`}
            </button>
          </div>
        )}

        {activeGame === 'wheel' && (
          <div className="vm-card-gold rounded-2xl p-4 space-y-3 text-center">
            <div className="flex items-center justify-between">
              <div className="text-sm font-display font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#FFE07D]" />
                <span>Crimson Wheel Spin</span>
              </div>
              <span className="text-[10px] text-[#FFE07D] font-semibold">Up to x5 Jackpot</span>
            </div>

            <div className="relative w-44 h-44 mx-auto my-2">
              {/* Top Pointer */}
              <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[8px] border-r-[8px] border-t-[14px] border-l-transparent border-r-transparent border-t-[#FFE07D] drop-shadow" />
              <div
                className="w-full h-full rounded-full border-4 border-[#F5B82E] shadow-[0_0_24px_rgba(229,9,20,0.65)] overflow-hidden relative transition-transform duration-700 ease-out"
                style={{
                  transform: `rotate(${wheelDeg}deg)`,
                  background: `conic-gradient(${WHEEL_SEGMENTS.map(
                    (s, i) => `${s.color} ${i * 45}deg ${(i + 1) * 45}deg`
                  ).join(', ')})`,
                }}
              >
                {WHEEL_SEGMENTS.map((seg, i) => {
                  const angle = i * 45 + 22.5;
                  return (
                    <span
                      key={i}
                      className="absolute left-1/2 top-1/2 text-[10px] font-black font-mono-num"
                      style={{
                        color: seg.text,
                        transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(-56px)`,
                      }}
                    >
                      {seg.label}
                    </span>
                  );
                })}
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full vm-gloss-gold flex items-center justify-center text-[10px] font-black shadow-lg">
                  SPIN
                </div>
              </div>
            </div>

            {lastRound?.gameId === 'wheel' && (
              <div className="text-xs font-bold text-[#FFE07D]">
                {lastRound.summary}
              </div>
            )}

            <button
              type="button"
              disabled={playing || coins < bet}
              onClick={() => void handlePlay('wheel')}
              className="w-full h-11 rounded-full vm-gloss-gold text-xs font-extrabold disabled:opacity-50"
            >
              {playing
                ? 'Spinning...'
                : `Spin Wheel · ${bet.toLocaleString()} Coins`}
            </button>
          </div>
        )}

        {activeGame === 'treasure' && (
          <div className="vm-card-gold rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-display font-bold text-white flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#FFE07D]" />
                <span>Royal Treasure Flip</span>
              </div>
              <span className="text-[10px] text-[#FFE07D] font-semibold">Pick 1 of 3 Chests</span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {[0, 1, 2].map((idx) => {
                const revealed =
                  lastRound?.gameId === 'treasure' &&
                  lastRound.revealedMultipliers?.[idx] !== undefined;
                const isPicked = lastRound?.pickedIndex === idx;
                const mult = lastRound?.revealedMultipliers?.[idx];
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={playing || coins < bet}
                    onClick={() => void handlePlay('treasure', idx)}
                    className={`h-28 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-all disabled:opacity-50 ${
                      isPicked && revealed
                        ? 'vm-card-gold border-[#FFE07D] scale-[1.02]'
                        : 'bg-gradient-to-b from-[#2b060d] to-[#0c0205] border-[#ff3a4a]/45 hover:brightness-125'
                    }`}
                  >
                    <Gift className="w-7 h-7 text-[#F5B82E]" />
                    <span className="text-[11px] font-bold text-white">
                      {revealed ? `x${mult}` : `Chest #${idx + 1}`}
                    </span>
                    <span className="text-[9px] text-zinc-400">
                      {revealed ? (isPicked ? 'Your Pick' : 'Revealed') : `${bet} Coins`}
                    </span>
                  </button>
                );
              })}
            </div>

            {lastRound?.gameId === 'treasure' && (
              <div className="text-center text-xs font-bold text-[#FFE07D]">
                {lastRound.summary}
              </div>
            )}
          </div>
        )}

        {/* RECENT ROUNDS */}
        <div className="vm-card rounded-2xl p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-amber-600 dark:text-[#F5B82E]" />
              <span>Recent Game Rounds</span>
            </span>
            <span className="text-[10px] text-slate-500 dark:text-zinc-400 font-mono-num">
              {history.length} played
            </span>
          </div>

          {history.length === 0 ? (
            <div className="py-4 text-center text-[11px] text-slate-500 dark:text-zinc-400">
              No rounds played yet — choose a game and wager coins above.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-40 overflow-y-auto no-scrollbar">
              {history.slice(0, 8).map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl bg-black/5 dark:bg-black/50 border vm-divider px-2.5 py-1.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                      {r.gameName}
                    </div>
                    <div className="text-[9px] text-slate-500 dark:text-zinc-400 truncate">
                      {r.summary} · {r.time}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-extrabold font-mono-num shrink-0 ${
                      r.net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#FF4657]'
                    }`}
                  >
                    {r.net >= 0 ? `+${r.net.toLocaleString()}` : r.net.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {toast && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full vm-gloss-gold text-xs font-extrabold shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
};
