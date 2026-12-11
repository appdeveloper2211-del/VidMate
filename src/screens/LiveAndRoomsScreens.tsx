import React, { useEffect, useState } from 'react';
import {
  Search,
  Flame,
  ArrowLeft,
  Bell,
  ChevronRight,
  Mic,
  MicOff,
  Video as VideoIcon,
  VideoOff,
  Gift,
  Star,
  Send,
  Users,
  Radio,
  Plus,
  Check,
  X,
} from 'lucide-react';
import {
  LIVE_STREAMS,
  ROOMS_DATA,
  PORTRAITS,
  INITIAL_PK_CHAT,
  STORE_GIFTS,
} from '../data/mockData';
import { ChatMessage, GiftItem, LiveStreamItem, RoomItem, ScreenId } from '../types';
import {
  SilkBackdrop,
  VidMateLogo,
  RoomEmblemIcon,
  VerifiedBadge,
  GiftArtwork,
  CoinIcon,
} from '../components/VidMateBrand';
import { RoomInteriorView } from './RoomInteriorModal';
import { FullScreenLiveView } from './FullScreenLiveView';

interface LiveProps {
  coins: number;
  onSpendCoins: (gift: GiftItem, count?: number) => boolean;
  onNavigate: (screen: ScreenId) => void;
}

