import React, { useState } from 'react';
import {
  Search,
  Plus,
  Flame,
  Users,
  Lock,
  Globe,
  Crown,
  ChevronRight,
  DoorOpen,
  X,
} from 'lucide-react';
import { GiftItem, RoomCategoryType, RoomItem, ScreenId, UserProfile } from '../types';
import { PORTRAITS, ROOMS_DATA } from '../data/mockData';
import { RoomEmblemIcon, VerifiedBadge } from '../components/VidMateBrand';
import { RoomInteriorView } from './RoomInteriorModal';
import { createBackendSession, createServerRoom } from '../services/permissionsApi';

interface RoomsModuleProps {
  user: UserProfile;
  coins: number;
  onSpendCoins: (gift: GiftItem, count?: number) => boolean;
  onNavigate: (screen: ScreenId) => void;
}

const ROOM_FILTERS = [
  'All',
  'Audio',
  'Party',
  'Music',
  'Chat',
  'Gaming',
  'PK',
  'Public',
  'Private',
  'Friends',
] as const;

const EXTRA_ROOMS: RoomItem[] = [
  {
    id: 'r5',
    roomCode: '619204',
    title: 'VIP Friends Lounge 💜',
    members: 64,
    category: 'Chat',
    roomType: 'Private Room',
    emblem: 'heart',
    hostName: 'Ayesha Khan',
    hostAvatar: PORTRAITS.ayesha,
    hostLevel: 94,
    topic: 'Close Friends Voice Hangout',
    announcement: 'Friends Only room — drop a heart on entry!',
    privacy: 'Friends Only',
    entryApproval: true,
    chatEnabled: true,
    giftsEnabled: true,
    seatRequestsEnabled: true,
  },
  {
    id: 'r6',
    roomCode: '305812',
    title: 'Midnight Chat & Chill ✨',
    members: 112,
    category: 'Chat',
    roomType: 'Public Room',
    emblem: 'mic',
    hostName: 'Zain',
    hostAvatar: PORTRAITS.zain,
    hostLevel: 78,
    topic: 'Open Topic Voice Chat',
    announcement: 'Everyone is welcome to join open mic seats.',
    privacy: 'Public',
    entryApproval: false,
    chatEnabled: true,
    giftsEnabled: true,
    seatRequestsEnabled: true,
  },
];

