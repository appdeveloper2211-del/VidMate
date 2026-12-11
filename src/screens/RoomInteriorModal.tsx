import React, { useState } from 'react';
import {
  ArrowLeft,
  Share2,
  MoreHorizontal,
  Copy,
  Check,
  Lock,
  Unlock,
  Flame,
  Plus,
  Mic,
  MicOff,
  Smile,
  Gift,
  Send,
  Shield,
  Users,
  Music2,
  Play,
  Pause,
  Square,
  Volume2,
  Trash2,
  UserPlus,
  UserMinus,
  Ban,
  Crown,
  Sliders,
  AlertTriangle,
  X,
  Trophy,
  Dice5,
  Radio,
} from 'lucide-react';
import {
  GiftItem,
  RoomCategoryType,
  RoomItem,
  RoomMember,
  RoomMessage,
  RoomRole,
  RoomSeat,
  ScreenId,
} from '../types';
import {
  INITIAL_ROOM_MEMBERS,
  INITIAL_ROOM_MESSAGES,
  INITIAL_ROOM_SEATS,
  PORTRAITS,
  STORE_GIFTS,
} from '../data/mockData';
import {
  CrownIcon,
  GiftArtwork,
  RoomEmblemIcon,
  VerifiedBadge,
  VidMateLogo,
} from '../components/VidMateBrand';
import {
  createBackendSession,
  dispatchRoomControl,
  SystemRole,
} from '../services/permissionsApi';

interface RoomInteriorProps {
  room: RoomItem;
  coins: number;
  onExit: () => void;
  onSpendCoins: (gift: GiftItem) => boolean;
  onNavigate: (screen: ScreenId) => void;
}

