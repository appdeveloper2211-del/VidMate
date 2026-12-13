import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  Plus,
  Flame,
  Users,
  Lock,
  Globe,
  Crown,
  DoorOpen,
  X,
  RefreshCw,
  Gamepad2,
} from 'lucide-react';
import {
  GiftItem,
  RoomBackgroundTheme,
  RoomCategoryType,
  RoomItem,
  RoomRole,
  ScreenId,
  UserProfile,
} from '../types';
import { DEFAULT_AVATAR_SVG, ROOM_BACKGROUNDS } from '../data/mockData';
import { VerifiedBadge } from '../components/VidMateBrand';
import { RoomInteriorView } from './RoomInteriorModal';
import {
  createBackendSession,
  createServerRoomWithStatus,
  fetchActiveRoomsMeta,
  ServerRoom,
  subscribeRealtimeEvents,
} from '../services/permissionsApi';
import { agoraService } from '../services/agoraService';
import {
  cleanupOwnStaleSessionsFirestore,
  createRoomFirestore,
  FirestoreRoomRecord,
  subscribeActiveRoomsFirestore,
} from '../services/firebaseDataService';

interface RoomsModuleProps {
  user: UserProfile;
  coins: number;
  giftsCatalog?: GiftItem[];
  externalActiveRoom?: { room: RoomItem; role: RoomRole } | null;
  onClearExternalRoom?: () => void;
  onClearMinimizedSession?: () => void;
  onMinimizeRoom?: (room: RoomItem, role: RoomRole) => void;
  onSpendCoins: (gift: GiftItem, count?: number) => boolean;
  onNavigate: (screen: ScreenId) => void;
  onViewProfile?: (userId: string) => void;
  onImmersiveChange?: (immersive: boolean) => void;
}

const ROOM_FILTERS = [
  'All',
  'Audio',
  'Party',
  'Music',
  'Chat',
  'Gaming',
  'Public',
  'Private',
  'Friends',
] as const;

function mapServerRoomToItem(r: ServerRoom): RoomItem {
  return {
    id: r.id,
    roomCode: r.roomCode,
    title: r.title,
    members: r.membersCount,
    category: r.category,
    roomType: (r.roomType as RoomCategoryType) || 'Party Room',
    emblem: r.roomType.includes('Music')
      ? 'mic'
      : r.roomType.includes('Gaming')
      ? 'gaming'
      : r.roomType.includes('Party')
      ? 'heart'
      : 'quill',
    hostId: r.hostId,
    hostName: r.hostName,
    hostAvatar: r.hostAvatar || DEFAULT_AVATAR_SVG,
    hostLevel: r.hostLevel,
    vipLevel: r.vipLevel,
    topic: r.topic,
    announcement: r.announcement,
    privacy: r.privacy,
    entryApproval: r.privacy !== 'Public',
    chatEnabled: r.chatEnabled,
    giftsEnabled: r.giftsEnabled,
    seatRequestsEnabled: r.seatRequestsEnabled,
    backgroundTheme: r.backgroundTheme,
    backgroundUrl: r.backgroundUrl || undefined,
    ludoEnabled: r.ludoEnabled,
  };
}

function mapFirestoreRoomToItem(fs: FirestoreRoomRecord): RoomItem {
  return {
    id: fs.id,
    roomCode: fs.roomCode || fs.id.slice(-6),
    title: fs.title,
    members: 1,
    category: (fs.category as RoomItem['category']) || 'Party',
    roomType: `${fs.category || 'Party'} Room` as RoomCategoryType,
    emblem: fs.category === 'Music' ? 'mic' : fs.category === 'Gaming' ? 'gaming' : 'heart',
    hostId: fs.hostUid,
    hostName: fs.hostName,
    hostAvatar: fs.hostAvatar || DEFAULT_AVATAR_SVG,
    hostLevel: 0,
    vipLevel: 0,
    topic: 'Open Voice Chat & Party',
    announcement: `Welcome to ${fs.title}!`,
    privacy: fs.privacy,
    entryApproval: fs.privacy !== 'Public',
    chatEnabled: true,
    giftsEnabled: true,
    seatRequestsEnabled: true,
    backgroundTheme: fs.backgroundTheme || 'Royal',
    backgroundUrl: fs.backgroundUrl || undefined,
    ludoEnabled: true,
  };
}