export const RoomsModuleScreen: React.FC<RoomsModuleProps> = ({
  user,
  coins,
  onSpendCoins,
  onNavigate,
}) => {
  const [rooms, setRooms] = useState<RoomItem[]>([...ROOMS_DATA, ...EXTRA_ROOMS]);
  const [activeFilter, setActiveFilter] = useState<(typeof ROOM_FILTERS)[number]>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeRoom, setActiveRoom] = useState<RoomItem | null>(null);

  // Create Room & Join by ID modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinById, setShowJoinById] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [newRoomTitle, setNewRoomTitle] = useState('Royal Party Room 💜');
  const [newRoomType, setNewRoomType] = useState<RoomCategoryType>('Party Room');
  const [newRoomPrivacy, setNewRoomPrivacy] = useState<'Public' | 'Private' | 'Friends Only'>('Public');
  const [newRoomTopic, setNewRoomTopic] = useState('Music, Chat & Fun');
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1900);
  };

  const handleOpenRoom = async (room: RoomItem) => {
    const isHost = room.hostName.toLowerCase().includes(user.name.split(' ')[0].toLowerCase());
    await createBackendSession({
      userId: user.id,
      username: user.name,
      role: isHost ? 'HOST' : 'GUEST',
      guestApproved: isHost,
    }).catch(() => {});
    setActiveRoom(room);
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const created: RoomItem = {
      id: `r-${Date.now()}`,
      roomCode: code,
      title: newRoomTitle.trim() || 'My Royal Room',
      members: 1,
      category: newRoomType.includes('Music')
        ? 'Popular'
        : newRoomType.includes('Party')
        ? 'Party'
        : 'Chat',
      roomType: newRoomType,
      emblem: newRoomType.includes('Music')
        ? 'mic'
        : newRoomType.includes('Party')
        ? 'heart'
        : 'quill',
      hostName: user.name,
      hostAvatar: user.avatar,
      hostLevel: user.level,
      topic: newRoomTopic.trim() || 'Open Mic & Friends',
      announcement: `Welcome to ${newRoomTitle.trim() || 'My Royal Room'}!`,
      privacy: newRoomPrivacy,
      entryApproval: newRoomPrivacy !== 'Public',
      chatEnabled: true,
      giftsEnabled: true,
      seatRequestsEnabled: true,
    };

    await createBackendSession({
      userId: user.id,
      username: user.name,
      role: 'HOST',
      guestApproved: true,
    }).catch(() => {});

    const serverRoom = await createServerRoom({
      title: created.title,
      roomType: created.roomType,
      privacy: created.privacy,
    }).catch(() => null);

    const finalRoom = serverRoom
      ? { ...created, id: serverRoom.id, roomCode: serverRoom.roomCode }
      : created;

    setRooms((prev) => [finalRoom, ...prev]);
    setShowCreateModal(false);
    setActiveRoom(finalRoom);
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const match = rooms.find((r) => r.roomCode === joinCode.trim());
    if (!match) {
      notify('No room found with that ID');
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
        coins={coins}
        onExit={() => setActiveRoom(null)}
        onSpendCoins={(g) => onSpendCoins(g, 1)}
        onNavigate={onNavigate}
      />
    );
  }

  const visibleRooms = rooms.filter((r) => {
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
    if (activeFilter === 'Music') return r.roomType === 'Music Room';
    if (activeFilter === 'Chat') return r.category === 'Chat' || r.roomType === 'Public Room';
    if (activeFilter === 'Gaming') return r.roomType === 'Gaming Room' || r.title.includes('Gaming');
    if (activeFilter === 'PK') return r.category === 'PK';
    if (activeFilter === 'Public') return r.privacy === 'Public';
    if (activeFilter === 'Private') return r.privacy === 'Private';
    if (activeFilter === 'Friends') return r.privacy === 'Friends Only';
    return true;
  });

  return (
    <div className="relative flex-1 flex flex-col bg-[#060204] overflow-hidden">
      {/* ROOMS ONLY HEADER (No Video Live tabs or links) */}
      <header className="px-4 pt-3 pb-2 flex items-center justify-between gap-2 border-b border-purple-500/20">
        <div>
          <h1 className="text-base font-display font-extrabold text-white tracking-tight">
            Rooms
          </h1>
          <p className="text-[10px] text-purple-300">
            Audio, Party, Music, Chat & Gaming Rooms
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowJoinById(true)}
            className="px-2.5 py-1.5 rounded-full vm-gloss-dark-btn text-[10px] font-bold text-[#FFE07D] inline-flex items-center gap-1"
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
            className="w-full h-9 rounded-full vm-input pl-9 pr-3 text-xs text-white placeholder:text-zinc-500"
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
                  : 'vm-gloss-dark-btn text-zinc-300 hover:text-white'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* ROOM CARDS ONLY (Strictly zero video livestream feed cards) */}
      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2.5 no-scrollbar">
        {visibleRooms.length === 0 ? (
          <div className="vm-card rounded-2xl p-6 text-center text-xs text-zinc-400">
            No rooms match this filter. Try another category or create your own room!
          </div>
        ) : (
          visibleRooms.map((room) => (
            <button
              key={room.id}
              type="button"
              onClick={() => void handleOpenRoom(room)}
              className="w-full vm-card rounded-2xl p-3 flex items-center gap-3 text-left hover:brightness-110 transition-all"
            >
              <RoomEmblemIcon emblem={room.emblem} />

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-bold text-white truncate">
                    {room.title}
                  </span>
                  <span className="px-1.5 py-0.2 rounded bg-purple-900/80 border border-purple-400/50 text-[8px] font-extrabold text-[#FFE07D] shrink-0">
                    Lv.{room.hostLevel}
                  </span>
                </div>

                {/* Host Info + Room ID + Privacy */}
                <div className="mt-1 flex items-center gap-2 text-[10px] text-zinc-300">
                  <span className="inline-flex items-center gap-1 truncate">
                    <img
                      src={room.hostAvatar}
                      alt={room.hostName}
                      referrerPolicy="no-referrer"
                      className="w-3.5 h-3.5 rounded-full object-cover"
                    />
                    <span>{room.hostName}</span>
                    <VerifiedBadge className="w-2.5 h-2.5" />
                  </span>
                  <span className="text-zinc-600">·</span>
                  <span className="font-mono-num text-zinc-400">ID: {room.roomCode}</span>
                </div>

                {/* Room Type, Privacy & Participant Count */}
                <div className="mt-1 flex items-center gap-2 text-[10px]">
                  <span className="px-2 py-0.2 rounded-full bg-white/10 text-purple-200 font-semibold">
                    {room.roomType}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-zinc-300">
                    {room.privacy === 'Public' ? (
                      <Globe className="w-2.5 h-2.5 text-emerald-400" />
                    ) : (
                      <Lock className="w-2.5 h-2.5 text-[#F5B82E]" />
                    )}
                    {room.privacy}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#FF4657] font-bold font-mono-num ml-auto">
                    <Flame className="w-3 h-3 fill-[#FF4657]" />
                    <Users className="w-3 h-3 text-zinc-300" />
                    {room.members}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1 shrink-0">
                <span className="px-1.5 py-0.5 rounded vm-gloss-gold text-[8px] font-black inline-flex items-center gap-0.5">
                  <Crown className="w-2.5 h-2.5" /> VIP
                </span>
                <ChevronRight className="w-4 h-4 text-zinc-400" />
              </div>
            </button>
          ))
        )}
      </div>

      {/* CREATE ROOM MODAL */}
      {showCreateModal && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateRoom}
            className="w-full vm-card-gold rounded-3xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-[#FFE07D]">
                Create Room
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">Room Title</label>
              <input
                type="text"
                required
                value={newRoomTitle}
                onChange={(e) => setNewRoomTitle(e.target.value)}
                className="w-full h-9 rounded-xl vm-input px-3 text-xs text-white"
              />
            </div>

            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">Room Category</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    'Audio Room',
                    'Party Room',
                    'Music Room',
                    'Public Room',
                    'Private Room',
                    'Video Room',
                  ] as RoomCategoryType[]
                ).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setNewRoomType(cat)}
                    className={`py-1.5 rounded-xl text-[10px] font-bold ${
                      newRoomType === cat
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
              <label className="text-[10px] text-zinc-400 block mb-1">Privacy</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Public', 'Private', 'Friends Only'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setNewRoomPrivacy(p)}
                    className={`py-1.5 rounded-xl text-[10px] font-bold ${
                      newRoomPrivacy === p
                        ? 'vm-gloss-gold'
                        : 'vm-gloss-dark-btn text-zinc-300'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">Topic</label>
              <input
                type="text"
                value={newRoomTopic}
                onChange={(e) => setNewRoomTopic(e.target.value)}
                className="w-full h-9 rounded-xl vm-input px-3 text-xs text-white"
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
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-5">
          <form
            onSubmit={handleJoinByCode}
            className="w-full vm-card rounded-3xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-white">
                Join Room by ID
              </h2>
              <button
                type="button"
                onClick={() => setShowJoinById(false)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-zinc-400">
              Try <span className="text-[#FFE07D] font-mono-num">768943</span>,{' '}
              <span className="text-[#FFE07D] font-mono-num">542190</span>, or{' '}
              <span className="text-[#FFE07D] font-mono-num">883120</span>
            </p>
            <input
              type="text"
              required
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Enter 6-digit Room ID..."
              className="w-full h-10 rounded-xl vm-input px-3.5 text-xs text-white font-mono-num"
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
