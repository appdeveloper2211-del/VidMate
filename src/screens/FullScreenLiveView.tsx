import React, { useRef, useState } from 'react';
import {
  X,
  Users,
  Heart,
  Share2,
  Mic,
  MicOff,
  Video as VideoIcon,
  VideoOff,
  RefreshCw,
  Wrench,
  MoreHorizontal,
  Sparkles,
  AudioWaveform,
  Crown,
  Gift,
  Smile,
  LayoutGrid,
  Flag,
  Check,
  Plus,
  Ban,
  Shield,
  Lock,
} from 'lucide-react';
import { GiftItem, LiveStreamItem, ScreenId } from '../types';
import { PORTRAITS, STORE_GIFTS } from '../data/mockData';
import {
  CoinIcon,
  GiftArtwork,
  VerifiedBadge,
} from '../components/VidMateBrand';

interface FullScreenLiveProps {
  stream: LiveStreamItem;
  coins: number;
  onExit: () => void;
  onSpendCoins: (gift: GiftItem, count?: number) => boolean;
  onNavigate: (screen: ScreenId) => void;
}

const BEAUTY_FILTERS = [
  { id: 'Natural', label: 'Natural', css: 'contrast-100 saturate-100' },
  { id: 'Glow', label: 'Glow', css: 'brightness-110 saturate-125 contrast-105' },
  { id: 'Cinema', label: 'Cinema', css: 'contrast-125 saturate-90 sepia-[0.12]' },
  { id: 'Vintage', label: 'Vintage', css: 'sepia-[0.35] contrast-105 brightness-95' },
  { id: 'Cute', label: 'Cute', css: 'brightness-110 saturate-140 hue-rotate-[-8deg]' },
  { id: 'Neon', label: 'Neon', css: 'saturate-150 contrast-115 hue-rotate-[14deg]' },
  { id: 'Butterfly', label: 'Butterfly', css: 'brightness-105 saturate-135 contrast-105' },
] as const;

const VOICE_EFFECTS = [
  'Original',
  'Girl',
  'Boy',
  'Robot',
  'Cartoon',
  'Funny',
  'Monster',
] as const;