export const RoomInteriorView: React.FC<RoomInteriorProps> = ({
  room: initialRoom,
  coins,
  onExit,
  onSpendCoins,
  onNavigate,
}) => {
  const [room, setRoom] = useState<RoomItem>(initialRoom);
  const [currentUserRole, setCurrentUserRole] = useState<RoomRole>('host');
  const [userLevel] = useState<number>(100);
  const [isFollowing, setIsFollowing] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const [seats, setSeats] = useState<RoomSeat[]>(INITIAL_ROOM_SEATS);
  const [members, setMembers] = useState<RoomMember[]>(INITIAL_ROOM_MEMBERS);
  const [seatRequests, setSeatRequests] = useState<RoomMember[]>([
    {
      id: 'req-1',
      name: 'Guest_7865',
      avatar: PORTRAITS.ayesha,
      level: 18,
      vipLevel: 1,
      role: 'guest',
      muted: false,
    },
  ]);

  const [messages, setMessages] = useState<RoomMessage[]>(INITIAL_ROOM_MESSAGES);
  const [chatDraft, setChatDraft] = useState('');
  const [myMicMuted, setMyMicMuted] = useState(false);

  // Overlays & Menus
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showHostControl, setShowHostControl] = useState(false);
  const [hostTab, setHostTab] = useState<
    'members' | 'seats' | 'mics' | 'room' | 'music' | 'safety'
  >('members');
  const [showGiftModal, setShowGiftModal] = useState(false);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [showMusicBar, setShowMusicBar] = useState(false);
  const [activeModeChip, setActiveModeChip] = useState<
    'Music' | 'Chat' | 'Party' | 'PK' | 'Gifts'
  >('Party');
  const [floatingGift, setFloatingGift] = useState<{
    gift: GiftItem;
    sender: string;
    key: number;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Music & Party State
  const [musicQueue, setMusicQueue] = useState<
    { id: string; title: string; source: 'Gallery' | 'YouTube' }[]
  >([
    { id: 'trk-1', title: 'Midnight Velvet (VIP Mix)', source: 'Gallery' },
    { id: 'trk-2', title: 'Royal Crimson Beats', source: 'YouTube' },
  ]);
  const [currentTrackIdx, setCurrentTrackIdx] = useState(0);
  const [isPlayingMusic, setIsPlayingMusic] = useState(false);
  const [musicVolume, setMusicVolume] = useState(72);
  const [ytLinkInput, setYtLinkInput] = useState('');
  const [djAllowed, setDjAllowed] = useState(true);
  const [partyGameResult, setPartyGameResult] = useState<string | null>(null);

  // Room Edit Drafts
  const [roomPasswordInput, setRoomPasswordInput] = useState(room.password || '');
  const [roomCoverTheme, setRoomCoverTheme] = useState<
    'Royal Violet' | 'Crimson Stage' | 'Golden VIP'
  >('Royal Violet');

  const isAuthorized =
    currentUserRole === 'host' ||
    currentUserRole === 'admin' ||
    currentUserRole === 'co-host' ||
    currentUserRole === 'moderator';

  const toSystemRole = (r: RoomRole): SystemRole => {
    if (r === 'host' || r === 'admin') return 'HOST';
    if (r === 'co-host') return 'CO_HOST';
    if (r === 'moderator') return 'MODERATOR';
    return 'GUEST';
  };

  const handleSwitchRole = async (nextRole: RoomRole) => {
    setCurrentUserRole(nextRole);
    try {
      await createBackendSession({
        userId: nextRole === 'host' || nextRole === 'admin' ? '10293847' : `rm-${nextRole}`,
        username: nextRole === 'host' ? 'Sania Khan' : `Room ${nextRole}`,
        role: toSystemRole(nextRole),
        coHostGrants: {
          canManageMics: nextRole === 'co-host',
          canManageGuests: nextRole === 'co-host',
          canModerateChat: nextRole === 'co-host',
          canEditTitle: false,
        },
        guestApproved: nextRole !== 'guest',
      });
      notify(`Role active: ${nextRole.toUpperCase()}`);
    } catch {
      notify('Session role updated locally');
    }
  };

  const verifyRoomControl = async (
    action: string,
    payload: Record<string, unknown> = {}
  ): Promise<boolean> => {
    const res = await dispatchRoomControl(room.id, action, payload);
    if (!res.ok) {
      notify(res.error || `Permission denied (${res.status})`);
      return false;
    }
    return true;
  };

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2000);
  };

  const pushSystemMsg = (text: string) => {
    setMessages((prev) => [
      ...prev.slice(-18),
      { id: `sys-${Date.now()}`, user: 'System', text, type: 'system' },
    ]);
  };

  const handleCopyRoomId = () => {
    navigator.clipboard?.writeText(room.roomCode).catch(() => {});
    setCopiedId(true);
    notify(`Copied Room ID: ${room.roomCode}`);
    setTimeout(() => setCopiedId(false), 1500);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!room.chatEnabled && !isAuthorized) {
      notify('Chat is currently disabled by Host');
      return;
    }
    if (!chatDraft.trim()) return;
    setMessages((prev) => [
      ...prev.slice(-18),
      {
        id: `rm-${Date.now()}`,
        user: currentUserRole === 'host' ? 'Sania Khan' : 'You',
        badge: currentUserRole === 'host' ? '👑' : '💜',
        text: chatDraft.trim(),
        type: 'chat',
      },
    ]);
    setChatDraft('');
  };

  const handleSendEmoji = (emoji: string) => {
    if (!room.chatEnabled && !isAuthorized) {
      notify('Chat is disabled');
      return;
    }
    setMessages((prev) => [
      ...prev.slice(-18),
      {
        id: `em-${Date.now()}`,
        user: 'Sania Khan',
        badge: '✨',
        text: emoji,
        type: 'chat',
      },
    ]);
  };

  const handleSendRoomGift = (gift: GiftItem) => {
    if (!room.giftsEnabled) {
      notify('Gifts are disabled in this room');
      return;
    }
    const ok = onSpendCoins(gift);
    if (!ok) {
      notify('Not enough coins — opening Wallet');
      setShowGiftModal(false);
      setTimeout(() => onNavigate('wallet'), 700);
      return;
    }
    setFloatingGift({ gift, sender: 'Sania Khan', key: Date.now() });
    setMessages((prev) => [
      ...prev.slice(-18),
      {
        id: `gf-${Date.now()}`,
        user: 'Sania Khan',
        badge: '🎁',
        text: gift.effectLabel,
        type: 'gift',
      },
    ]);
    setShowGiftModal(false);
  };

  const handleSeatClick = async (seat: RoomSeat) => {
    if (seat.locked) {
      if (isAuthorized) {
        const ok = await verifyRoomControl('manage_seat', { seatNumber: seat.seatNumber });
        if (!ok) return;
        setSeats((prev) =>
          prev.map((s) =>
            s.seatNumber === seat.seatNumber ? { ...s, locked: false } : s
          )
        );
        notify(`Seat #${seat.seatNumber} unlocked`);
      } else if (userLevel >= seat.minLevel) {
        notify(`Seat #${seat.seatNumber} requires Host unlock`);
      } else {
        notify(`Requires Lv.${seat.minLevel} to join this seat`);
      }
      return;
    }

    if (!seat.occupantId) {
      if (!room.seatRequestsEnabled && !isAuthorized) {
        notify('Seat requests are disabled by Host');
        return;
      }
      if (seat.vipOnly && !isAuthorized) {
        notify('This seat is VIP-only');
        return;
      }
      if (isAuthorized) {
        const ok = await verifyRoomControl('manage_seat', { seatNumber: seat.seatNumber });
        if (!ok) return;
        setSeats((prev) =>
          prev.map((s) =>
            s.seatNumber === seat.seatNumber
              ? {
                  ...s,
                  occupantId: 'guest-you',
                  occupantName: 'Invited Guest',
                  occupantAvatar: PORTRAITS.ayesha,
                  occupantLevel: 24,
                  vipLevel: 2,
                }
              : s
          )
        );
        pushSystemMsg(`Guest joined Seat #${seat.seatNumber}`);
      } else {
        await verifyRoomControl('request_seat', { seatNumber: seat.seatNumber });
        notify('Seat request sent to Host!');
      }
    } else if (isAuthorized && seat.seatNumber !== 1) {
      setShowHostControl(true);
      setHostTab('seats');
    }
  };

  // Host Control Actions
  const acceptSeatRequest = async (req: RoomMember) => {
    if (!isAuthorized) return;
    const ok = await verifyRoomControl('manage_seat', { targetUserId: req.id });
    if (!ok) return;
    const freeSeat = seats.find((s) => !s.occupantId && !s.locked);
    if (!freeSeat) {
      notify('No unlocked empty seats available');
      return;
    }
    setSeats((prev) =>
      prev.map((s) =>
        s.seatNumber === freeSeat.seatNumber
          ? {
              ...s,
              occupantId: req.id,
              occupantName: req.name,
              occupantAvatar: req.avatar,
              occupantLevel: req.level,
              vipLevel: req.vipLevel,
              muted: false,
            }
          : s
      )
    );
    setSeatRequests((prev) => prev.filter((r) => r.id !== req.id));
    pushSystemMsg(`${req.name} accepted onto Seat #${freeSeat.seatNumber}`);
  };

  const promoteMember = async (memberId: string, role: RoomRole) => {
    if (currentUserRole !== 'host' && currentUserRole !== 'admin') {
      notify('Only Host/Admin can promote roles');
      return;
    }
    const ok = await verifyRoomControl('promote_member', { memberId, role });
    if (!ok) return;
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, role } : m))
    );
    setSeats((prev) =>
      prev.map((s) =>
        s.occupantId === memberId
          ? {
              ...s,
              roleLabel:
                role === 'co-host'
                  ? 'Co-Host'
                  : role === 'admin'
                  ? 'Admin'
                  : undefined,
            }
          : s
      )
    );
    notify(`Updated role to ${role}`);
  };

  const toggleMuteMember = async (memberId: string) => {
    if (!isAuthorized) return;
    const ok = await verifyRoomControl('mute_mic', { memberId });
    if (!ok) return;
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, muted: !m.muted } : m))
    );
    setSeats((prev) =>
      prev.map((s) =>
        s.occupantId === memberId ? { ...s, muted: !s.muted } : s
      )
    );
  };

  const kickOrBanMember = async (memberId: string, ban: boolean) => {
    if (!isAuthorized) return;
    const target = members.find((m) => m.id === memberId);
    if (!target || target.role === 'host') return;
    const ok = await verifyRoomControl('moderate', { memberId, ban });
    if (!ok) return;
    setSeats((prev) =>
      prev.map((s) =>
        s.occupantId === memberId
          ? {
              ...s,
              occupantId: undefined,
              occupantName: undefined,
              occupantAvatar: undefined,
              roleLabel: undefined,
            }
          : s
      )
    );
    if (ban) {
      setMembers((prev) =>
        prev.map((m) => (m.id === memberId ? { ...m, banned: true } : m))
      );
      pushSystemMsg(`${target.name} was banned from the room`);
    } else {
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      pushSystemMsg(`${target.name} was removed from the room`);
    }
  };

  const unbanMember = async (memberId: string) => {
    if (!isAuthorized) return;
    const ok = await verifyRoomControl('moderate', { memberId, ban: false });
    if (!ok) return;
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, banned: false } : m))
    );
    notify('User unbanned');
  };

  const muteAllMics = async (mute: boolean) => {
    if (!isAuthorized) return;
    const ok = await verifyRoomControl('mute_mic', { muteAll: mute });
    if (!ok) return;
    setSeats((prev) =>
      prev.map((s) => (s.seatNumber === 1 ? s : { ...s, muted: mute }))
    );
    setMembers((prev) =>
      prev.map((m) => (m.role === 'host' ? m : { ...m, muted: mute }))
    );
    pushSystemMsg(mute ? 'Host muted all guest mics' : 'Host unmuted all mics');
  };

  const handleGalleryAudioPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMusicQueue((prev) => [
      ...prev,
      { id: `trk-${Date.now()}`, title: file.name.replace(/\.[^/.]+$/, ''), source: 'Gallery' },
    ]);
    setIsPlayingMusic(true);
    setShowMusicBar(true);
    notify(`Added "${file.name}" to queue`);
  };

  const handleAddYtMusic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ytLinkInput.trim()) return;
    const isYt =
      ytLinkInput.includes('youtube.com') || ytLinkInput.includes('youtu.be');
    if (!isYt) {
      notify('Paste a valid YouTube music link');
      return;
    }
    setMusicQueue((prev) => [
      ...prev,
      { id: `yt-${Date.now()}`, title: 'YouTube Party Track', source: 'YouTube' },
    ]);
    setYtLinkInput('');
    setIsPlayingMusic(true);
    setShowMusicBar(true);
    notify('YouTube track queued');
  };

  const stageBgClass =
    roomCoverTheme === 'Crimson Stage'
      ? 'from-[#3f040b] via-[#170206] to-[#070204]'
      : roomCoverTheme === 'Golden VIP'
      ? 'from-[#362003] via-[#160a02] to-[#060204]'
      : 'from-[#28073d] via-[#15041e] to-[#070205]';

  const topSeats = seats.slice(0, 3); // Co-Host, Host, Admin
  const midSeats = seats.slice(3, 7); // 4 Guests
  const lowSeats = seats.slice(7, 11); // Lv.10, Lv.30, Lv.50, + Invite

  return (
    <div
      className={`relative flex-1 flex flex-col bg-gradient-to-b ${stageBgClass} overflow-hidden select-none`}
    >
      {/* Ornate Theatre Curtain Glow */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 34%, rgba(168,85,247,0.22), transparent 52%), radial-gradient(circle at 0% 25%, rgba(229,9,20,0.3), transparent 36%), radial-gradient(circle at 100% 25%, rgba(229,9,20,0.3), transparent 36%)',
        }}
      />

      {/* TOP HEADER: < VidMate LIVE Share More */}
      <header className="relative z-20 px-3 pt-2 pb-1 flex items-center justify-between">
        <button
          type="button"
          onClick={onExit}
          aria-label="Back to Rooms"
          className="w-8 h-8 rounded-full bg-black/50 border border-white/15 flex items-center justify-center text-white"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="scale-[0.42] -my-8">
          <VidMateLogo size="xs" showLiveBadge />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => notify('Room invite link copied!')}
            aria-label="Share Room"
            className="w-8 h-8 rounded-full bg-black/50 border border-white/15 flex items-center justify-center text-white"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowMoreMenu(true)}
            aria-label="Room Management Menu"
            className="w-8 h-8 rounded-full bg-black/55 border border-[#F5B82E]/50 flex items-center justify-center text-[#FFE07D]"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ROOM IDENTITY BANNER */}
      <div className="relative z-20 px-3 pt-1 pb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <RoomEmblemIcon emblem={room.emblem} />
          <div className="min-w-0">
            <div className="text-[12px] font-display font-extrabold text-white truncate">
              {room.title}
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-zinc-300 mt-0.5">
              <button
                type="button"
                onClick={handleCopyRoomId}
                className="inline-flex items-center gap-1 hover:text-white font-mono-num"
              >
                <span>ID: {room.roomCode}</span>
                {copiedId ? (
                  <Check className="w-2.5 h-2.5 text-emerald-400" />
                ) : (
                  <Copy className="w-2.5 h-2.5 text-zinc-400" />
                )}
              </button>
              <span className="text-zinc-500">·</span>
              <span className="inline-flex items-center gap-0.5 text-zinc-200">
                <Lock className="w-2.5 h-2.5 text-[#F5B82E]" />
                {room.privacy}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowMembersModal(true)}
                className="inline-flex items-center gap-1 text-[10px] font-bold text-white"
              >
                <Flame className="w-3 h-3 text-[#FF3847] fill-[#FF3847]" />
                <span className="font-mono-num">{room.members} Online</span>
              </button>
              <button
                type="button"
                onClick={() => setIsFollowing(!isFollowing)}
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  isFollowing ? 'vm-gloss-dark-btn text-white' : 'vm-gloss-red text-white'
                }`}
              >
                {isFollowing ? 'Following' : '+ Follow'}
              </button>
            </div>
          </div>
        </div>

        {/* Ornate Lv.100 Winged Crown Badge */}
        <button
          type="button"
          onClick={() => {
            if (isAuthorized) setShowHostControl(true);
            else notify(`Room Type: ${room.roomType}`);
          }}
          className="shrink-0 flex flex-col items-center px-2 py-1 rounded-2xl bg-gradient-to-b from-[#3d0e4b] to-[#1a0424] border border-[#F5B82E]/70 shadow-[0_0_16px_rgba(245,184,46,0.35)]"
        >
          <CrownIcon className="w-9 h-5 -mb-0.5" />
          <span className="text-[10px] font-black text-[#FFE07D] font-mono-num">
            Lv.{room.hostLevel}
          </span>
          <span className="text-[8px] text-purple-200">{room.roomType}</span>
        </button>
      </div>

      {/* Room Notice Bar */}
      <div className="relative z-20 mx-3 mb-1.5 px-2.5 py-1 rounded-full bg-black/55 border border-purple-500/35 flex items-center justify-between gap-2 text-[10px]">
        <span className="text-purple-200 truncate">
          <strong className="text-[#FFE07D]">Notice:</strong> {room.announcement}
        </span>
        <span className="px-1.5 py-0.2 rounded bg-purple-700/60 text-[9px] font-bold text-white shrink-0">
          {currentUserRole.toUpperCase()}
        </span>
      </div>

      {/* Category & Mode Strip: Music | Chat | Party | PK | Gifts */}
      <div className="relative z-20 px-3 pb-1.5 grid grid-cols-5 gap-1.5">
        {(
          [
            { id: 'Music', label: '🎵 Music' },
            { id: 'Chat', label: '💬 Chat' },
            { id: 'Party', label: '🎉 Party' },
            { id: 'PK', label: '🏆 PK' },
            { id: 'Gifts', label: '🎁 Gifts' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setActiveModeChip(item.id);
              if (item.id === 'Music') setShowMusicBar((v) => !v);
              if (item.id === 'PK') onNavigate('pk');
              if (item.id === 'Gifts') setShowGiftModal(true);
              if (item.id === 'Party') {
                setPartyGameResult(
                  `Party Wheel: ${['Sing a Chorus 🎤', 'Send a Rose 🌹', 'Truth or Dare 🔥'][Math.floor(Math.random() * 3)]}`
                );
              }
            }}
            className={`py-1 rounded-full text-[10px] font-bold whitespace-nowrap transition-all ${
              activeModeChip === item.id
                ? 'vm-gloss-red text-white'
                : 'bg-black/60 border border-white/20 text-zinc-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Optional Music Player Strip */}
      {showMusicBar && (
        <div className="relative z-20 mx-3 mb-1.5 px-3 py-1.5 rounded-2xl bg-[#180526]/95 border border-purple-400/50 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Music2 className="w-3.5 h-3.5 text-[#FFE07D] shrink-0" />
            <span className="text-[10px] font-semibold text-white truncate">
              {musicQueue[currentTrackIdx]?.title || 'No track'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsPlayingMusic(!isPlayingMusic)}
              className="w-6 h-6 rounded-full vm-gloss-red flex items-center justify-center text-white"
            >
              {isPlayingMusic ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={() => setIsPlayingMusic(false)}
              className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-zinc-200"
            >
              <Square className="w-2.5 h-2.5" />
            </button>
          </div>
        </div>
      )}

      {partyGameResult && (
        <div className="relative z-20 mx-3 mb-1 px-3 py-1 rounded-full bg-purple-900/70 border border-[#F5B82E]/50 flex items-center justify-between text-[10px] text-[#FFE07D]">
          <span>{partyGameResult}</span>
          <button type="button" onClick={() => setPartyGameResult(null)}>
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* MULTI-TIER ORNATE STAGE SEATS (Co-Host + Elevated Host + Admin, 4 Middle, 4 Bottom) */}
      <div className="relative z-20 px-3 py-1 space-y-2">
        {/* Top Row: Co-Host | Host (Elevated Wings+Crown) | Admin */}
        <div className="grid grid-cols-3 items-end gap-2 pt-1">
          {[topSeats[0], topSeats[1], topSeats[2]].map((seat, idx) => {
            const isCenterHost = idx === 1;
            return (
              <button
                key={seat.seatNumber}
                type="button"
                onClick={() => handleSeatClick(seat)}
                className={`flex flex-col items-center relative ${
                  isCenterHost ? '-mt-1' : 'pb-0.5'
                }`}
              >
                <div className="relative">
                  {isCenterHost && (
                    <CrownIcon className="w-10 h-6 mx-auto -mb-2 relative z-10" />
                  )}
                  <div
                    className={`rounded-full p-[2.5px] ${
                      isCenterHost
                        ? 'w-16 h-16 bg-gradient-to-tr from-[#E879F9] via-[#FFE07D] to-[#FF2436] shadow-[0_0_24px_rgba(232,121,249,0.75)]'
                        : 'w-12 h-12 bg-gradient-to-tr from-[#F5B82E] via-[#A855F7] to-[#FF3847] shadow-[0_0_14px_rgba(245,184,46,0.45)]'
                    }`}
                  >
                    {seat.occupantAvatar ? (
                      <img
                        src={seat.occupantAvatar}
                        alt={seat.occupantName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full rounded-full bg-[#12041c] flex items-center justify-center">
                        <Plus className="w-4 h-4 text-zinc-300" />
                      </div>
                    )}
                  </div>

                  {/* Mic Status */}
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center border border-black ${
                      seat.muted ? 'bg-zinc-800 text-red-400' : 'bg-[#E50914] text-white'
                    }`}
                  >
                    {seat.muted ? <MicOff className="w-2.5 h-2.5" /> : <Mic className="w-2.5 h-2.5" />}
                  </span>
                </div>

                {/* Role Badge */}
                {seat.roleLabel && (
                  <span
                    className={`mt-1 px-2 py-0.2 rounded-full text-[8px] font-extrabold tracking-wide ${
                      isCenterHost
                        ? 'vm-gloss-gold'
                        : 'bg-purple-800/90 border border-purple-300/50 text-white'
                    }`}
                  >
                    {isCenterHost ? '👑 Host' : seat.roleLabel}
                  </span>
                )}
                <div className="flex items-center gap-0.5 mt-0.5">
                  <span className="text-[10px] font-bold text-white truncate max-w-[78px]">
                    {seat.occupantName || `Seat ${seat.seatNumber}`}
                  </span>
                  {isCenterHost && <VerifiedBadge className="w-2.5 h-2.5" />}
                </div>
              </button>
            );
          })}
        </div>

        {/* Middle Row: 4 Participant Seats */}
        <div className="grid grid-cols-4 gap-2">
          {midSeats.map((seat) => (
            <button
              key={seat.seatNumber}
              type="button"
              onClick={() => handleSeatClick(seat)}
              className="flex flex-col items-center"
            >
              <div className="relative">
                <div className="w-11 h-11 rounded-full p-[2px] bg-gradient-to-tr from-[#F5B82E] via-[#FF3847] to-[#A855F7]">
                  {seat.occupantAvatar ? (
                    <img
                      src={seat.occupantAvatar}
                      alt={seat.occupantName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full rounded-full bg-[#15041e] flex items-center justify-center">
                      <Plus className="w-3.5 h-3.5 text-purple-200" />
                    </div>
                  )}
                </div>
                {seat.occupantLevel && (
                  <span className="absolute -top-1 -left-1 px-1 rounded bg-purple-700 text-[7px] font-bold text-white border border-purple-300/50">
                    {seat.occupantLevel}
                  </span>
                )}
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center border border-black ${
                    seat.muted ? 'bg-zinc-900 text-red-400' : 'bg-[#E50914] text-white'
                  }`}
                >
                  {seat.muted ? <MicOff className="w-2.5 h-2.5" /> : <Mic className="w-2.5 h-2.5" />}
                </span>
              </div>
              <span className="mt-1 text-[9px] font-semibold text-zinc-200 truncate max-w-[66px]">
                {seat.occupantName || `Seat ${seat.seatNumber}`}
              </span>
            </button>
          ))}
        </div>

        {/* Bottom Row: Lv.10 | Lv.30 | Lv.50 | + Invite */}
        <div className="grid grid-cols-4 gap-2">
          {lowSeats.map((seat) => (
            <button
              key={seat.seatNumber}
              type="button"
              onClick={() => handleSeatClick(seat)}
              className="flex flex-col items-center"
            >
              <div
                className={`w-11 h-11 rounded-full flex items-center justify-center relative ${
                  seat.locked
                    ? 'bg-[#190524]/90 border-2 border-[#F5B82E]/75 shadow-[0_0_12px_rgba(245,184,46,0.28)]'
                    : 'bg-[#1b0526]/90 border-2 border-purple-400/75 shadow-[0_0_12px_rgba(168,85,247,0.35)]'
                }`}
              >
                {seat.occupantAvatar ? (
                  <img
                    src={seat.occupantAvatar}
                    alt={seat.occupantName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : seat.locked ? (
                  <Lock className="w-4 h-4 text-[#FFE07D]" />
                ) : (
                  <Plus className="w-5 h-5 text-white" />
                )}
              </div>
              <span className="mt-1 px-2 py-0.2 rounded-full bg-purple-900/70 border border-purple-400/40 text-[9px] font-bold text-white">
                {seat.occupantName
                  ? seat.occupantName
                  : seat.locked
                  ? `Lv.${seat.minLevel}`
                  : 'Invite'}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* LIVE CHAT + FLOATING ROOM GIFTS CHEST */}
      <div className="relative z-20 flex-1 px-3 py-1.5 flex items-end justify-between gap-2 min-h-0">
        <div className="flex-1 h-full overflow-y-auto space-y-1 pr-1 no-scrollbar">
          {messages.map((msg) => (
            <div key={msg.id} className="text-[11px] leading-snug">
              {msg.type === 'system' ? (
                <span className="text-zinc-400 italic">{msg.text}</span>
              ) : (
                <>
                  {msg.badge && <span className="mr-1">{msg.badge}</span>}
                  <span className="font-bold text-[#FFE07D]">{msg.user} : </span>
                  <span
                    className={
                      msg.type === 'gift' ? 'text-[#FF6B78] font-bold' : 'text-zinc-100'
                    }
                  >
                    {msg.text}
                  </span>
                </>
              )}
            </div>
          ))}
        </div>

        {/* Floating Room Gifts Treasure Chest */}
        <button
          type="button"
          onClick={() => setShowGiftModal(true)}
          className="shrink-0 flex flex-col items-center mb-1 group"
        >
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-b from-[#4a0b22] to-[#1a030c] border border-[#F5B82E]/70 flex items-center justify-center shadow-[0_0_18px_rgba(245,184,46,0.4)] group-hover:scale-105 transition-transform">
            <GiftArtwork id="box" className="w-9 h-9" />
          </div>
          <span className="-mt-1.5 px-2 py-0.5 rounded-full vm-gloss-gold text-[9px] font-extrabold whitespace-nowrap">
            Room Gifts
          </span>
        </button>

        {/* Animated Floating Gift Effect */}
        {floatingGift && (
          <div
            key={floatingGift.key}
            className="absolute left-1/2 -translate-x-1/2 bottom-10 z-30 flex flex-col items-center pointer-events-none animate-vm-float-gift"
          >
            <GiftArtwork id={floatingGift.gift.art} className="w-20 h-20" />
            <span className="px-3 py-0.5 rounded-full vm-gloss-red text-[10px] font-bold text-white">
              {floatingGift.sender}: {floatingGift.gift.name}
            </span>
          </div>
        )}
      </div>

      {/* BOTTOM INPUT & ACTION BAR */}
      <form
        onSubmit={handleSendChat}
        className="relative z-20 px-3 pb-2.5 pt-1 flex items-center gap-1.5 bg-gradient-to-t from-black via-black/90 to-transparent"
      >
        <div className="flex-1 relative">
          <input
            type="text"
            value={chatDraft}
            onChange={(e) => setChatDraft(e.target.value)}
            placeholder="Type a message..."
            className="w-full h-9 rounded-full vm-input pl-3.5 pr-8 text-xs text-white placeholder:text-zinc-400"
          />
          <button
            type="button"
            onClick={() => handleSendEmoji('💜🔥👑')}
            aria-label="Send emoji reaction"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-300 hover:text-[#FFE07D]"
          >
            <Smile className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowGiftModal(true)}
          aria-label="Open Room Gifts"
          className="w-8 h-8 rounded-full vm-gloss-red flex items-center justify-center text-white shrink-0"
        >
          <Gift className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => handleSendRoomGift(STORE_GIFTS[0])}
          aria-label="Send Rose"
          className="w-8 h-8 rounded-full vm-gloss-dark-btn flex items-center justify-center shrink-0"
        >
          <span className="text-sm">🌹</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('vip')}
          aria-label="VIP"
          className="w-8 h-8 rounded-full vm-gloss-gold flex items-center justify-center shrink-0"
        >
          <Crown className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setShowMoreMenu(true)}
          aria-label="More & Host Controls"
          className="w-8 h-8 rounded-full vm-gloss-dark-btn flex items-center justify-center text-white shrink-0"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setMyMicMuted(!myMicMuted)}
          aria-label="Toggle Mic"
          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
            myMicMuted ? 'bg-zinc-800 text-red-400 border border-red-500/50' : 'vm-gloss-red text-white'
          }`}
        >
          {myMicMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
      </form>

      {/* MORE / MANAGEMENT MENU (Includes Prominent Host Control Button) */}
      {showMoreMenu && (
        <div className="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-display font-bold text-white">
                Room Management & Options
              </span>
              <button
                type="button"
                onClick={() => setShowMoreMenu(false)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Active Role Permission Verification Strip */}
            <div className="p-2.5 rounded-2xl bg-black/60 border border-purple-500/35 flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[10px] text-zinc-300">Active Role:</span>
              <div className="flex items-center gap-1 flex-wrap">
                {(['host', 'co-host', 'moderator', 'guest'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => void handleSwitchRole(r)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                      currentUserRole === r
                        ? 'vm-gloss-gold'
                        : 'bg-white/10 text-zinc-300'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Prominent Host Control Button */}
            <button
              type="button"
              onClick={() => {
                setShowMoreMenu(false);
                if (!isAuthorized) {
                  notify('Host / Admin permission required');
                  return;
                }
                setShowHostControl(true);
              }}
              className={`w-full h-11 rounded-2xl flex items-center justify-between px-4 font-bold text-xs ${
                isAuthorized
                  ? 'vm-gloss-red text-white'
                  : 'bg-zinc-900 border border-zinc-700 text-zinc-400'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#FFE07D]" />
                <span>Host Control Panel (A–F Full Controls)</span>
              </span>
              {!isAuthorized && <Lock className="w-3.5 h-3.5" />}
            </button>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  setShowMembersModal(true);
                }}
                className="vm-card rounded-xl py-2.5 flex flex-col items-center gap-1 text-[10px] font-semibold text-white"
              >
                <Users className="w-4 h-4 text-[#F5B82E]" />
                <span>Members ({members.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  setShowMusicBar(true);
                }}
                className="vm-card rounded-xl py-2.5 flex flex-col items-center gap-1 text-[10px] font-semibold text-white"
              >
                <Music2 className="w-4 h-4 text-purple-400" />
                <span>Music Player</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  onNavigate('pk');
                }}
                className="vm-card rounded-xl py-2.5 flex flex-col items-center gap-1 text-[10px] font-semibold text-white"
              >
                <Trophy className="w-4 h-4 text-[#FF3847]" />
                <span>Room PK</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DEDICATED HOST CONTROL PANEL (A: Members, B: Seats, C: Mics, D: Room, E: Music & Party, F: Safety) */}
      {showHostControl && (
        <div className="absolute inset-0 z-50 bg-black/85 backdrop-blur-md flex flex-col">
          <header className="px-4 pt-3 pb-2.5 border-b border-[#ff3a4a]/40 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#F5B82E]" />
              <h2 className="text-sm font-display font-bold text-white">
                Host Control Panel
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-purple-700/70 text-[9px] font-bold uppercase text-white">
                {currentUserRole}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowHostControl(false)}
              className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          {/* 6 Host Control Tabs */}
          <div className="px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-white/10">
            {(
              [
                { id: 'members', label: 'A. Members' },
                { id: 'seats', label: 'B. Seats' },
                { id: 'mics', label: 'C. Mics' },
                { id: 'room', label: 'D. Room' },
                { id: 'music', label: 'E. Music & Party' },
                { id: 'safety', label: 'F. Safety' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setHostTab(t.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${
                  hostTab === t.id
                    ? 'vm-gloss-red text-white'
                    : 'vm-gloss-dark-btn text-zinc-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 no-scrollbar">
            {/* A. MEMBER MANAGEMENT */}
            {hostTab === 'members' && (
              <>
                {seatRequests.length > 0 && (
                  <div className="vm-card-gold rounded-2xl p-3 space-y-2">
                    <div className="text-xs font-bold text-[#FFE07D]">
                      Seat Requests ({seatRequests.length})
                    </div>
                    {seatRequests.map((req) => (
                      <div key={req.id} className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <img
                            src={req.avatar}
                            alt={req.name}
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 rounded-full object-cover"
                          />
                          <span className="text-xs text-white font-semibold">
                            {req.name} (Lv.{req.level})
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => acceptSeatRequest(req)}
                            className="px-2.5 py-1 rounded-full bg-emerald-600 text-[10px] font-bold text-white"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSeatRequests((prev) => prev.filter((r) => r.id !== req.id))
                            }
                            className="px-2.5 py-1 rounded-full bg-zinc-700 text-[10px] font-bold text-white"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">
                    Room Members ({members.filter((m) => !m.banned).length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const newGuest: RoomMember = {
                        id: `inv-${Date.now()}`,
                        name: 'VIP_Farah',
                        avatar: PORTRAITS.mehak,
                        level: 45,
                        vipLevel: 2,
                        role: 'guest',
                        muted: false,
                      };
                      setMembers((prev) => [...prev, newGuest]);
                      pushSystemMsg('Invited VIP_Farah to the room');
                    }}
                    className="px-3 py-1 rounded-full vm-gloss-red text-[10px] font-bold text-white inline-flex items-center gap-1"
                  >
                    <UserPlus className="w-3 h-3" />
                    <span>Invite User</span>
                  </button>
                </div>

                {members
                  .filter((m) => !m.banned)
                  .map((m) => (
                    <div
                      key={m.id}
                      className="vm-card rounded-2xl p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={m.avatar}
                          alt={m.name}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover border border-[#F5B82E]/50"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {m.name}
                          </div>
                          <div className="text-[10px] text-purple-300 capitalize">
                            {m.role} · Lv.{m.level}
                          </div>
                        </div>
                      </div>

                      {m.role !== 'host' && (
                        <div className="flex items-center gap-1 flex-wrap justify-end">
                          <button
                            type="button"
                            onClick={() => promoteMember(m.id, 'co-host')}
                            className="px-2 py-0.5 rounded bg-purple-800 text-[9px] font-bold text-white"
                          >
                            Co-host
                          </button>
                          <button
                            type="button"
                            onClick={() => promoteMember(m.id, 'admin')}
                            className="px-2 py-0.5 rounded bg-amber-700 text-[9px] font-bold text-white"
                          >
                            Admin
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleMuteMember(m.id)}
                            className="px-2 py-0.5 rounded bg-zinc-800 text-[9px] font-bold text-white"
                          >
                            {m.muted ? 'Unmute' : 'Mute'}
                          </button>
                          <button
                            type="button"
                            onClick={() => kickOrBanMember(m.id, false)}
                            title="Kick"
                            className="p-1 rounded bg-orange-900/70 text-orange-300"
                          >
                            <UserMinus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => kickOrBanMember(m.id, true)}
                            title="Ban"
                            className="p-1 rounded bg-red-900/70 text-red-300"
                          >
                            <Ban className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}

                {members.some((m) => m.banned) && (
                  <div className="pt-2 space-y-2">
                    <div className="text-xs font-bold text-red-400">Banned Users</div>
                    {members
                      .filter((m) => m.banned)
                      .map((b) => (
                        <div
                          key={b.id}
                          className="vm-card rounded-xl p-2 flex items-center justify-between"
                        >
                          <span className="text-xs text-zinc-200">{b.name}</span>
                          <button
                            type="button"
                            onClick={() => unbanMember(b.id)}
                            className="px-2.5 py-1 rounded-full bg-emerald-700 text-[10px] font-bold text-white"
                          >
                            Unban
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </>
            )}

            {/* B. SEAT MANAGEMENT */}
            {hostTab === 'seats' && (
              <div className="space-y-3">
                <div className="vm-card rounded-2xl p-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">
                    Allow Guest Seat Requests
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setRoom((r) => ({ ...r, seatRequestsEnabled: !r.seatRequestsEnabled }))
                    }
                    className={`w-11 h-6 rounded-full p-0.5 ${
                      room.seatRequestsEnabled ? 'bg-[#E50914]' : 'bg-zinc-700'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        room.seatRequestsEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {seats.map((s) => (
                  <div
                    key={s.seatNumber}
                    className="vm-card rounded-2xl p-2.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">
                        Seat #{s.seatNumber}{' '}
                        {s.occupantName ? `· ${s.occupantName}` : '· Empty'}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        Min Lv.{s.minLevel} {s.vipOnly ? '· VIP Only' : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setSeats((prev) =>
                            prev.map((item) =>
                              item.seatNumber === s.seatNumber
                                ? { ...item, locked: !item.locked }
                                : item
                            )
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-white/10 text-[10px] font-semibold text-white inline-flex items-center gap-1"
                      >
                        {s.locked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                        {s.locked ? 'Unlock' : 'Lock'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setSeats((prev) =>
                            prev.map((item) =>
                              item.seatNumber === s.seatNumber
                                ? { ...item, vipOnly: !item.vipOnly }
                                : item
                            )
                          )
                        }
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                          s.vipOnly ? 'vm-gloss-gold' : 'bg-white/10 text-zinc-300'
                        }`}
                      >
                        VIP
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setSeats((prev) =>
                            prev.map((item) =>
                              item.seatNumber === s.seatNumber
                                ? {
                                    ...item,
                                    minLevel:
                                      item.minLevel === 1
                                        ? 10
                                        : item.minLevel === 10
                                        ? 30
                                        : item.minLevel === 30
                                        ? 50
                                        : 1,
                                  }
                                : item
                            )
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-purple-800 text-[10px] font-bold text-white"
                      >
                        Lv.{s.minLevel}
                      </button>

                      {s.occupantId && s.seatNumber !== 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setSeats((prev) =>
                              prev.map((item) =>
                                item.seatNumber === s.seatNumber
                                  ? {
                                      ...item,
                                      occupantId: undefined,
                                      occupantName: undefined,
                                      occupantAvatar: undefined,
                                      roleLabel: undefined,
                                    }
                                  : item
                              )
                            )
                          }
                          className="px-2 py-1 rounded-lg bg-red-900/70 text-[10px] font-bold text-red-200"
                        >
                          Remove
                        </button>
                      ) : (
                        !s.occupantId &&
                        !s.locked && (
                          <button
                            type="button"
                            onClick={() =>
                              setSeats((prev) =>
                                prev.map((item) =>
                                  item.seatNumber === s.seatNumber
                                    ? {
                                        ...item,
                                        occupantId: 'rm8',
                                        occupantName: 'Guest_7865',
                                        occupantAvatar: PORTRAITS.ayesha,
                                        occupantLevel: 18,
                                      }
                                    : item
                                )
                              )
                            }
                            className="px-2 py-1 rounded-lg vm-gloss-red text-[10px] font-bold text-white"
                          >
                            Assign
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* C. MICROPHONE MANAGEMENT */}
            {hostTab === 'mics' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => muteAllMics(true)}
                    className="h-10 rounded-full vm-gloss-red text-xs font-bold text-white"
                  >
                    Mute All Mics
                  </button>
                  <button
                    type="button"
                    onClick={() => muteAllMics(false)}
                    className="h-10 rounded-full vm-gloss-gold text-xs font-bold"
                  >
                    Unmute All Mics
                  </button>
                </div>

                {seats
                  .filter((s) => s.occupantName)
                  .map((s) => (
                    <div
                      key={s.seatNumber}
                      className="vm-card rounded-2xl p-2.5 flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-bold text-white">
                        #{s.seatNumber} {s.occupantName}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setSeats((prev) =>
                              prev.map((item) =>
                                item.seatNumber === s.seatNumber
                                  ? { ...item, muted: !item.muted }
                                  : item
                              )
                            )
                          }
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            s.muted ? 'bg-zinc-700 text-zinc-200' : 'vm-gloss-red text-white'
                          }`}
                        >
                          {s.muted ? 'Muted' : 'Mic On'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSeats((prev) =>
                              prev.map((item) =>
                                item.seatNumber === s.seatNumber
                                  ? { ...item, micLocked: !item.micLocked }
                                  : item
                              )
                            )
                          }
                          className="px-2.5 py-1 rounded-full bg-purple-800 text-[10px] font-bold text-white"
                        >
                          {s.micLocked ? 'Unlock Mic' : 'Lock Mic'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSeats((prev) =>
                              prev.map((item) =>
                                item.seatNumber === s.seatNumber
                                  ? { ...item, speakingPermitted: !item.speakingPermitted }
                                  : item
                              )
                            )
                          }
                          className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                            s.speakingPermitted
                              ? 'bg-emerald-700 text-white'
                              : 'bg-red-900 text-red-200'
                          }`}
                        >
                          {s.speakingPermitted ? 'Speak OK' : 'Denied'}
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}

            {/* D. ROOM MANAGEMENT */}
            {hostTab === 'room' && (
              <div className="space-y-3">
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Room Name</label>
                  <input
                    type="text"
                    value={room.title}
                    onChange={(e) => setRoom({ ...room, title: e.target.value })}
                    className="w-full h-9 rounded-xl vm-input px-3 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Room Category</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        'Audio Room',
                        'Party Room',
                        'Music Room',
                        'Video Room',
                        'Private Room',
                        'Public Room',
                      ] as RoomCategoryType[]
                    ).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setRoom({ ...room, roomType: cat })}
                        className={`py-1.5 rounded-xl text-[10px] font-bold ${
                          room.roomType === cat
                            ? 'vm-gloss-red text-white'
                            : 'vm-gloss-dark-btn text-zinc-300'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Room Cover</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['Royal Violet', 'Crimson Stage', 'Golden VIP'] as const).map((cv) => (
                      <button
                        key={cv}
                        type="button"
                        onClick={() => setRoomCoverTheme(cv)}
                        className={`py-1.5 rounded-xl text-[10px] font-bold ${
                          roomCoverTheme === cv
                            ? 'vm-gloss-gold'
                            : 'vm-gloss-dark-btn text-zinc-300'
                        }`}
                      >
                        {cv}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">
                    Room Announcement
                  </label>
                  <textarea
                    rows={2}
                    value={room.announcement}
                    onChange={(e) => setRoom({ ...room, announcement: e.target.value })}
                    className="w-full rounded-xl vm-input p-2.5 text-xs text-white resize-none"
                  />
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {(['Public', 'Private', 'Friends Only'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setRoom({ ...room, privacy: p })}
                      className={`py-1.5 rounded-xl text-[10px] font-bold ${
                        room.privacy === p
                          ? 'vm-gloss-red text-white'
                          : 'vm-gloss-dark-btn text-zinc-300'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">
                    Room Password (Optional)
                  </label>
                  <input
                    type="password"
                    value={roomPasswordInput}
                    onChange={(e) => {
                      setRoomPasswordInput(e.target.value);
                      setRoom({ ...room, password: e.target.value });
                    }}
                    placeholder="Enter 4-6 digit room PIN"
                    className="w-full h-9 rounded-xl vm-input px-3 text-xs text-white"
                  />
                </div>

                {[
                  { key: 'entryApproval' as const, label: 'Require Entry Approval', action: 'edit_room' },
                  { key: 'chatEnabled' as const, label: 'Enable Room Chat', action: 'toggle_chat' },
                  { key: 'giftsEnabled' as const, label: 'Enable Room Gifts', action: 'toggle_gifts' },
                ].map((t) => (
                  <div
                    key={t.key}
                    className="vm-card rounded-xl px-3 py-2 flex items-center justify-between"
                  >
                    <span className="text-xs text-white">{t.label}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await verifyRoomControl(t.action);
                        if (!ok) return;
                        setRoom({ ...room, [t.key]: !room[t.key] });
                      }}
                      className={`w-10 h-5 rounded-full p-0.5 ${
                        room[t.key] ? 'bg-[#E50914]' : 'bg-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full bg-white transition-transform ${
                          room[t.key] ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* E. MUSIC & PARTY MANAGEMENT */}
            {hostTab === 'music' && (
              <div className="space-y-3">
                <label className="w-full h-10 rounded-full vm-gloss-red flex items-center justify-center gap-2 text-xs font-bold text-white cursor-pointer">
                  <Music2 className="w-4 h-4" />
                  <span>Play Music from Gallery Audio</span>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleGalleryAudioPick}
                    className="hidden"
                  />
                </label>

                <form onSubmit={handleAddYtMusic} className="flex items-center gap-2">
                  <input
                    type="url"
                    value={ytLinkInput}
                    onChange={(e) => setYtLinkInput(e.target.value)}
                    placeholder="Paste YouTube music link..."
                    className="flex-1 h-9 rounded-xl vm-input px-3 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="px-3.5 h-9 rounded-xl vm-gloss-gold text-xs font-bold"
                  >
                    Queue
                  </button>
                </form>

                {/* Playback & Volume */}
                <div className="vm-card rounded-2xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">
                      {musicQueue[currentTrackIdx]?.title}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIsPlayingMusic(!isPlayingMusic);
                          setShowMusicBar(true);
                        }}
                        className="w-7 h-7 rounded-full vm-gloss-red flex items-center justify-center text-white"
                      >
                        {isPlayingMusic ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsPlayingMusic(false)}
                        className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
                      >
                        <Square className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-[#F5B82E]" />
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={musicVolume}
                      onChange={(e) => setMusicVolume(Number(e.target.value))}
                      className="flex-1 accent-[#E50914]"
                    />
                    <span className="text-[10px] font-mono-num text-zinc-300">
                      {musicVolume}%
                    </span>
                  </div>
                </div>

                <div className="vm-card rounded-2xl p-3 flex items-center justify-between">
                  <span className="text-xs text-white">Co-Host DJ Permissions</span>
                  <button
                    type="button"
                    onClick={() => setDjAllowed(!djAllowed)}
                    className={`w-10 h-5 rounded-full p-0.5 ${
                      djAllowed ? 'bg-[#E50914]' : 'bg-zinc-700'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transition-transform ${
                        djAllowed ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Music Queue */}
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-zinc-300">Music Queue</div>
                  {musicQueue.map((trk, idx) => (
                    <div
                      key={trk.id}
                      className="vm-card rounded-xl px-3 py-2 flex items-center justify-between"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentTrackIdx(idx);
                          setIsPlayingMusic(true);
                          setShowMusicBar(true);
                        }}
                        className="text-left text-xs text-white font-medium truncate"
                      >
                        {idx + 1}. {trk.title}{' '}
                        <span className="text-[10px] text-purple-300">({trk.source})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setMusicQueue((prev) => prev.filter((item) => item.id !== trk.id))
                        }
                        className="text-zinc-400 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const roll = Math.floor(Math.random() * 6) + 1;
                    setPartyGameResult(`🎲 Lucky Party Dice rolled: ${roll}`);
                    pushSystemMsg(`Host rolled Party Dice: ${roll}`);
                    setShowHostControl(false);
                  }}
                  className="w-full h-10 rounded-full vm-gloss-dark-btn text-xs font-bold text-[#FFE07D] inline-flex items-center justify-center gap-2"
                >
                  <Dice5 className="w-4 h-4" />
                  <span>Launch Party Game (Lucky Dice)</span>
                </button>
              </div>
            )}

            {/* F. ROOM SAFETY */}
            {hostTab === 'safety' && (
              <div className="space-y-3">
                <div className="text-xs font-bold text-white">Message Moderation</div>
                {messages.slice(-4).map((m) => (
                  <div
                    key={m.id}
                    className="vm-card rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <span className="text-[11px] text-zinc-200 truncate">
                      <strong>{m.user}:</strong> {m.text}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setMessages((prev) => prev.filter((item) => item.id !== m.id))
                      }
                      className="text-red-400 hover:text-red-300 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => notify('Safety report submitted')}
                    className="h-10 rounded-xl vm-gloss-dark-btn text-xs font-semibold text-amber-300 inline-flex items-center justify-center gap-1.5"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Report User</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHostTab('members')}
                    className="h-10 rounded-xl vm-gloss-dark-btn text-xs font-semibold text-purple-300 inline-flex items-center justify-center gap-1.5"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Moderators</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRoom({ ...room, privacy: 'Private' });
                      setShowHostControl(false);
                      notify('Room closed to new guests');
                    }}
                    className="h-10 rounded-full bg-zinc-800 border border-white/15 text-xs font-bold text-white"
                  >
                    Close Room
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowHostControl(false);
                      onExit();
                    }}
                    className="h-10 rounded-full vm-gloss-red text-xs font-bold text-white"
                  >
                    End Room Session
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ROOM MEMBERS LIST MODAL */}
      {showMembersModal && (
        <div className="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="h-[60%] rounded-t-3xl bg-[#120418] border-t border-purple-400/50 p-4 flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <span className="text-sm font-bold text-white">
                Online Room Members ({room.members})
              </span>
              <button
                type="button"
                onClick={() => setShowMembersModal(false)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pt-3 space-y-2 no-scrollbar">
              {members
                .filter((m) => !m.banned)
                .map((m) => (
                  <div
                    key={m.id}
                    className="vm-card rounded-xl px-3 py-2 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <img
                        src={m.avatar}
                        alt={m.name}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover"
                      />
                      <div>
                        <div className="text-xs font-bold text-white">{m.name}</div>
                        <div className="text-[10px] text-purple-300 capitalize">
                          {m.role} · Lv.{m.level}
                        </div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-purple-900/70 text-[9px] font-bold text-[#FFE07D]">
                      VIP {m.vipLevel}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* ROOM GIFT DRAWER */}
      {showGiftModal && (
        <div className="absolute inset-0 z-40 bg-black/70 backdrop-blur-sm flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">
                Room Gifts · {coins.toLocaleString()} Coins
              </span>
              <button
                type="button"
                onClick={() => setShowGiftModal(false)}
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
                  onClick={() => handleSendRoomGift(g)}
                  className="vm-card rounded-xl p-2 flex flex-col items-center gap-1 hover:brightness-125"
                >
                  <GiftArtwork id={g.art} className="w-10 h-10" />
                  <span className="text-[10px] font-semibold text-white truncate w-full text-center">
                    {g.name}
                  </span>
                  <span className="text-[10px] font-bold text-[#F5B82E] font-mono-num">
                    {g.price}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full vm-gloss-gold text-xs font-extrabold shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
};