export const LiveScreen: React.FC<LiveProps> = ({
  coins,
  onSpendCoins,
  onNavigate,
}) => {
  const [filter, setFilter] = useState<'All' | 'Popular' | 'PK' | 'Audio' | 'Battle'>('All');
  const [activeLiveStream, setActiveLiveStream] = useState<LiveStreamItem | null>(null);

  const visibleStreams =
    filter === 'All'
      ? LIVE_STREAMS
      : LIVE_STREAMS.filter((s) => s.category === filter || (filter === 'Popular' && s.id === 'l1'));

  if (activeLiveStream) {
    return (
      <FullScreenLiveView
        stream={activeLiveStream}
        coins={coins}
        onExit={() => setActiveLiveStream(null)}
        onSpendCoins={onSpendCoins}
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-[#060204] overflow-hidden">
      {/* Top Bar: Live | Rooms | Guest + Search */}
      <header className="px-4 pt-3 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setActiveLiveStream(LIVE_STREAMS[0])}
          className="px-2.5 py-1 rounded-full vm-gloss-red text-[10px] font-bold text-white flex items-center gap-1"
        >
          <Radio className="w-3 h-3" />
          <span>Go Live</span>
        </button>

        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => onNavigate('live')}
            className="relative pb-1 text-[13px] font-bold text-white"
          >
            Live
            <span className="absolute left-1/2 -translate-x-1/2 -bottom-0.5 w-7 h-[2.5px] rounded-full bg-[#FF2436] shadow-[0_0_8px_#FF2436]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('rooms')}
            className="pb-1 text-[13px] font-semibold text-zinc-400 hover:text-white"
          >
            Rooms
          </button>
          <button
            type="button"
            onClick={() => onNavigate('guest')}
            className="pb-1 text-[13px] font-semibold text-zinc-400 hover:text-white"
          >
            Guest
          </button>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('discover')}
          aria-label="Search live"
          className="w-8 h-8 flex items-center justify-center text-zinc-200 hover:text-white"
        >
          <Search className="w-4 h-4" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-3.5 pb-4 space-y-3 no-scrollbar">
        {/* Featured VidMate LIVE Silk Banner */}
        <div
          onClick={() => onNavigate('pk')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('pk')}
          className="relative h-28 rounded-2xl overflow-hidden border border-[#ff3a4a]/60 shadow-[0_0_24px_rgba(229,9,20,0.3)] flex items-center justify-center cursor-pointer"
        >
          <SilkBackdrop variant="banner" />
          <div className="relative z-10 scale-[0.72]">
            <VidMateLogo size="sm" showLiveBadge />
          </div>
          <span className="absolute bottom-2 right-2.5 px-2 py-0.5 rounded-full bg-black/65 border border-[#F5B82E]/50 text-[9px] font-bold text-[#FFE07D]">
            Tap for PK Arena
          </span>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {(['All', 'Popular', 'PK', 'Audio', 'Battle'] as const).map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
                  active
                    ? 'vm-gloss-red text-white'
                    : 'vm-gloss-dark-btn text-zinc-300 hover:text-white'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* 2-Column Live Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          {visibleStreams.map((stream) => (
            <button
              key={stream.id}
              type="button"
              onClick={() =>
                stream.isPk ? onNavigate('pk') : setActiveLiveStream(stream)
              }
              className="relative aspect-[3/3.6] rounded-2xl overflow-hidden border border-[#ff3a4a]/50 shadow-[0_0_16px_rgba(229,9,20,0.2)] group text-left"
            >
              <img
                src={stream.thumbnail}
                alt={stream.hostName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/85" />

              {/* Top-left LIVE + Viewer Count */}
              <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                <span className="px-1.5 py-0.5 rounded bg-[#E50914] text-[9px] font-extrabold text-white tracking-wider">
                  LIVE
                </span>
                <span className="px-1.5 py-0.5 rounded-full bg-black/65 text-[10px] font-semibold text-white flex items-center gap-1 font-mono-num">
                  <Flame className="w-2.5 h-2.5 text-[#FF3847]" />
                  {stream.viewers}
                </span>
              </div>

              {/* Bottom Host Name */}
              <div className="absolute bottom-2 left-2 right-2 flex items-center gap-1.5">
                <img
                  src={stream.avatar}
                  alt={stream.hostName}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-full object-cover border border-[#F5B82E]"
                />
                <span className="text-xs font-bold text-white truncate drop-shadow">
                  {stream.hostName}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const GuestLiveScreen: React.FC<{
  onNavigate: (screen: ScreenId) => void;
  onOpenGift?: () => void;
}> = ({ onNavigate }) => {
  const [joinedSeat, setJoinedSeat] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [chatMsg, setChatMsg] = useState('');
  const [messages, setMessages] = useState([
    { id: 'gm1', user: 'Ali_Raj', text: 'Great vibes in Guest Live! 🔥' },
    { id: 'gm2', user: 'Mehak 💕', text: 'Welcome to the stage everyone!' },
  ]);

  const seats = [
    { id: 1, name: 'Ali_Raj', avatar: PORTRAITS.ali, speaking: true },
    { id: 2, name: 'Mehak 💕', avatar: PORTRAITS.mehak, speaking: false },
    { id: 3, name: 'Zain', avatar: PORTRAITS.zain, speaking: true },
    {
      id: 4,
      name: joinedSeat ? 'You (Sania)' : 'Join Seat',
      avatar: joinedSeat ? PORTRAITS.sania : '',
      speaking: joinedSeat && micOn,
      isOpen: !joinedSeat,
    },
  ];

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatMsg.trim()) return;
    setMessages((prev) => [
      ...prev,
      { id: `gm-${Date.now()}`, user: 'You', text: chatMsg.trim() },
    ]);
    setChatMsg('');
  };

  return (
    <div className="flex-1 flex flex-col bg-[#060204] overflow-hidden">
      {/* Top Switcher */}
      <header className="px-4 pt-3 pb-2 flex items-center justify-between border-b border-[#ff3a4a]/25">
        <button
          type="button"
          onClick={() => onNavigate('live')}
          className="w-8 h-8 flex items-center justify-center text-zinc-300 hover:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => onNavigate('live')}
            className="pb-1 text-[13px] font-semibold text-zinc-400 hover:text-white"
          >
            Live
          </button>
          <button
            type="button"
            onClick={() => onNavigate('rooms')}
            className="pb-1 text-[13px] font-semibold text-zinc-400 hover:text-white"
          >
            Rooms
          </button>
          <button
            type="button"
            onClick={() => onNavigate('guest')}
            className="relative pb-1 text-[13px] font-bold text-white"
          >
            Guest
            <span className="absolute left-1/2 -translate-x-1/2 -bottom-0.5 w-8 h-[2.5px] rounded-full bg-[#FF2436] shadow-[0_0_8px_#FF2436]" />
          </button>
        </div>

        <span className="px-2 py-0.5 rounded-full bg-[#E50914]/20 border border-[#FF3847]/50 text-[10px] font-bold text-white font-mono-num">
          9.4K
        </span>
      </header>

      <div className="flex-1 overflow-y-auto px-3.5 py-3 flex flex-col gap-3 no-scrollbar">
        {/* Main Host Video Box */}
        <div className="relative h-44 rounded-2xl overflow-hidden border border-[#ff3a4a]/60 shadow-[0_0_20px_rgba(229,9,20,0.28)]">
          <img
            src={PORTRAITS.ayesha}
            alt="Host Ayesha"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover scale-[1.18] object-[50%_30%]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40" />
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/65 border border-[#F5B82E]/60">
            <span className="w-2 h-2 rounded-full bg-[#FF2436]" />
            <span className="text-[11px] font-bold text-white">HOST · Ayesha Khan</span>
            <VerifiedBadge className="w-3 h-3" />
          </div>
          <button
            type="button"
            onClick={() => setJoinedSeat(!joinedSeat)}
            className={`absolute bottom-2.5 right-2.5 px-3.5 py-1.5 rounded-full text-[11px] font-bold ${
              joinedSeat ? 'vm-gloss-dark-btn text-white' : 'vm-gloss-red text-white'
            }`}
          >
            {joinedSeat ? 'Leave Seat' : '+ Request Guest Seat'}
          </button>
        </div>

        {/* 4 Guest Seats Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          {seats.map((seat) => (
            <button
              key={seat.id}
              type="button"
              onClick={() => seat.id === 4 && setJoinedSeat(!joinedSeat)}
              className={`relative h-24 rounded-2xl overflow-hidden flex flex-col items-center justify-center transition-all ${
                seat.isOpen
                  ? 'vm-card border-dashed border-[#F5B82E]/55 hover:brightness-110'
                  : 'border border-[#ff3a4a]/50 bg-black'
              }`}
            >
              {seat.avatar ? (
                <>
                  <img
                    src={seat.avatar}
                    alt={seat.name}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover ${
                      seat.id === 4 && !camOn ? 'opacity-25 blur-sm' : ''
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
                  <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-white truncate">
                      {seat.name}
                    </span>
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center ${
                        seat.speaking ? 'bg-[#E50914]' : 'bg-black/70'
                      }`}
                    >
                      <Mic className="w-3 h-3 text-white" />
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center gap-1">
                  <div className="w-9 h-9 rounded-full vm-gloss-red flex items-center justify-center">
                    <Plus className="w-4 h-4 text-white" />
                  </div>
                  <span className="text-[11px] font-semibold text-[#FFE07D]">
                    Tap to Join Guest
                  </span>
                </div>
              )}
            </button>
          ))}
        </div>

        {/* Live Guest Chat */}
        <div className="flex-1 min-h-[80px] vm-card rounded-2xl p-2.5 space-y-1.5 overflow-y-auto no-scrollbar">
          {messages.map((m) => (
            <div key={m.id} className="text-[11px]">
              <span className="font-bold text-[#F5B82E]">{m.user}: </span>
              <span className="text-zinc-200">{m.text}</span>
            </div>
          ))}
        </div>

        {/* Guest Controls & Chat Input */}
        <form onSubmit={handleSend} className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMicOn(!micOn)}
            aria-label="Toggle microphone"
            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
              micOn ? 'vm-gloss-dark-btn text-white' : 'bg-zinc-800 text-zinc-400'
            }`}
          >
            {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setCamOn(!camOn)}
            aria-label="Toggle camera"
            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
              camOn ? 'vm-gloss-dark-btn text-white' : 'bg-zinc-800 text-zinc-400'
            }`}
          >
            {camOn ? <VideoIcon className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
          </button>
          <input
            type="text"
            value={chatMsg}
            onChange={(e) => setChatMsg(e.target.value)}
            placeholder="Say hi to the host..."
            className="flex-1 h-9 rounded-full vm-input px-3.5 text-xs text-white placeholder:text-zinc-500"
          />
          <button
            type="submit"
            className="w-9 h-9 rounded-full vm-gloss-red flex items-center justify-center text-white shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
};

export const RoomsScreen: React.FC<{
  coins: number;
  onSpendCoins: (gift: GiftItem, count?: number) => boolean;
  onNavigate: (screen: ScreenId) => void;
}> = ({ coins, onSpendCoins, onNavigate }) => {
  const [tab, setTab] = useState<'Popular' | 'Party' | 'Chat' | 'PK'>('Popular');
  const [activeRoom, setActiveRoom] = useState<RoomItem | null>(null);

  const rooms =
    tab === 'Popular' ? ROOMS_DATA : ROOMS_DATA.filter((r) => r.category === tab);
  const visibleRooms = rooms.length > 0 ? rooms : ROOMS_DATA;

  if (activeRoom) {
    return (
      <RoomInteriorView
        room={activeRoom}
        coins={coins}
        onExit={() => setActiveRoom(null)}
        onSpendCoins={(g) => onSpendCoins(g, 1)}
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-[#060204] overflow-hidden">
      {/* Header matching reference: < Rooms Bell */}
      <header className="px-4 pt-3 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('live')}
          aria-label="Back to Live"
          className="w-8 h-8 flex items-center justify-center text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-display font-bold text-white">Rooms</h1>
        <button
          type="button"
          onClick={() => onNavigate('notifications')}
          aria-label="Notifications"
          className="w-8 h-8 flex items-center justify-center text-zinc-200 hover:text-white"
        >
          <Bell className="w-4 h-4" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-3.5 no-scrollbar">
        {/* Category Pills: Popular | Party | Chat | PK */}
        <div className="grid grid-cols-4 gap-2 pt-1">
          {(['Popular', 'Party', 'Chat', 'PK'] as const).map((item) => {
            const active = tab === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setTab(item)}
                className={`h-8 rounded-full text-xs font-semibold transition-all ${
                  active
                    ? 'vm-gloss-red text-white'
                    : 'vm-gloss-dark-btn text-zinc-300 hover:text-white'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        {/* Ornate Room Cards */}
        <div className="space-y-3">
          {visibleRooms.map((room) => (
            <button
              key={room.id}
              type="button"
              onClick={() => setActiveRoom(room)}
              className="w-full vm-card rounded-2xl p-3 flex items-center gap-3 text-left hover:brightness-110 transition-all"
            >
              <RoomEmblemIcon emblem={room.emblem} />

              <div className="flex-1 min-w-0">
                <div className="text-[14px] font-bold text-white truncate">{room.title}</div>
                <div className="mt-1 flex items-center gap-2 text-xs text-zinc-300 font-mono-num">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-zinc-400" />
                    {room.members}
                  </span>
                  <span className="text-zinc-600">|</span>
                  <span className="inline-flex items-center gap-1 text-[#FF4657] font-semibold font-sans">
                    <Flame className="w-3.5 h-3.5 fill-[#FF4657]" />
                    Live
                  </span>
                </div>
              </div>

              <ChevronRight className="w-5 h-5 text-zinc-400 shrink-0" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

interface PkBattleProps {
  coins: number;
  onSendGift: (gift: GiftItem) => boolean;
  onNavigate: (screen: ScreenId) => void;
}

export const PkBattleScreen: React.FC<PkBattleProps> = ({
  coins,
  onSendGift,
  onNavigate,
}) => {
  const [followingHost, setFollowingHost] = useState(false);
  const [redScore, setRedScore] = useState(52790);
  const [blueScore] = useState(48620);
  const [secondsLeft, setSecondsLeft] = useState(156); // 02:36
  const [chatList, setChatList] = useState<ChatMessage[]>(INITIAL_PK_CHAT);
  const [msgInput, setMsgInput] = useState('');
  const [showGiftDrawer, setShowGiftDrawer] = useState(false);
  const [activeFloatGift, setActiveFloatGift] = useState<{
    gift: GiftItem;
    key: number;
  } | null>({ gift: STORE_GIFTS[0], key: 1 });

  useEffect(() => {
    const t = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 156));
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const redPct = Math.round((redScore / (redScore + blueScore)) * 100);

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgInput.trim()) return;
    setChatList((prev) => [
      ...prev.slice(-5),
      { id: `pkc-${Date.now()}`, user: 'You', text: msgInput.trim() },
    ]);
    setMsgInput('');
  };

  const handleTriggerGift = (gift: GiftItem) => {
    const ok = onSendGift(gift);
    if (!ok) {
      onNavigate('wallet');
      return;
    }
    setRedScore((s) => s + gift.price);
    setActiveFloatGift({ gift, key: Date.now() });
    setChatList((prev) => [
      ...prev.slice(-5),
      {
        id: `pkg-${Date.now()}`,
        user: 'You',
        text: gift.effectLabel,
        isGift: true,
      },
    ]);
    setShowGiftDrawer(false);
  };

  const viewerAvatars = [
    PORTRAITS.ali,
    PORTRAITS.mehak,
    PORTRAITS.zain,
    PORTRAITS.ayesha,
    PORTRAITS.opponent,
    PORTRAITS.sania,
  ];

  return (
    <div className="relative flex-1 flex flex-col bg-[#060204] overflow-hidden">
      {/* Top Host Header */}
      <header className="px-3 pt-2.5 pb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('live')}
            aria-label="Back to Live"
            className="text-zinc-300 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <img
            src={PORTRAITS.sania}
            alt="Sania"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-full object-cover border border-[#F5B82E]"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <span className="text-xs font-bold text-white truncate">Sania</span>
              <VerifiedBadge className="w-3 h-3" />
            </div>
            <div className="text-[9px] text-zinc-400 font-mono-num">ID: 7965432</div>
          </div>
          <button
            type="button"
            onClick={() => setFollowingHost(!followingHost)}
            className={`px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap ${
              followingHost ? 'vm-gloss-dark-btn text-white' : 'vm-gloss-red text-white'
            }`}
          >
            {followingHost ? (
              <span className="inline-flex items-center gap-0.5">
                <Check className="w-2.5 h-2.5" /> Following
              </span>
            ) : (
              '+ Follow'
            )}
          </button>
        </div>

        <div className="flex items-center gap-1 text-[11px] font-bold text-white font-mono-num shrink-0">
          <Users className="w-3.5 h-3.5 text-zinc-300" />
          <span>12.4K</span>
        </div>
      </header>

      {/* VIP / Viewer Avatar Strip */}
      <div className="px-3 pb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {viewerAvatars.map((src, i) => (
          <div
            key={i}
            className="w-6 h-6 rounded-full p-[1px] bg-gradient-to-tr from-[#E50914] to-[#F5B82E] shrink-0"
          >
            <img
              src={src}
              alt="Viewer"
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-cover"
            />
          </div>
        ))}
      </div>

      {/* Red vs Blue PK Battle Stage */}
      <div className="relative mx-2 rounded-2xl overflow-hidden border border-[#ff3a4a]/50 shadow-[0_0_24px_rgba(229,9,20,0.28)]">
        {/* Top Score Progress Bar */}
        <div className="relative h-6 bg-[#0f172a] flex items-center overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#ff2436] to-[#b91c1c] transition-all duration-500 flex items-center pl-2"
            style={{ width: `${redPct}%` }}
          >
            <span className="text-[11px] font-extrabold text-white font-mono-num">
              {redScore}
            </span>
          </div>
          <div className="flex-1 h-full bg-gradient-to-l from-[#2563eb] to-[#1d4ed8] flex items-center justify-end pr-2">
            <span className="text-[11px] font-extrabold text-white font-mono-num">
              {blueScore}
            </span>
          </div>

          {/* Center PK Emblem */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-2.5 py-0.5 rounded-md bg-gradient-to-r from-[#E50914] via-[#F5B82E] to-[#2563EB] border border-white/80 shadow-[0_0_12px_rgba(255,255,255,0.65)]">
            <span className="font-display font-black italic text-xs text-white tracking-wider">
              PK
            </span>
          </div>
        </div>

        {/* Split Streamer Portraits */}
        <div className="grid grid-cols-2 h-56 relative">
          <div className="relative overflow-hidden border-r border-[#ff3a4a]/60">
            <img
              src={PORTRAITS.sania}
              alt="Sania Red Team"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 ring-inset ring-2 ring-[#ff2436]/55 pointer-events-none" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent pointer-events-none" />
            <span className="absolute bottom-2 left-2.5 text-sm font-black text-white drop-shadow font-mono-num">
              {redScore}
            </span>
          </div>

          <div className="relative overflow-hidden border-l border-[#3b82f6]/60">
            <img
              src={PORTRAITS.opponent}
              alt="Zara Blue Team"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 ring-inset ring-2 ring-[#3b82f6]/55 pointer-events-none" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent pointer-events-none" />
            <span className="absolute bottom-2 right-2.5 text-sm font-black text-white drop-shadow font-mono-num">
              {blueScore}
            </span>
          </div>

          {/* Center Countdown Timer Pill */}
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-black/80 border border-[#F5B82E]/70 text-xs font-bold text-white font-mono-num shadow-[0_0_10px_rgba(0,0,0,0.9)]">
            {mins}:{secs}
          </div>
        </div>
      </div>

      {/* Live Chat & Floating Gift Stage */}
      <div className="relative flex-1 px-3 py-2.5 flex flex-col justify-end overflow-hidden">
        {/* Floating Animated Gift Display */}
        {activeFloatGift && (
          <div
            key={activeFloatGift.key}
            className="absolute right-4 bottom-12 z-10 flex flex-col items-center pointer-events-none animate-vm-float-gift"
          >
            <div className="w-20 h-20 drop-shadow-[0_0_24px_rgba(255,36,54,0.8)]">
              <GiftArtwork id={activeFloatGift.gift.art} className="w-full h-full" />
            </div>
            <span className="px-2 py-0.5 rounded-full bg-black/75 border border-[#F5B82E]/60 text-[10px] font-bold text-[#FFE07D]">
              {activeFloatGift.gift.name}
            </span>
          </div>
        )}

        <div className="space-y-1.5 pr-20 overflow-y-auto no-scrollbar">
          {chatList.map((msg) => (
            <div key={msg.id} className="flex items-start gap-2 text-xs">
              <div className="w-5 h-5 rounded-full bg-[#E50914]/35 border border-[#FF4657]/50 flex items-center justify-center text-[9px] font-bold shrink-0 mt-0.5">
                {msg.user[0]}
              </div>
              <div className="leading-snug">
                <span className="font-bold text-[#60A5FA] mr-1">{msg.user}</span>
                {msg.badge && (
                  <span className="mr-1 px-1 py-0.2 rounded bg-[#F5B82E]/20 text-[#F5B82E] text-[9px] font-bold">
                    {msg.badge}
                  </span>
                )}
                <span className={msg.isGift ? 'text-[#FFE07D] font-semibold' : 'text-zinc-200'}>
                  {msg.text}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Message & Gift Controls */}
      <form
        onSubmit={handleSendChat}
        className="px-3 pb-2.5 pt-1 flex items-center gap-2 relative z-20"
      >
        <input
          type="text"
          value={msgInput}
          onChange={(e) => setMsgInput(e.target.value)}
          placeholder="Type a message..."
          className="flex-1 h-9 rounded-full vm-input px-4 text-xs text-white placeholder:text-zinc-400"
        />
        <button
          type="button"
          onClick={() => setShowGiftDrawer(true)}
          aria-label="Send Gift"
          className="w-9 h-9 rounded-full vm-gloss-red flex items-center justify-center text-white shrink-0"
        >
          <Gift className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => handleTriggerGift(STORE_GIFTS[0])}
          aria-label="Quick Star Rose"
          className="w-9 h-9 rounded-full vm-gloss-gold flex items-center justify-center shrink-0"
        >
          <Star className="w-4 h-4 fill-current" />
        </button>
      </form>

      {/* Quick Gift Picker Drawer */}
      {showGiftDrawer && (
        <div className="absolute inset-0 z-40 bg-black/65 backdrop-blur-sm flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110408] border-t border-[#ff3a4a]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white">Send Battle Gift</span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#F5B82E] font-mono-num">
                  <CoinIcon className="w-4 h-4" />
                  {coins.toLocaleString()}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowGiftDrawer(false)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {STORE_GIFTS.slice(0, 4).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleTriggerGift(g)}
                  className="vm-card rounded-xl p-2 flex flex-col items-center gap-1 hover:brightness-125"
                >
                  <GiftArtwork id={g.art} className="w-10 h-10" />
                  <span className="text-[10px] font-semibold text-white truncate w-full text-center">
                    {g.name}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#F5B82E] font-mono-num">
                    <CoinIcon className="w-3 h-3" />
                    {g.price}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