export const FullScreenLiveView: React.FC<FullScreenLiveProps> = ({
  stream,
  coins,
  onExit,
  onSpendCoins,
  onNavigate,
}) => {
  const [liveTitle, setLiveTitle] = useState(stream.title);
  const [liveActive, setLiveActive] = useState(true);
  const [following, setFollowing] = useState(false);
  const [quality, setQuality] = useState<'HD' | 'Auto'>('HD');
  const [cameraFront, setCameraFront] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [giftsEnabled, setGiftsEnabled] = useState(true);
  const [commentsEnabled, setCommentsEnabled] = useState(true);
  const [privacy, setPrivacy] = useState<'Public' | 'Friends Only' | 'Private'>('Public');

  // Double-tap to Like state (single tap never triggers like!)
  const [likesCount, setLikesCount] = useState(256800);
  const [floatingHearts, setFloatingHearts] = useState<
    { id: number; x: number; y: number }[]
  >([]);
  const lastTapRef = useRef<number>(0);

  // Live Comments & Gift Notifications
  const [comments, setComments] = useState([
    { id: 'lc1', user: 'Zain', text: 'Wow Queen 😍', badge: '🦁' },
    { id: 'lc2', user: 'Arslan', text: 'So Beautiful ❤️', badge: '🔥' },
    { id: 'lc3', user: 'Ayesha', text: 'Love You Host 💜', badge: '💜' },
    { id: 'lc4', user: 'Guest_7865', text: 'joined the live', badge: '👤' },
  ]);
  const [commentDraft, setCommentDraft] = useState('');
  const [giftBanner, setGiftBanner] = useState<
    { id: number; sender: string; giftName: string; qty: number; art: GiftItem['art'] }[]
  >([
    { id: 1, sender: 'Ali_Raj', giftName: 'Galaxy', qty: 1, art: 'wings' },
    { id: 2, sender: 'Mehak', giftName: 'Rose', qty: 10, art: 'rose' },
  ]);
  const [fullScreenGift, setFullScreenGift] = useState<{
    gift: GiftItem;
    sender: string;
    qty: number;
    key: number;
  } | null>(null);

  // Guest Slots & Requests
  const [guestSlots, setGuestSlots] = useState<
    { id: string; name: string; avatar: string; muted: boolean }[]
  >([{ id: 'gs1', name: 'Mehak', avatar: PORTRAITS.mehak, muted: false }]);
  const [guestRequests, setGuestRequests] = useState([
    { id: 'gr1', name: 'Ali_Raj', avatar: PORTRAITS.ali },
    { id: 'gr2', name: 'Zain', avatar: PORTRAITS.zain },
  ]);
  const [userRequestedGuest, setUserRequestedGuest] = useState(false);

  // Beauty Filter & Voice Changer
  const [beautyFilter, setBeautyFilter] = useState<(typeof BEAUTY_FILTERS)[number]['id']>('Natural');
  const [beautyIntensity, setBeautyIntensity] = useState(75);
  const [voiceMode, setVoiceMode] = useState<(typeof VOICE_EFFECTS)[number]>('Original');
  const [voicePitch, setVoicePitch] = useState(50);
  const [voiceIntensity, setVoiceIntensity] = useState(65);

  // Active Panels
  const [activeSheet, setActiveSheet] = useState<
    null | 'host' | 'guests' | 'effects' | 'voice' | 'gifts' | 'more' | 'report'
  >(null);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1900);
  };

  const formatCompact = (n: number) =>
    n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n);

  const handleVideoTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const now = Date.now();
    const diff = now - lastTapRef.current;
    if (diff > 0 && diff < 280) {
      // Confirmed Double Tap
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const heartId = now;
      setLikesCount((c) => c + 1);
      setFloatingHearts((prev) => [...prev.slice(-6), { id: heartId, x, y }]);
      setTimeout(() => {
        setFloatingHearts((prev) => prev.filter((h) => h.id !== heartId));
      }, 1100);
      lastTapRef.current = 0;
    } else {
      // Single tap only records timestamp (does NOT send a like)
      lastTapRef.current = now;
    }
  };

  const handleSendComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentsEnabled) {
      notify('Comments are paused by Host');
      return;
    }
    if (!commentDraft.trim()) return;
    setComments((prev) => [
      ...prev.slice(-8),
      { id: `lc-${Date.now()}`, user: 'You', text: commentDraft.trim(), badge: '✨' },
    ]);
    setCommentDraft('');
  };

  const handleSendGift = (gift: GiftItem, qty = 1) => {
    if (!giftsEnabled) {
      notify('Gifts are disabled by Host');
      return;
    }
    const ok = onSpendCoins(gift, qty);
    if (!ok) {
      notify('Not enough coins — opening Wallet');
      setActiveSheet(null);
      setTimeout(() => onNavigate('wallet'), 700);
      return;
    }
    setGiftBanner((prev) => [
      ...prev.slice(-1),
      { id: Date.now(), sender: 'You', giftName: gift.name, qty, art: gift.art },
    ]);
    setFullScreenGift({ gift, sender: 'You', qty, key: Date.now() });
    setTimeout(() => setFullScreenGift(null), 2300);
    setActiveSheet(null);
  };

  const activeFilterObj =
    BEAUTY_FILTERS.find((f) => f.id === beautyFilter) || BEAUTY_FILTERS[0];

  return (
    <div className="relative flex-1 flex flex-col bg-black overflow-hidden select-none">
      {/* FULL-SCREEN LIVE VIDEO LAYER (Double-Tap to Like) */}
      <div
        onClick={handleVideoTap}
        className="absolute inset-0 z-0 cursor-pointer overflow-hidden"
      >
        {cameraOn ? (
          <img
            src={stream.thumbnail}
            alt={stream.hostName}
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover transition-all duration-300 ${
              activeFilterObj.css
            } ${!cameraFront ? 'scale-x-[-1]' : ''}`}
          />
        ) : (
          <div className="w-full h-full bg-[#090205] flex flex-col items-center justify-center gap-2">
            <VideoOff className="w-10 h-10 text-[#FF3847]" />
            <span className="text-xs font-semibold text-zinc-300">
              Host Camera Paused
            </span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-transparent to-black/88 pointer-events-none" />

        {/* Butterfly Effect Subtle Overlay */}
        {beautyFilter === 'Butterfly' && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-around opacity-65">
            <span className="text-3xl animate-pulse">🦋</span>
            <span className="text-2xl animate-bounce">🦋</span>
          </div>
        )}

        {/* Double-Tap Floating Hearts */}
        {floatingHearts.map((h) => (
          <div
            key={h.id}
            style={{ left: h.x - 20, top: h.y - 20 }}
            className="absolute z-30 pointer-events-none animate-vm-float-gift"
          >
            <Heart className="w-10 h-10 fill-[#FF2436] text-[#FF8593] drop-shadow-[0_0_16px_#FF2436]" />
          </div>
        ))}
      </div>

      {/* TOP HEADER */}
      <header className="relative z-20 px-3 pt-2.5 space-y-1.5 pointer-events-auto">
        <div className="flex items-center justify-between gap-2">
          {/* Host Pill */}
          <div className="flex items-center gap-1.5 pl-1 pr-1.5 py-1 rounded-full bg-black/55 border border-white/20 backdrop-blur-sm min-w-0">
            <img
              src={stream.avatar}
              alt={stream.hostName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-[#F5B82E]"
            />
            <div className="min-w-0 pr-1">
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-bold text-white truncate max-w-[78px]">
                  {stream.hostName}
                </span>
                <VerifiedBadge className="w-3 h-3" />
              </div>
              <div className="text-[9px] text-zinc-300 font-mono-num">
                ❤️ {stream.viewers}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setFollowing(!following)}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap ${
                following ? 'vm-gloss-dark-btn text-white' : 'vm-gloss-red text-white'
              }`}
            >
              {following ? 'Following' : '+ Follow'}
            </button>
          </div>

          {/* Viewers + Close */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="px-2.5 py-1 rounded-full bg-black/55 border border-white/15 flex items-center gap-1 text-[10px] font-bold text-white font-mono-num">
              <Users className="w-3 h-3 text-zinc-300" />
              <span>{stream.viewers}</span>
            </div>
            <button
              type="button"
              onClick={onExit}
              aria-label="Close Live"
              className="w-7 h-7 rounded-full bg-black/60 border border-white/20 flex items-center justify-center text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Row 2: Lv.100 | Coins | Top 3 VIP Supporters */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-full bg-purple-800/90 border border-purple-300/60 text-[10px] font-extrabold text-white inline-flex items-center gap-1">
              <Crown className="w-3 h-3 text-[#FFE07D]" />
              Lv.{stream.level}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-black/60 border border-[#F5B82E]/60 text-[10px] font-extrabold text-[#FFE07D] inline-flex items-center gap-1 font-mono-num">
              <CoinIcon className="w-3 h-3" />
              56,420,900
            </span>
          </div>

          <div className="flex items-center gap-1">
            {[
              { vip: 5, img: PORTRAITS.ayesha },
              { vip: 4, img: PORTRAITS.mehak },
              { vip: 3, img: PORTRAITS.ali },
            ].map((sup) => (
              <div key={sup.vip} className="flex flex-col items-center">
                <div className="w-7 h-7 rounded-full p-[1.5px] bg-gradient-to-tr from-[#F5B82E] to-[#FF2436]">
                  <img
                    src={sup.img}
                    alt={`VIP ${sup.vip}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
                <span className="-mt-1 px-1 rounded bg-purple-700 text-[7px] font-black text-white">
                  VIP {sup.vip}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Row 3: Top 1 Ranking + Active Live Title */}
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#8b1502] to-[#3b0602] border border-[#F5B82E]/70 text-[10px] font-extrabold text-[#FFE07D]">
            <span>🔥</span>
            <span>Top 1</span>
          </div>
          <span className="text-[10px] text-zinc-300 bg-black/45 px-2.5 py-0.5 rounded-full truncate max-w-[190px]">
            {liveActive ? liveTitle : 'Stream Ended'} · {privacy}
          </span>
        </div>
      </header>

      {/* GUEST LIVE SLOTS OVERLAY (If guests active) */}
      {guestSlots.length > 0 && (
        <div className="relative z-20 self-start ml-3 mt-2 flex flex-col gap-1.5">
          {guestSlots.map((gs) => (
            <div
              key={gs.id}
              className="w-16 h-20 rounded-xl overflow-hidden border border-[#F5B82E]/70 bg-black/70 relative shadow-lg"
            >
              <img
                src={gs.avatar}
                alt={gs.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-black/75 px-1 py-0.5 flex items-center justify-between">
                <span className="text-[8px] font-bold text-white truncate">{gs.name}</span>
                {gs.muted && <MicOff className="w-2.5 h-2.5 text-red-400 shrink-0" />}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* RIGHT VERTICAL ACTION RAIL */}
      <div className="absolute right-2.5 top-28 z-20 flex flex-col items-center gap-2">
        {[
          {
            label: quality,
            icon: null,
            onClick: () => setQuality((q) => (q === 'HD' ? 'Auto' : 'HD')),
          },
          {
            label: 'Flip',
            icon: RefreshCw,
            onClick: () => {
              setCameraFront(!cameraFront);
              notify(cameraFront ? 'Back camera active' : 'Front camera active');
            },
          },
          {
            label: 'Control',
            icon: Wrench,
            onClick: () => setActiveSheet('host'),
          },
          {
            label: 'Mic',
            icon: micOn ? Mic : MicOff,
            onClick: () => setMicOn(!micOn),
          },
          {
            label: 'More',
            icon: MoreHorizontal,
            onClick: () => setActiveSheet('more'),
          },
        ].map((btn) => {
          const Icon = btn.icon;
          return (
            <button
              key={btn.label}
              type="button"
              onClick={btn.onClick}
              className="w-9 h-9 rounded-full bg-black/55 border border-white/25 flex items-center justify-center text-white hover:border-[#FF3847]"
            >
              {Icon ? (
                <Icon className="w-4 h-4" />
              ) : (
                <span className="text-[10px] font-black">{btn.label}</span>
              )}
            </button>
          );
        })}

        {/* Double Tap to Like & Share */}
        <div className="mt-2 flex flex-col items-center gap-2.5">
          <div className="flex flex-col items-center">
            <Heart className="w-7 h-7 fill-[#FF2436] text-[#FF8593] drop-shadow-[0_0_12px_#FF2436]" />
            <span className="text-[10px] font-extrabold text-white font-mono-num">
              {formatCompact(likesCount)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => notify('Live link copied to share!')}
            className="flex flex-col items-center"
          >
            <Share2 className="w-6 h-6 text-white drop-shadow" />
            <span className="text-[10px] font-extrabold text-white font-mono-num">3.5K</span>
          </button>
        </div>
      </div>

      {/* DOUBLE TAP HINT INDICATOR (Subtle, non-blocking) */}
      <div className="relative z-10 mt-auto mb-1 self-end mr-14 pointer-events-none text-center opacity-85">
        <div className="text-[10px] font-bold text-pink-200 drop-shadow">
          Double Tap to Like
        </div>
      </div>

      {/* GIFT NOTIFICATIONS + LIVE COMMENTS */}
      <div className="relative z-20 px-3 space-y-1.5 pointer-events-auto">
        {giftBanner.map((gb) => (
          <div
            key={gb.id}
            className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#4b081b]/90 via-[#2a052e]/85 to-transparent border border-[#F5B82E]/50"
          >
            <img
              src={PORTRAITS.ali}
              alt={gb.sender}
              referrerPolicy="no-referrer"
              className="w-6 h-6 rounded-full object-cover"
            />
            <div className="text-[10px] leading-tight">
              <div className="font-bold text-white">{gb.sender}</div>
              <div className="text-pink-200">
                sent <span className="text-[#FFE07D] font-bold">{gb.giftName}</span>
              </div>
            </div>
            <GiftArtwork id={gb.art} className="w-6 h-6" />
            <span className="font-display font-black italic text-sm text-[#FFE07D]">
              x{gb.qty}
            </span>
          </div>
        ))}

        {/* Scrolling Comments */}
        <div className="max-h-24 overflow-y-auto space-y-1 pr-14 no-scrollbar">
          {comments.map((c) => (
            <div key={c.id} className="text-[11px] leading-snug drop-shadow">
              <span className="mr-1">{c.badge}</span>
              <span className="font-bold text-[#93C5FD]">{c.user} : </span>
              <span className="text-white">{c.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* CHAT + GIFT BAR */}
      <form
        onSubmit={handleSendComment}
        className="relative z-20 px-3 pt-2 pb-1.5 flex items-center gap-1.5"
      >
        <div className="flex-1 relative">
          <input
            type="text"
            value={commentDraft}
            onChange={(e) => setCommentDraft(e.target.value)}
            placeholder="Type a message..."
            className="w-full h-9 rounded-full vm-input pl-3.5 pr-8 text-xs text-white placeholder:text-zinc-400"
          />
          <button
            type="button"
            onClick={() =>
              setComments((prev) => [
                ...prev.slice(-8),
                { id: `em-${Date.now()}`, user: 'You', text: '❤️❤️🔥', badge: '😍' },
              ])
            }
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-300"
          >
            <Smile className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setActiveSheet('gifts')}
          className="w-8 h-8 rounded-full vm-gloss-red flex items-center justify-center text-white shrink-0"
        >
          <Gift className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => handleSendGift(STORE_GIFTS[0], 1)}
          className="w-8 h-8 rounded-full vm-gloss-dark-btn flex items-center justify-center shrink-0"
        >
          <span className="text-sm">🌹</span>
        </button>
        <button
          type="button"
          onClick={() => handleSendGift(STORE_GIFTS[2], 1)}
          className="w-8 h-8 rounded-full vm-gloss-gold flex items-center justify-center shrink-0"
        >
          <Crown className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('pk')}
          className="px-2 h-8 rounded-full bg-gradient-to-r from-[#E50914] to-[#2563EB] border border-white/60 text-[10px] font-black italic text-white shrink-0"
        >
          PK
        </button>
        <button
          type="button"
          onClick={() => setActiveSheet('more')}
          className="w-8 h-8 rounded-full vm-gloss-dark-btn flex items-center justify-center text-white shrink-0"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
        </button>
      </form>

      {/* BOTTOM 7-TOOL HOST/LIVE BAR (Host | Guests | Mic | Camera | Effects | Voice | More) */}
      <div className="relative z-20 px-2 py-2 bg-black/85 border-t border-white/10 grid grid-cols-7 gap-1 text-center">
        {[
          { label: 'Host', icon: Crown, active: activeSheet === 'host', onClick: () => setActiveSheet('host') },
          { label: 'Guests', icon: Users, active: activeSheet === 'guests', onClick: () => setActiveSheet('guests') },
          { label: 'Mic', icon: micOn ? Mic : MicOff, active: !micOn, onClick: () => setMicOn(!micOn) },
          { label: 'Camera', icon: cameraOn ? VideoIcon : VideoOff, active: !cameraOn, onClick: () => setCameraOn(!cameraOn) },
          { label: 'Effects', icon: Sparkles, active: beautyFilter !== 'Natural', onClick: () => setActiveSheet('effects') },
          { label: 'Voice', icon: AudioWaveform, active: voiceMode !== 'Original', onClick: () => setActiveSheet('voice') },
          { label: 'More', icon: LayoutGrid, active: activeSheet === 'more', onClick: () => setActiveSheet('more') },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="flex flex-col items-center gap-0.5"
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center border ${
                  item.active
                    ? 'vm-gloss-red border-[#FFE07D] text-white'
                    : 'bg-[#1a050b] border-[#ff3a4a]/45 text-zinc-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </div>
              <span className="text-[9px] font-semibold text-zinc-300">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* FULL-SCREEN GIFT ANIMATION OVERLAY */}
      {fullScreenGift && (
        <div
          key={fullScreenGift.key}
          className="absolute inset-0 z-40 pointer-events-none flex flex-col items-center justify-center bg-black/35 backdrop-blur-[1px]"
        >
          <div className="animate-vm-float-gift flex flex-col items-center">
            <GiftArtwork
              id={fullScreenGift.gift.art}
              className="w-36 h-36 drop-shadow-[0_0_32px_rgba(245,184,46,0.9)]"
            />
            <div className="mt-2 px-5 py-1.5 rounded-full vm-gloss-gold text-sm font-black shadow-2xl">
              {fullScreenGift.sender} sent {fullScreenGift.gift.name} x{fullScreenGift.qty}!
            </div>
          </div>
        </div>
      )}

      {/* LIVE HOST CONTROL SHEET */}
      {activeSheet === 'host' && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="max-h-[78%] overflow-y-auto rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-3 no-scrollbar">
            <div className="flex items-center justify-between">
              <span className="text-sm font-display font-bold text-[#FFE07D] flex items-center gap-1.5">
                <Shield className="w-4 h-4" /> Live Host Control
              </span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">Live Title</label>
              <input
                type="text"
                value={liveTitle}
                onChange={(e) => setLiveTitle(e.target.value)}
                className="w-full h-9 rounded-xl vm-input px-3 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['Public', 'Friends Only', 'Private'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPrivacy(p)}
                  className={`py-1.5 rounded-xl text-[10px] font-bold ${
                    privacy === p ? 'vm-gloss-red text-white' : 'vm-gloss-dark-btn text-zinc-300'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCameraOn(!cameraOn)}
                className="vm-card rounded-xl py-2.5 text-xs font-bold text-white"
              >
                Camera: {cameraOn ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => setMicOn(!micOn)}
                className="vm-card rounded-xl py-2.5 text-xs font-bold text-white"
              >
                Mic: {micOn ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => setCommentsEnabled(!commentsEnabled)}
                className="vm-card rounded-xl py-2.5 text-xs font-bold text-white"
              >
                Comments: {commentsEnabled ? 'ON' : 'PAUSED'}
              </button>
              <button
                type="button"
                onClick={() => setGiftsEnabled(!giftsEnabled)}
                className="vm-card rounded-xl py-2.5 text-xs font-bold text-white"
              >
                Gifts: {giftsEnabled ? 'ENABLED' : 'OFF'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setLiveActive(!liveActive);
                notify(liveActive ? 'Live session ended' : 'Live restarted');
                setActiveSheet(null);
              }}
              className="w-full h-10 rounded-full vm-gloss-red text-xs font-bold text-white"
            >
              {liveActive ? 'End Live Broadcast' : 'Start Live Broadcast'}
            </button>
          </div>
        </div>
      )}

      {/* GUEST LIVE FEATURES SHEET */}
      {activeSheet === 'guests' && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">Live Guest Slots & Requests</span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-bold text-[#F5B82E]">Active Guests</div>
              {guestSlots.map((gs) => (
                <div key={gs.id} className="vm-card rounded-xl p-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img
                      src={gs.avatar}
                      alt={gs.name}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full object-cover"
                    />
                    <span className="text-xs font-bold text-white">{gs.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setGuestSlots((prev) =>
                          prev.map((item) =>
                            item.id === gs.id ? { ...item, muted: !item.muted } : item
                          )
                        )
                      }
                      className="px-2.5 py-1 rounded-full bg-white/10 text-[10px] font-bold text-white"
                    >
                      {gs.muted ? 'Unmute' : 'Mute'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setGuestSlots((prev) => prev.filter((item) => item.id !== gs.id))
                      }
                      className="px-2.5 py-1 rounded-full bg-red-900/80 text-[10px] font-bold text-red-100"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-bold text-zinc-300">Join Requests</div>
              {guestRequests.map((gr) => (
                <div key={gr.id} className="vm-card rounded-xl p-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img
                      src={gr.avatar}
                      alt={gr.name}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full object-cover"
                    />
                    <span className="text-xs font-bold text-white">{gr.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setGuestSlots((prev) => [
                          ...prev,
                          { id: gr.id, name: gr.name, avatar: gr.avatar, muted: false },
                        ]);
                        setGuestRequests((prev) => prev.filter((item) => item.id !== gr.id));
                      }}
                      className="px-2.5 py-1 rounded-full bg-emerald-600 text-[10px] font-bold text-white"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setGuestRequests((prev) => prev.filter((item) => item.id !== gr.id))
                      }
                      className="px-2.5 py-1 rounded-full bg-zinc-700 text-[10px] font-bold text-white"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setUserRequestedGuest(true);
                notify('Guest join request sent!');
              }}
              className="w-full h-10 rounded-full vm-gloss-red text-xs font-bold text-white"
            >
              {userRequestedGuest ? 'Request Sent (Pending Host)' : '+ Request to Join Live'}
            </button>
          </div>
        </div>
      )}

      {/* BEAUTY FILTERS SHEET */}
      {activeSheet === 'effects' && (
        <div className="absolute inset-0 z-50 bg-black/60 flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">Beauty Filters & Effects</span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {BEAUTY_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setBeautyFilter(f.id)}
                  className={`px-3.5 py-2 rounded-2xl text-xs font-bold whitespace-nowrap ${
                    beautyFilter === f.id
                      ? 'vm-gloss-red text-white'
                      : 'vm-gloss-dark-btn text-zinc-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-zinc-400">Intensity</span>
              <input
                type="range"
                min={0}
                max={100}
                value={beautyIntensity}
                onChange={(e) => setBeautyIntensity(Number(e.target.value))}
                className="flex-1 accent-[#E50914]"
              />
              <span className="text-xs font-mono-num text-white">{beautyIntensity}%</span>
            </div>
          </div>
        </div>
      )}

      {/* VOICE CHANGER SHEET */}
      {activeSheet === 'voice' && (
        <div className="absolute inset-0 z-50 bg-black/60 flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">Voice Changer</span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {VOICE_EFFECTS.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    setVoiceMode(v);
                    notify(`Voice effect: ${v}`);
                  }}
                  className={`py-2 rounded-xl text-[11px] font-bold ${
                    voiceMode === v
                      ? 'vm-gloss-gold'
                      : 'vm-gloss-dark-btn text-zinc-200'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-zinc-400 w-16">Pitch</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={voicePitch}
                  onChange={(e) => setVoicePitch(Number(e.target.value))}
                  className="flex-1 accent-[#F5B82E]"
                />
                <span className="text-xs font-mono-num text-white w-8">{voicePitch}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-zinc-400 w-16">Intensity</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={voiceIntensity}
                  onChange={(e) => setVoiceIntensity(Number(e.target.value))}
                  className="flex-1 accent-[#E50914]"
                />
                <span className="text-xs font-mono-num text-white w-8">{voiceIntensity}%</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GIFTS SHEET */}
      {activeSheet === 'gifts' && (
        <div className="absolute inset-0 z-50 bg-black/70 backdrop-blur-sm flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">
                Send Live Gift · {coins.toLocaleString()} Coins
              </span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {STORE_GIFTS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleSendGift(g, g.id === 'g-rose' ? 10 : 1)}
                  className="vm-card rounded-xl p-2 flex flex-col items-center gap-1 hover:brightness-125"
                >
                  <GiftArtwork id={g.art} className="w-9 h-9" />
                  <span className="text-[10px] font-semibold text-white truncate w-full text-center">
                    {g.name}
                  </span>
                  <span className="text-[9px] font-bold text-[#F5B82E] font-mono-num">
                    {g.price}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MORE & REPORT OPTIONS */}
      {activeSheet === 'more' && (
        <div className="absolute inset-0 z-50 bg-black/70 backdrop-blur-sm flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-2.5">
            <div className="flex items-center justify-between pb-1">
              <span className="text-sm font-bold text-white">Live Options</span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveSheet(null);
                  notify('Live stream link copied!');
                }}
                className="vm-card rounded-xl py-2.5 text-xs font-bold text-white"
              >
                Share Live
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSheet(null);
                  onNavigate('pk');
                }}
                className="vm-card rounded-xl py-2.5 text-xs font-bold text-[#FFE07D]"
              >
                Switch to PK Battle
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSheet(null);
                  notify('Report submitted to moderation');
                }}
                className="vm-card rounded-xl py-2.5 text-xs font-bold text-red-400 inline-flex items-center justify-center gap-1"
              >
                <Flag className="w-3.5 h-3.5" /> Report Live
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSheet(null);
                  notify('Muted disruptive viewer');
                }}
                className="vm-card rounded-xl py-2.5 text-xs font-bold text-zinc-200 inline-flex items-center justify-center gap-1"
              >
                <Ban className="w-3.5 h-3.5" /> Block User
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full vm-gloss-gold text-xs font-extrabold shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
};