export const RoomsModuleScreen: React.FC<RoomsModuleProps> = ({
  user,
  coins,
  giftsCatalog,
  externalActiveRoom,
  onClearExternalRoom,
  onClearMinimizedSession,
  onMinimizeRoom,
  onSpendCoins,
  onNavigate,
  onViewProfile,
  onImmersiveChange,
}) => {
  const effectiveUserId = user.uid || user.id;
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [fsRooms, setFsRooms] = useState<FirestoreRoomRecord[]>([]);
  const [closedIds, setClosedIds] = useState<Set<string>>(() => new Set());
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [activeFilter, setActiveFilter] = useState<(typeof ROOM_FILTERS)[number]>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeRoom, setActiveRoom] = useState<RoomItem | null>(
    externalActiveRoom?.room || null
  );
  const [activeRoomRole, setActiveRoomRole] = useState<RoomRole>(
    externalActiveRoom?.role || 'viewer'
  );
  const [restoredFromMinimize, setRestoredFromMinimize] = useState(
    Boolean(externalActiveRoom)
  );

  // Sync restored minimized session
  useEffect(() => {
    if (externalActiveRoom) {
      setActiveRoom(externalActiveRoom.room);
      setActiveRoomRole(externalActiveRoom.role);
      setRestoredFromMinimize(true);
      onClearExternalRoom?.();
    }
  }, [externalActiveRoom, onClearExternalRoom]);

  const markRoomClosedLocally = useCallback((closedId: string) => {
    if (!closedId) return;
    setClosedIds((prev) => {
      if (prev.has(closedId)) return prev;
      const next = new Set(prev);
      next.add(closedId);
      return next;
    });
    setRooms((prev) => prev.filter((r) => r.id !== closedId));
    setFsRooms((prev) => prev.filter((fs) => fs.id !== closedId));
  }, []);

  const loadRooms = useCallback(async () => {
    try {
      const { rooms: serverList, closedIds: srvClosedIds } = await fetchActiveRoomsMeta();
      if (srvClosedIds.length > 0) {
        setClosedIds((prev) => {
          const next = new Set(prev);
          for (const id of srvClosedIds) next.add(id);
          return next;
        });
        const closedSet = new Set(srvClosedIds);
        setFsRooms((prev) => prev.filter((fs) => !closedSet.has(fs.id)));
      }
      setRooms(serverList.map(mapServerRoomToItem));
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    void loadRooms();
    const unsubSse = subscribeRealtimeEvents({
      onRoomsUpdated: (data) => {
        if (data?.action === 'ended' && typeof data.roomId === 'string') {
          markRoomClosedLocally(data.roomId);
        }
        void loadRooms();
      },
      onRoomUpdated: (data) => {
        if (data?.status === 'closed' && typeof data.roomId === 'string') {
          markRoomClosedLocally(data.roomId);
          void loadRooms();
        } else if (data?.room) {
          void loadRooms();
        }
      },
    });
    const unsubFs = subscribeActiveRoomsFirestore((list) => {
      setFsRooms(list);
    });
    const timer = window.setInterval(() => {
      if (!activeRoom) void loadRooms();
    }, 8000);
    return () => {
      unsubSse();
      unsubFs();
      window.clearInterval(timer);
    };
  }, [activeRoom, loadRooms, markRoomClosedLocally]);

  useEffect(() => {
    onImmersiveChange?.(Boolean(activeRoom));
    return () => onImmersiveChange?.(false);
  }, [activeRoom, onImmersiveChange]);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinById, setShowJoinById] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [newRoomType, setNewRoomType] = useState<RoomCategoryType>('Party Room');
  const [newRoomPrivacy, setNewRoomPrivacy] = useState<'Public' | 'Private' | 'Friends Only'>('Public');
  const [newRoomTopic, setNewRoomTopic] = useState('');
  const [newRoomBg, setNewRoomBg] = useState<RoomBackgroundTheme>('Royal');
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2000);
  };

  const handleOpenRoom = async (room: RoomItem) => {
    onClearMinimizedSession?.();
    await agoraService.leaveVideoLive();
    await agoraService.leaveAudioRoom();
    const isHost = Boolean(
      (room.hostId && room.hostId === effectiveUserId) ||
        (room.hostId && room.hostId === user.id)
    );
    await createBackendSession({
      userId: effectiveUserId,
      username: user.name,
      avatar: user.avatar,
      role: isHost ? 'HOST' : 'VIEWER',
      guestApproved: isHost,
    }).catch(() => {});
    setRestoredFromMinimize(false);
    setActiveRoomRole(isHost ? 'host' : 'viewer');
    setActiveRoom(room);
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newRoomTitle.trim();
    if (!title) {
      notify('Enter a room title');
      return;
    }
    onClearMinimizedSession?.();
    await agoraService.leaveVideoLive();
    await agoraService.leaveAudioRoom();

    try {
      await createBackendSession({
        userId: effectiveUserId,
        username: user.name,
        avatar: user.avatar,
        role: 'HOST',
        guestApproved: true,
      });
    } catch (err) {
      const msg = err instanceof Error && err.message ? err.message : '';
      notify(
        msg && !msg.startsWith('Failed to create role session')
          ? `Unable to connect to room server (${msg}). Please try again.`
          : 'Unable to create room on server. Please check connection and retry.'
      );
      return;
    }

    const category: RoomItem['category'] = newRoomType.includes('Music')
      ? 'Music'
      : newRoomType.includes('Gaming')
      ? 'Gaming'
      : newRoomType.includes('Party')
      ? 'Party'
      : 'Chat';

    const roomRes = await createServerRoomWithStatus({
      title,
      roomType: newRoomType,
      category,
      privacy: newRoomPrivacy,
      topic: newRoomTopic.trim() || 'Open Mic & Party',
      backgroundTheme: newRoomBg,
    }).catch((err) => ({
      ok: false as const,
      status: 0,
      error: err instanceof Error ? err.message : 'Network error',
      room: undefined,
    }));

    if (!roomRes.ok || !roomRes.room) {
      notify(roomRes.error || 'Unable to create room on server. Please check connection and retry.');
      return;
    }

    const finalRoom: RoomItem = mapServerRoomToItem(roomRes.room);

    void cleanupOwnStaleSessionsFirestore(effectiveUserId, {
      exceptRoomId: finalRoom.id,
      cleanLive: false,
      cleanRooms: true,
    });
    void createRoomFirestore({
      roomId: finalRoom.id,
      roomCode: finalRoom.roomCode,
      hostName: finalRoom.hostName,
      hostAvatar: finalRoom.hostAvatar,
      channelName: `room_${finalRoom.roomCode}`,
      title: finalRoom.title,
      category: newRoomType.includes('Audio')
        ? 'Audio'
        : newRoomType.includes('Music')
        ? 'Music'
        : newRoomType.includes('Gaming')
        ? 'Gaming'
        : newRoomType.includes('Party')
        ? 'Party'
        : 'Chat',
      privacy: finalRoom.privacy,
      backgroundTheme: newRoomBg,
    });

    setRooms((prev) => [finalRoom, ...prev.filter((r) => r.id !== finalRoom.id)]);
    setShowCreateModal(false);
    setNewRoomTitle('');
    setNewRoomTopic('');
    setRestoredFromMinimize(false);
    setActiveRoomRole('host');
    setActiveRoom(finalRoom);
  };

  const mergedRooms: RoomItem[] = [...rooms.filter((r) => !closedIds.has(r.id))];
  for (const fs of fsRooms) {
    if (closedIds.has(fs.id)) continue;
    if (!mergedRooms.some((r) => r.id === fs.id || r.roomCode === fs.roomCode)) {
      mergedRooms.push(mapFirestoreRoomToItem(fs));
    }
  }

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const match = mergedRooms.find((r) => r.roomCode === joinCode.trim());
    if (!match) {
      notify('No active room found with that Room ID');
      return;
    }
    setShowJoinById(false);
    setJoinCode('');
    void handleOpenRoom(match);
  };

  if (activeRoom) {
    return (
      <RoomInteriorView
        room={activeRoom}
        user={user}
        initialRole={activeRoomRole}
        isRestoredFromMinimize={restoredFromMinimize}
        coins={coins}
        giftsCatalog={giftsCatalog}
        onMinimize={(updatedRoom, role) => {
          onMinimizeRoom?.(updatedRoom, role);
          setActiveRoom(null);
        }}
        onExit={(reason) => {
          void agoraService.leaveAudioRoom();
          if (reason === 'ended') {
            markRoomClosedLocally(activeRoom.id);
          }
          void loadRooms();
          setActiveRoom(null);
        }}
        onRoomUpdated={(updatedRoom) => {
          setActiveRoom(updatedRoom);
          setRooms((prev) =>
            prev.map((r) => (r.id === updatedRoom.id ? updatedRoom : r))
          );
        }}
        onSpendCoins={(g) => onSpendCoins(g, 1)}
        onNavigate={onNavigate}
        onViewProfile={onViewProfile}
      />
    );
  }

  const visibleRooms = mergedRooms.filter((r) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      r.title.toLowerCase().includes(q) ||
      r.roomCode.includes(q) ||
      r.hostName.toLowerCase().includes(q) ||
      r.roomType.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (activeFilter === 'All') return true;
    if (activeFilter === 'Audio') return r.roomType === 'Audio Room';
    if (activeFilter === 'Party') return r.roomType === 'Party Room' || r.category === 'Party';
    if (activeFilter === 'Music') return r.roomType === 'Music Room' || r.category === 'Music';
    if (activeFilter === 'Chat') return r.category === 'Chat' || r.roomType === 'Public Room';
    if (activeFilter === 'Gaming') return r.roomType === 'Gaming Room' || r.category === 'Gaming';
    if (activeFilter === 'Public') return r.privacy === 'Public';
    if (activeFilter === 'Private') return r.privacy === 'Private';
    if (activeFilter === 'Friends') return r.privacy === 'Friends Only';
    return true;
  });

  return (
    <div className="relative flex-1 flex flex-col vm-bg-app overflow-hidden">
      {/* ROOMS ONLY HEADER */}
      <header className="px-4 pt-3 pb-2 flex items-center justify-between gap-2 border-b vm-divider">
        <div>
          <h1 className="text-base font-display font-extrabold text-slate-900 dark:text-white tracking-tight">
            Party Rooms
          </h1>
          <p className="text-[10px] text-purple-700 dark:text-purple-300">
            Audio, Party, Music, Chat &amp; Gaming Rooms
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onNavigate('games')}
            aria-label="Open Games"
            title="Play Coin Games"
            className="w-8 h-8 rounded-full vm-gloss-dark-btn border-[#F5B82E]/50 flex items-center justify-center text-amber-600 dark:text-[#FFE07D] hover:brightness-110"
          >
            <Gamepad2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => void loadRooms()}
            aria-label="Refresh Rooms"
            className="w-8 h-8 rounded-full vm-gloss-dark-btn flex items-center justify-center text-slate-700 dark:text-zinc-300"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setShowJoinById(true)}
            className="px-2.5 py-1.5 rounded-full vm-gloss-dark-btn text-[10px] font-bold text-amber-700 dark:text-[#FFE07D] inline-flex items-center gap-1"
          >
            <DoorOpen className="w-3 h-3" />
            <span>Join ID</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="px-2.5 py-1.5 rounded-full vm-gloss-red text-[10px] font-bold text-white inline-flex items-center gap-1"
          >
            <Plus className="w-3 h-3" />
            <span>Create Room</span>
          </button>
        </div>
      </header>

      {/* Search + Room Categories */}
      <div className="px-4 pt-2.5 pb-2 space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[#A855F7] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search room name, Room ID, or host..."
            className="w-full h-9 rounded-full vm-input pl-9 pr-3 text-xs placeholder:text-slate-400 dark:placeholder:text-zinc-500"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {ROOM_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setActiveFilter(f)}
              className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
                activeFilter === f
                  ? 'vm-gloss-red text-white'
                  : 'vm-gloss-dark-btn text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* ROOM CARDS ONLY (Host profile picture as default room thumbnail, conditional badges) */}
      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2.5 no-scrollbar">
        {visibleRooms.length === 0 ? (
          <div className="vm-card rounded-2xl p-6 text-center space-y-3">
            <p className="text-xs text-slate-600 dark:text-zinc-300 font-semibold">
              {loadingRooms
                ? 'Loading active Party Rooms...'
                : 'No active Party Rooms right now.'}
            </p>
            {!loadingRooms && (
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="px-4 py-2 rounded-full vm-gloss-red text-xs font-bold text-white inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Your Own Room</span>
              </button>
            )}
          </div>
        ) : (
          visibleRooms.map((room) => (
            <button
              key={room.id}
              type="button"
              onClick={() => void handleOpenRoom(room)}
              className="w-full vm-card rounded-2xl p-3 flex items-center gap-3 text-left hover:brightness-105 transition-all"
            >
              {/* Default Room Thumbnail = Host Profile Picture */}
              <div className="relative w-14 h-14 rounded-2xl overflow-hidden border border-[#F5B82E]/50 shrink-0 bg-[#14041a]">
                <img
                  src={room.hostAvatar || DEFAULT_AVATAR_SVG}
                  alt={room.hostName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/80 text-[7px] font-bold text-[#FFE07D]">
                  {room.category}
                </span>
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-bold text-slate-900 dark:text-white truncate">
                    {room.title}
                  </span>
                  {room.hostLevel > 0 && (
                    <span className="px-1.5 py-0.2 rounded bg-purple-900/80 border border-purple-400/50 text-[8px] font-extrabold text-[#FFE07D] shrink-0">
                      Lv.{room.hostLevel}
                    </span>
                  )}
                </div>

                {/* Host Info + Room ID */}
                <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-600 dark:text-zinc-300">
                  <span className="inline-flex items-center gap-1 truncate">
                    <img
                      src={room.hostAvatar || DEFAULT_AVATAR_SVG}
                      alt={room.hostName}
                      referrerPolicy="no-referrer"
                      className="w-3.5 h-3.5 rounded-full object-cover"
                    />
                    <span>{room.hostName}</span>
                    {room.hostLevel > 0 && <VerifiedBadge className="w-2.5 h-2.5" />}
                  </span>
                  <span className="text-slate-400 dark:text-zinc-600">·</span>
                  <span className="font-mono-num text-slate-500 dark:text-zinc-400">
                    ID: {room.roomCode}
                  </span>
                </div>

                {/* Room Type, Privacy & Real Participant Count */}
                <div className="mt-1 flex items-center gap-2 text-[10px]">
                  <span className="px-2 py-0.2 rounded-full bg-purple-100 dark:bg-white/10 text-purple-800 dark:text-purple-200 font-semibold">
                    {room.roomType}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-slate-600 dark:text-zinc-300">
                    {room.privacy === 'Public' ? (
                      <Globe className="w-2.5 h-2.5 text-emerald-500 dark:text-emerald-400" />
                    ) : (
                      <Lock className="w-2.5 h-2.5 text-[#F5B82E]" />
                    )}
                    {room.privacy}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#FF4657] font-bold font-mono-num ml-auto">
                    <Flame className="w-3 h-3 fill-[#FF4657]" />
                    <Users className="w-3 h-3 text-slate-500 dark:text-zinc-300" />
                    {room.members}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end justify-between gap-1.5 shrink-0">
                {(room.vipLevel || 0) > 0 && (
                  <span className="px-1.5 py-0.5 rounded vm-gloss-gold text-[8px] font-black inline-flex items-center gap-0.5">
                    <Crown className="w-2.5 h-2.5" /> VIP {room.vipLevel}
                  </span>
                )}
                <span className="px-2.5 py-1 rounded-full vm-gloss-red text-[9px] font-extrabold text-white">
                  Join
                </span>
              </div>
            </button>
          ))
        )}
      </div>

      {/* CREATE ROOM MODAL */}
      {showCreateModal && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateRoom}
            className="w-full vm-card-gold rounded-3xl p-4 space-y-3 max-h-[88vh] overflow-y-auto no-scrollbar"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-amber-700 dark:text-[#FFE07D]">
                Create Party Room
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="w-7 h-7 rounded-full bg-slate-200 dark:bg-white/10 flex items-center justify-center text-slate-900 dark:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="text-[10px] text-slate-600 dark:text-zinc-400 block mb-1">
                Room Name
              </label>
              <input
                type="text"
                required
                value={newRoomTitle}
                onChange={(e) => setNewRoomTitle(e.target.value)}
                placeholder="Enter room name..."
                className="w-full h-9 rounded-xl vm-input px-3 text-xs"
              />
            </div>

            <div>
              <label className="text-[10px] text-slate-600 dark:text-zinc-400 block mb-1">
                Room Category
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    'Audio Room',
                    'Party Room',
                    'Music Room',
                    'Gaming Room',
                    'Public Room',
                    'Private Room',
                  ] as RoomCategoryType[]
                ).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setNewRoomType(cat)}
                    className={`py-1.5 rounded-xl text-[10px] font-bold ${
                      newRoomType === cat
                        ? 'vm-gloss-red text-white'
                        : 'vm-gloss-dark-btn text-slate-700 dark:text-zinc-300'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[10px] text-slate-600 dark:text-zinc-400 block mb-1">
                Privacy
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Public', 'Private', 'Friends Only'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setNewRoomPrivacy(p)}
                    className={`py-1.5 rounded-xl text-[10px] font-bold ${
                      newRoomPrivacy === p
                        ? 'vm-gloss-gold'
                        : 'vm-gloss-dark-btn text-slate-700 dark:text-zinc-300'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[10px] text-slate-600 dark:text-zinc-400 block mb-1">
                Room Interior Theme
              </label>
              <div className="grid grid-cols-5 gap-1">
                {ROOM_BACKGROUNDS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => setNewRoomBg(bg.id)}
                    className={`py-1.5 rounded-xl text-[9px] font-bold ${
                      newRoomBg === bg.id
                        ? 'vm-gloss-red text-white'
                        : 'vm-gloss-dark-btn text-slate-700 dark:text-zinc-300'
                    }`}
                  >
                    {bg.id}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[10px] text-slate-600 dark:text-zinc-400 block mb-1">
                Topic
              </label>
              <input
                type="text"
                value={newRoomTopic}
                onChange={(e) => setNewRoomTopic(e.target.value)}
                placeholder="Open voice chat, music, Ludo..."
                className="w-full h-9 rounded-xl vm-input px-3 text-xs"
              />
            </div>

            <button
              type="submit"
              className="w-full h-10 rounded-full vm-gloss-red font-bold text-xs text-white"
            >
              Launch Room as Host
            </button>
          </form>
        </div>
      )}

      {/* JOIN BY ROOM ID MODAL */}
      {showJoinById && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-5">
          <form
            onSubmit={handleJoinByCode}
            className="w-full vm-card rounded-3xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-slate-900 dark:text-white">
                Join Room by ID
              </h2>
              <button
                type="button"
                onClick={() => setShowJoinById(false)}
                className="w-7 h-7 rounded-full bg-slate-200 dark:bg-white/10 flex items-center justify-center text-slate-900 dark:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-zinc-400">
              Enter the 6-digit Room ID shared by the Room Host.
            </p>
            <input
              type="text"
              required
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Enter 6-digit Room ID..."
              className="w-full h-10 rounded-xl vm-input px-3.5 text-xs font-mono-num"
            />
            <button
              type="submit"
              className="w-full h-10 rounded-full vm-gloss-red font-bold text-xs text-white"
            >
              Join Room
            </button>
          </form>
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
