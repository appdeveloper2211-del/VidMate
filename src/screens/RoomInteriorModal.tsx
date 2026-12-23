import React, { useEffect, useRef, useState } from 'react';
import {
  Minimize2,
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
  Shield,
  Users,
  Music2,
  Play,
  Pause,
  Square,
  Volume2,
  VolumeX,
  Trash2,
  UserPlus,
  UserMinus,
  Ban,
  Crown,
  Image as ImageIcon,
  X,
  Dice5,
  LogOut,
  Power,
  Hand,
  Flag,
} from 'lucide-react';
import {
  GiftItem,
  LudoGameState,
  RoomBackgroundTheme,
  RoomCategoryType,
  RoomItem,
  RoomMember,
  RoomMessage,
  RoomRole,
  RoomSeat,
  ScreenId,
  UserProfile,
} from '../types';
import {
  createDefaultRoomSeats,
  CURATED_ROOM_TRACKS,
  DEFAULT_AVATAR_SVG,
  ROOM_BACKGROUNDS,
  STORE_GIFTS,
} from '../data/mockData';
import {
  CrownIcon,
  GiftArtwork,
  VerifiedBadge,
  VidMateLogo,
} from '../components/VidMateBrand';
import { LudoBoardModal } from '../components/LudoBoardModal';
import {
  dispatchRoomControl,
  endRoomApi,
  fetchRoomDetailApi,
  heartbeatRoomApi,
  joinRoomApi,
  leaveRoomApi,
  searchRegisteredUsersApi,
  sendBeaconEndRoom,
  sendBeaconLeaveRoom,
  ServerRoom,
  ServerUserProfile,
  submitReportApi,
  subscribeRealtimeEvents,
} from '../services/permissionsApi';
import { agoraService, RtcStatusSnapshot } from '../services/agoraService';
import { toAgoraUid } from '../utils/agoraUid';
import { auth } from '../services/firebaseClient';
import {
  cleanupOwnStaleSessionsFirestore,
  submitReportToFirestore,
  toggleFollowInFirestore,
  touchRoomFirestore,
  updateRoomFirestore,
  uploadRoomBackgroundAsset,
} from '../services/firebaseDataService';

interface RoomInteriorProps {
  room: RoomItem;
  user: UserProfile;
  initialRole?: RoomRole;
  isRestoredFromMinimize?: boolean;
  coins: number;
  giftsCatalog?: GiftItem[];
  onMinimize?: (room: RoomItem, role: RoomRole) => void;
  onExit: (reason?: 'left' | 'ended') => void;
  onRoomUpdated?: (room: RoomItem) => void;
  onSpendCoins: (gift: GiftItem) => boolean;
  onNavigate: (screen: ScreenId) => void;
  onViewProfile?: (userId: string) => void;
}

function makeDefaultLudo(hostName: string, hostId?: string): LudoGameState {
  const colors: Array<'red' | 'green' | 'yellow' | 'blue'> = [
    'red',
    'green',
    'yellow',
    'blue',
  ];
  return {
    active: false,
    status: 'waiting',
    currentTurnIndex: 0,
    diceValue: null,
    rolledThisTurn: false,
    lastEvent: 'Waiting for host to start Ludo match',
    players: colors.map((color, idx) => ({
      color,
      name: idx === 0 ? hostName : `Seat ${idx + 1}`,
      uid: idx === 0 ? hostId : undefined,
      tokens: [0, 1, 2, 3].map((id) => ({ id, progress: -1 })),
    })),
  };
}

export const RoomInteriorView: React.FC<RoomInteriorProps> = ({
  room: initialRoom,
  user,
  initialRole = 'viewer',
  isRestoredFromMinimize = false,
  coins,
  giftsCatalog,
  onMinimize,
  onExit,
  onRoomUpdated,
  onSpendCoins,
  onNavigate,
  onViewProfile,
}) => {
  const [room, setRoom] = useState<RoomItem>(initialRoom);
  const [currentUserRole, setCurrentUserRole] = useState<RoomRole>(initialRole);
  const [isFollowing, setIsFollowing] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const isSelfHost =
    Boolean(room.hostId && (room.hostId === user.id || room.hostId === user.uid)) ||
    currentUserRole === 'host';

  const [seats, setSeats] = useState<RoomSeat[]>(() =>
    createDefaultRoomSeats({
      id: room.hostId || user.id,
      name: room.hostName,
      avatar: room.hostAvatar || DEFAULT_AVATAR_SVG,
      level: room.hostLevel,
      vipLevel: room.vipLevel || 0,
    })
  );
  const [members, setMembers] = useState<RoomMember[]>([
    {
      id: room.hostId || user.id,
      name: room.hostName,
      avatar: room.hostAvatar || DEFAULT_AVATAR_SVG,
      level: room.hostLevel,
      vipLevel: room.vipLevel || 0,
      role: 'host',
      muted: false,
      seatNumber: 1,
    },
  ]);
  const [seatRequests, setSeatRequests] = useState<RoomMember[]>([]);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [myMicMuted, setMyMicMuted] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [micPermDenied, setMicPermDenied] = useState(false);
  const [rtcSnapshot, setRtcSnapshot] = useState<RtcStatusSnapshot | null>(null);
  const [roomRtcReady, setRoomRtcReady] = useState(false);
  const [speakingUids, setSpeakingUids] = useState<number[]>([]);
  const [requestedSeatPending, setRequestedSeatPending] = useState(false);
  const minimizingRef = useRef(false);
  const lastLocalMicToggleAtRef = useRef(0);
  const latestCanSpeakRef = useRef(false);

  // Modals & Controls
  const [showHostControl, setShowHostControl] = useState(false);
  const [hostTab, setHostTab] = useState<
    'members' | 'seats' | 'mics' | 'room' | 'background' | 'music' | 'safety'
  >('members');
  const [showGiftModal, setShowGiftModal] = useState(false);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [showLudoModal, setShowLudoModal] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('Inappropriate voice or chat behavior');
  const [reportBusy, setReportBusy] = useState(false);
  const activeGifts = giftsCatalog && giftsCatalog.length > 0 ? giftsCatalog : STORE_GIFTS;
  const [ludoState, setLudoState] = useState<LudoGameState>(() =>
    makeDefaultLudo(room.hostName, room.hostId)
  );
  const [floatingGift, setFloatingGift] = useState<{
    gift: GiftItem;
    sender: string;
    key: number;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Invite search users
  const [inviteQuery, setInviteQuery] = useState('');
  const [registeredUsers, setRegisteredUsers] = useState<ServerUserProfile[]>([]);

  // Co-Host permission toggles for promotion
  const [grantMics, setGrantMics] = useState(true);
  const [grantSeats, setGrantSeats] = useState(true);
  const [grantChat, setGrantChat] = useState(true);

  // Room Background Draft (Live Preview + Save & Apply — Host Only)
  const [draftBgTheme, setDraftBgTheme] = useState<RoomBackgroundTheme>(
    room.backgroundTheme || 'Royal'
  );
  const [draftBgUrl, setDraftBgUrl] = useState<string>(room.backgroundUrl || '');
  const [savingBg, setSavingBg] = useState(false);

  // Music Player (Curated + Gallery Audio ONLY — Zero YouTube)
  const [musicQueue, setMusicQueue] = useState<
    Array<{
      id: string;
      title: string;
      artist: string;
      source: 'Curated' | 'Gallery';
      audioUrl?: string;
      freqSequence?: number[];
    }>
  >(() =>
    CURATED_ROOM_TRACKS.map((t) => ({
      id: t.id,
      title: t.title,
      artist: t.artist,
      source: 'Curated',
      freqSequence: t.freqSequence,
    }))
  );
  const [currentTrackIdx, setCurrentTrackIdx] = useState(0);
  const [isPlayingMusic, setIsPlayingMusic] = useState(false);
  const [musicVolume, setMusicVolume] = useState(70);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const synthTimerRef = useRef<number | null>(null);

  const isUserMatch = (id?: string) =>
    Boolean(id && (id === user.id || (Boolean(user.uid) && id === user.uid)));

  const isAuthorized =
    isSelfHost ||
    currentUserRole === 'admin' ||
    currentUserRole === 'co-host' ||
    currentUserRole === 'moderator';

  const isSeatedParticipant = seats.some(
    (s) => isUserMatch(s.occupantId) && s.seatNumber > 1
  );
  const canSpeak = isAuthorized || currentUserRole === 'participant' || isSeatedParticipant;
  latestCanSpeakRef.current = canSpeak;

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const applyServerSnapshot = (srv: ServerRoom) => {
    const updatedRoom: RoomItem = {
      ...room,
      title: srv.title,
      announcement: srv.announcement,
      privacy: srv.privacy,
      chatEnabled: srv.chatEnabled,
      giftsEnabled: srv.giftsEnabled,
      seatRequestsEnabled: srv.seatRequestsEnabled,
      members: srv.membersCount,
      backgroundTheme: srv.backgroundTheme,
      backgroundUrl: srv.backgroundUrl || undefined,
      ludoEnabled: srv.ludoEnabled,
    };
    setRoom(updatedRoom);
    onRoomUpdated?.(updatedRoom);
    setSeats(srv.seats);
    setMembers(
      srv.members.map((m) => ({
        id: m.id,
        name: m.name,
        avatar: m.avatar || DEFAULT_AVATAR_SVG,
        level: m.level,
        vipLevel: m.vipLevel,
        role: m.role,
        muted: m.muted,
        banned: m.banned,
        seatNumber: m.seatNumber,
      }))
    );
    setSeatRequests(
      srv.seatRequests.map((r) => ({
        id: r.userId,
        name: r.name,
        avatar: r.avatar || DEFAULT_AVATAR_SVG,
        level: r.level,
        vipLevel: 0,
        role: 'viewer',
        muted: false,
      }))
    );
    setMessages(srv.messages);
    if (srv.ludoState) setLudoState(srv.ludoState);

    const me = srv.members.find((m) => isUserMatch(m.id));
    if (isUserMatch(srv.hostId)) {
      setCurrentUserRole('host');
    } else if (me) {
      setCurrentUserRole(me.role);
    }
    const mySeat = srv.seats.find((s) => isUserMatch(s.occupantId));
    const serverMuted = me?.muted ?? mySeat?.muted;
    const recentlyToggledLocally = Date.now() - lastLocalMicToggleAtRef.current < 3000;
    if (typeof serverMuted === 'boolean' && !recentlyToggledLocally && serverMuted !== myMicMuted) {
      setMyMicMuted(serverMuted);
      void agoraService.setRoomMicMuted(serverMuted);
    }
  };

  // Keep device screen awake while inside an active Party Room
  useEffect(() => {
    let sentinel: { release?: () => Promise<void> } | null = null;
    let disposed = false;

    const acquireWakeLock = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        if (nav.wakeLock && document.visibilityState === 'visible' && !disposed) {
          sentinel = await nav.wakeLock.request('screen');
        }
      } catch {
        // Ignore unsupported browser or power-saver restrictions
      }
    };

    void acquireWakeLock();
    const onVisChange = () => {
      if (document.visibilityState === 'visible') void acquireWakeLock();
    };
    document.addEventListener('visibilitychange', onVisChange);

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisChange);
      if (sentinel?.release) {
        void sentinel.release().catch(() => {});
      }
    };
  }, [room.id]);

  // Subscribe to real Agora volume-indicator & local mic amplitude for active speaker rings
  useEffect(() => {
    return agoraService.subscribeActiveSpeakers(setSpeakingUids);
  }, []);

  // Join room cleanly once on mount (unless restored from minimized mini-bar) and leave cleanly on non-minimize unmount
  useEffect(() => {
    let active = true;
    minimizingRef.current = false;
    setRoomRtcReady(false);
    const init = async () => {
      let srv: Awaited<ReturnType<typeof joinRoomApi>> = null;
      if (!isRestoredFromMinimize) {
        srv = await joinRoomApi(room.id, {
          roomCode: room.roomCode,
          channelName: `room_${room.roomCode}`,
          title: room.title,
          category: room.category,
          privacy: room.privacy,
          hostId: room.hostId,
          hostName: room.hostName,
          hostAvatar: room.hostAvatar,
          backgroundTheme: room.backgroundTheme,
          backgroundUrl: room.backgroundUrl,
        });
        if (active && srv) {
          applyServerSnapshot(srv);
        } else if (active) {
          // Local fallback join message once
          setMembers((prev) =>
            prev.some((m) => m.id === user.id)
              ? prev
              : [
                  ...prev,
                  {
                    id: user.id,
                    name: user.name,
                    avatar: user.avatar || DEFAULT_AVATAR_SVG,
                    level: user.level,
                    vipLevel: user.vipLevel,
                    role: isSelfHost ? 'host' : 'viewer',
                    muted: false,
                  },
                ]
          );
          setMessages((prev) =>
            prev.some((m) => m.text === `${user.name} joined this room.`)
              ? prev
              : [
                  ...prev,
                  {
                    id: `join-${Date.now()}`,
                    user: user.name,
                    text: `${user.name} joined this room.`,
                    type: 'system',
                  },
                ]
          );
        }
      }

      const initialCanSpeak =
        latestCanSpeakRef.current ||
        Boolean(srv?.hostId && isUserMatch(srv.hostId)) ||
        Boolean(
          srv?.members?.some(
            (m) =>
              isUserMatch(m.id) &&
              (m.role === 'host' || m.role === 'co-host' || m.role === 'admin' || m.role === 'moderator' || m.role === 'participant')
          )
        );

      const snap = await agoraService.joinAudioRoom({
        roomId: room.id,
        roomCode: room.roomCode,
        userId: user.uid || user.id,
        canSpeak: initialCanSpeak,
        onStatusChange: (nextSnap) => {
          if (!active) return;
          setRtcSnapshot(nextSnap);
          if (typeof nextSnap.permissionDenied === 'boolean') {
            setMicPermDenied(nextSnap.permissionDenied);
          }
          if (typeof nextSnap.speakerMuted === 'boolean') {
            setSpeakerMuted(nextSnap.speakerMuted);
          }
        },
      });
      if (active) {
        setRtcSnapshot(snap);
        setRoomRtcReady(true);
        if (typeof snap.permissionDenied === 'boolean') {
          setMicPermDenied(snap.permissionDenied);
        }
        if (latestCanSpeakRef.current && snap.role !== 'publisher') {
          void agoraService.updateAudioRoomRole(true);
        }
      }
    };
    void init();

    const fsKeepaliveTimer = isSelfHost
      ? setInterval(() => {
          void touchRoomFirestore(room.id);
        }, 120000)
      : null;

    const onPageHide = () => {
      if (minimizingRef.current) return;
      if (isSelfHost) {
        sendBeaconEndRoom(room.id);
        void updateRoomFirestore(room.id, { status: 'closed' });
      } else {
        sendBeaconLeaveRoom(room.id);
      }
    };
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);

    return () => {
      active = false;
      setRoomRtcReady(false);
      if (fsKeepaliveTimer) clearInterval(fsKeepaliveTimer);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
      if (!minimizingRef.current) {
        void agoraService.leaveAudioRoom();
        void leaveRoomApi(room.id).catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.id]);

  // Dynamically upgrade/downgrade Agora RTC publisher role when seated/removed/promoted (after join completes)
  useEffect(() => {
    if (!roomRtcReady) return;
    void agoraService.updateAudioRoomRole(canSpeak).then((res) => {
      if (res.permissionDenied) {
        setMicPermDenied(true);
        setMyMicMuted(true);
        void agoraService.setRoomMicMuted(true);
      } else if (res.ok && canSpeak) {
        setMicPermDenied(false);
      }
    });
  }, [canSpeak, roomRtcReady]);

  // Subscribe to real-time SSE room updates + 5s fallback poll + 15s presence heartbeat
  useEffect(() => {
    let cancelled = false;
    const pollRoom = async () => {
      const srv = await fetchRoomDetailApi(room.id);
      if (cancelled) return;
      if (!srv || srv.status === 'closed') {
        if (!isSelfHost) {
          notify('Host ended the Party Room');
          await agoraService.leaveAudioRoom();
          onExit('ended');
        }
        return;
      }
      applyServerSnapshot(srv);
    };
    const unsubSse = subscribeRealtimeEvents({
      onRoomUpdated: (data) => {
        if (data?.roomId !== room.id) return;
        if (data.status === 'closed') {
          if (!isSelfHost) {
            notify('Host ended the Party Room');
            void agoraService.leaveAudioRoom();
            onExit('ended');
          }
          return;
        }
        if (data.room) {
          applyServerSnapshot(data.room as ServerRoom);
        } else {
          void pollRoom();
        }
      },
    });
    const timer = window.setInterval(() => void pollRoom(), 5000);
    const hbTimer = window.setInterval(() => {
      void heartbeatRoomApi(room.id);
    }, 15000);
    return () => {
      cancelled = true;
      unsubSse();
      window.clearInterval(timer);
      window.clearInterval(hbTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.id, isSelfHost]);

  // Real Audio Playback effect (HTML5 Audio for Gallery files + Web Audio for Curated tracks)
  useEffect(() => {
    const track = musicQueue[currentTrackIdx];
    if (synthTimerRef.current) {
      window.clearInterval(synthTimerRef.current);
      synthTimerRef.current = null;
    }

    if (!isPlayingMusic || !track) {
      audioElRef.current?.pause();
      return;
    }

    if (track.source === 'Gallery' && track.audioUrl && audioElRef.current) {
      audioElRef.current.src = track.audioUrl;
      audioElRef.current.volume = musicVolume / 100;
      void audioElRef.current.play().catch(() => {});
      return;
    }

    // Curated ambient chord loop using browser Web Audio API
    let ctx: AudioContext | null = null;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
        const seq = track.freqSequence || [261.63, 329.63, 392.0, 493.88];
        let step = 0;
        const playNote = () => {
          if (!ctx) return;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = seq[step % seq.length];
          gain.gain.value = (musicVolume / 100) * 0.04;
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.55);
          osc.stop(ctx.currentTime + 0.56);
          step += 1;
        };
        playNote();
        synthTimerRef.current = window.setInterval(playNote, 650);
      }
    } catch {
      // Ignore WebAudio restrictions
    }

    return () => {
      if (synthTimerRef.current) {
        window.clearInterval(synthTimerRef.current);
        synthTimerRef.current = null;
      }
      if (ctx) void ctx.close().catch(() => {});
    };
  }, [isPlayingMusic, currentTrackIdx, musicQueue, musicVolume]);

  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.volume = musicVolume / 100;
    }
  }, [musicVolume]);

  const verifyRoomControl = async (
    action: string,
    payload: Record<string, unknown> = {}
  ): Promise<ServerRoom | null> => {
    const res = await dispatchRoomControl(room.id, action, payload);
    if (!res.ok) {
      notify(res.error || `Permission denied (${res.status})`);
      return null;
    }
    if (res.room) {
      applyServerSnapshot(res.room);
      return res.room;
    }
    return null;
  };

  const handleLeaveRoom = async () => {
    setIsPlayingMusic(false);
    await leaveRoomApi(room.id).catch(() => {});
    await agoraService.leaveAudioRoom();
    onExit('left');
  };

  const handleConfirmEndRoom = async () => {
    if (!isSelfHost) {
      notify('Only the Room Host can end this room');
      return;
    }
    setIsPlayingMusic(false);
    const res = await endRoomApi(room.id);
    if (!res.ok && res.status !== 404) {
      if (res.error) notify(res.error);
      return;
    }
    await Promise.all([
      updateRoomFirestore(room.id, { status: 'closed' }),
      cleanupOwnStaleSessionsFirestore(user.uid || user.id, {
        cleanLive: false,
        cleanRooms: true,
      }),
    ]);
    await agoraService.leaveAudioRoom();
    setShowEndConfirm(false);
    onExit('ended');
  };

  const handleCopyRoomId = () => {
    navigator.clipboard?.writeText(room.roomCode).catch(() => {});
    setCopiedId(true);
    notify(`Copied Room ID: ${room.roomCode}`);
    setTimeout(() => setCopiedId(false), 1500);
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room.chatEnabled && !isAuthorized) {
      notify('Chat is currently disabled by Host');
      return;
    }
    const text = chatDraft.trim();
    if (!text) return;
    setChatDraft('');
    const updated = await verifyRoomControl('chat', { text });
    if (!updated) {
      setMessages((prev) => [
        ...prev.slice(-40),
        {
          id: `rm-${Date.now()}`,
          user: user.name,
          badge: isSelfHost ? '👑' : undefined,
          text,
          type: 'chat',
        },
      ]);
    }
  };

  const handleRequestSeat = async () => {
    if (!room.seatRequestsEnabled) {
      notify('Seat requests are disabled by Host');
      return;
    }
    const updated = await verifyRoomControl('request_seat');
    setRequestedSeatPending(true);
    if (!updated) {
      setSeatRequests((prev) =>
        prev.some((r) => r.id === user.id)
          ? prev
          : [
              ...prev,
              {
                id: user.id,
                name: user.name,
                avatar: user.avatar || DEFAULT_AVATAR_SVG,
                level: user.level,
                vipLevel: user.vipLevel,
                role: 'viewer',
                muted: false,
              },
            ]
      );
    }
    notify('Seat request sent to Host');
  };

  const handleLeaveSeat = async () => {
    await verifyRoomControl('leave_seat');
    setSeats((prev) =>
      prev.map((s) =>
        isUserMatch(s.occupantId) && s.seatNumber > 1
          ? {
              ...s,
              occupantId: undefined,
              occupantName: undefined,
              occupantAvatar: undefined,
              occupantLevel: undefined,
              vipLevel: undefined,
            }
          : s
      )
    );
    if (!isSelfHost) setCurrentUserRole('viewer');
    setRequestedSeatPending(false);
    notify('Left speaker seat');
  };

  const handleToggleOwnMic = async () => {
    lastLocalMicToggleAtRef.current = Date.now();
    const next = !myMicMuted;
    const micRes = await agoraService.setRoomMicMuted(next);
    if (micRes.permissionDenied) {
      setMicPermDenied(true);
      setMyMicMuted(true);
      if (micRes.error) notify(micRes.error);
      return;
    }
    setMicPermDenied(false);
    setMyMicMuted(micRes.muted);
    await verifyRoomControl('own_mic', { muted: micRes.muted });
  };

  const handleSendRoomGift = (gift: GiftItem) => {
    if (!room.giftsEnabled) {
      notify('Gifts are disabled in this room');
      return;
    }
    const ok = onSpendCoins(gift);
    if (!ok) {
      notify('Insufficient coins — opening Wallet');
      setShowGiftModal(false);
      setTimeout(() => onNavigate('wallet'), 600);
      return;
    }
    setFloatingGift({ gift, sender: user.name, key: Date.now() });
    setMessages((prev) => [
      ...prev.slice(-40),
      {
        id: `gf-${Date.now()}`,
        user: user.name,
        badge: '🎁',
        text: gift.effectLabel,
        type: 'gift',
      },
    ]);
    setShowGiftModal(false);
    void verifyRoomControl('gift', { giftId: gift.id });
  };

  const handleSeatClick = async (seat: RoomSeat) => {
    if (seat.occupantId && onViewProfile) {
      if (!isSelfHost) {
        onViewProfile(seat.occupantId);
        return;
      }
    }
    if (seat.locked) {
      if (isAuthorized) {
        await verifyRoomControl('unlock_seat', { seatNumber: seat.seatNumber });
        setSeats((prev) =>
          prev.map((s) =>
            s.seatNumber === seat.seatNumber ? { ...s, locked: false } : s
          )
        );
        notify(`Seat #${seat.seatNumber} unlocked`);
      } else {
        notify(`Seat #${seat.seatNumber} is locked`);
      }
      return;
    }
    if (!seat.occupantId) {
      if (isSelfHost) {
        setShowHostControl(true);
        setHostTab('seats');
      } else if (!isSeatedParticipant) {
        await handleRequestSeat();
      }
    } else if (isSelfHost && seat.seatNumber !== 1) {
      setShowHostControl(true);
      setHostTab('seats');
    }
  };

  const handleGalleryBackgroundUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !isSelfHost) return;
    setSavingBg(true);
    try {
      let url = '';
      if (auth.currentUser) {
        url = await uploadRoomBackgroundAsset(room.id, file);
      } else {
        url = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(file);
        });
      }
      setDraftBgUrl(url);
      notify('Background image ready — tap Save & Apply');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to upload background');
    } finally {
      setSavingBg(false);
    }
  };

  const handleApplyBackground = async () => {
    if (!isSelfHost) {
      notify('Only the Room Host can customize room background');
      return;
    }
    await verifyRoomControl('update_background', {
      backgroundTheme: draftBgTheme,
      backgroundUrl: draftBgUrl,
    });
    void updateRoomFirestore(room.id, {
      backgroundTheme: draftBgTheme,
      backgroundUrl: draftBgUrl || undefined,
    });
    const nextRoom: RoomItem = {
      ...room,
      backgroundTheme: draftBgTheme,
      backgroundUrl: draftBgUrl || undefined,
    };
    setRoom(nextRoom);
    onRoomUpdated?.(nextRoom);
    notify('Room background applied');
  };

  const handleGalleryAudioPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);
    setMusicQueue((prev) => [
      ...prev,
      {
        id: `trk-${Date.now()}`,
        title: file.name.replace(/\.[^/.]+$/, ''),
        artist: 'Device Audio',
        source: 'Gallery',
        audioUrl: blobUrl,
      },
    ]);
    setCurrentTrackIdx(musicQueue.length);
    setIsPlayingMusic(true);
    notify(`Playing "${file.name}"`);
  };

  const handleLoadInviteCandidates = async (q: string) => {
    setInviteQuery(q);
    const list = await searchRegisteredUsersApi(q);
    setRegisteredUsers(
      list.filter((u) => u.id !== user.id && !members.some((m) => m.id === u.id))
    );
  };

  // Ludo actions (server-synced with clean local fallback)
  const dispatchLudo = async (
    command: 'start' | 'reset' | 'roll' | 'move',
    tokenId?: number
  ) => {
    const updated = await verifyRoomControl('ludo_action', { command, tokenId });
    if (updated?.ludoState) {
      setLudoState(updated.ludoState);
      return;
    }
    // Local deterministic fallback if room isn't persisted on backend
    setLudoState((prev) => {
      const next = structuredClone(prev);
      if (command === 'start') {
        const seated = seats.filter((s) => s.occupantName).slice(0, 4);
        const colors: Array<'red' | 'green' | 'yellow' | 'blue'> = [
          'red',
          'green',
          'yellow',
          'blue',
        ];
        return {
          active: true,
          status: 'playing',
          currentTurnIndex: 0,
          diceValue: null,
          rolledThisTurn: false,
          lastEvent: `${user.name} started Ludo!`,
          players: colors.map((color, idx) => ({
            color,
            name: seated[idx]?.occupantName || `Seat ${idx + 1}`,
            uid: seated[idx]?.occupantId,
            tokens: [0, 1, 2, 3].map((id) => ({ id, progress: -1 })),
          })),
        };
      }
      if (command === 'reset') {
        return makeDefaultLudo(room.hostName, room.hostId);
      }
      if (command === 'roll' && next.status === 'playing') {
        const val = Math.floor(Math.random() * 6) + 1;
        next.diceValue = val;
        next.rolledThisTurn = true;
        const p = next.players[next.currentTurnIndex];
        next.lastEvent = `${p.name} rolled ${val}!`;
        return next;
      }
      if (command === 'move' && next.status === 'playing' && next.diceValue) {
        const p = next.players[next.currentTurnIndex];
        const t = p.tokens.find((tk) => tk.id === tokenId) || p.tokens[0];
        if (t.progress === -1 && next.diceValue === 6) t.progress = 0;
        else if (t.progress >= 0) t.progress = Math.min(56, t.progress + next.diceValue);
        if (p.tokens.every((tk) => tk.progress >= 56)) {
          next.status = 'finished';
          next.winner = p.name;
          next.lastEvent = `🏆 ${p.name} won Ludo!`;
        } else {
          if (next.diceValue !== 6) {
            next.currentTurnIndex = (next.currentTurnIndex + 1) % next.players.length;
          }
          next.diceValue = null;
          next.rolledThisTurn = false;
          next.lastEvent = `${next.players[next.currentTurnIndex].name}'s turn`;
        }
        return next;
      }
      return prev;
    });
  };

  const activeThemeSpec =
    ROOM_BACKGROUNDS.find(
      (b) => b.id === (showHostControl && hostTab === 'background' ? draftBgTheme : room.backgroundTheme || 'Royal')
    ) || ROOM_BACKGROUNDS[0];

  const activeBgImage =
    showHostControl && hostTab === 'background'
      ? draftBgUrl
      : room.backgroundUrl || '';

  const isSeatSpeaking = (seat: RoomSeat) => {
    if (!seat.occupantId || seat.muted) return false;
    if (speakingUids.includes(toAgoraUid(seat.occupantId))) return true;
    if (isUserMatch(seat.occupantId)) {
      return speakingUids.includes(toAgoraUid(user.uid || user.id));
    }
    return false;
  };

  const topSeats = seats.slice(0, 3);
  const midSeats = seats.slice(3, 7);
  const lowSeats = seats.slice(7, 11);

  return (
    <div
      className={`relative flex-1 flex flex-col bg-gradient-to-b ${activeThemeSpec.gradientClass} overflow-hidden select-none`}
    >
      <audio ref={audioElRef} className="hidden" />

      {/* Custom Uploaded Background Image (Interior Only) */}
      {activeBgImage && (
        <img
          src={activeBgImage}
          alt="Room background"
          className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
        />
      )}

      {/* Animated Theatre Curtain & Radial Lighting */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none animate-pulse"
        style={{
          animationDuration: '5s',
          background: `radial-gradient(circle at 50% 32%, ${activeThemeSpec.glowColor}, transparent 54%), radial-gradient(circle at 0% 25%, ${activeThemeSpec.curtainColor}66, transparent 38%), radial-gradient(circle at 100% 25%, ${activeThemeSpec.curtainColor}66, transparent 38%)`,
        }}
      />

      {/* TOP HEADER: Minimize · Brand · Speaker/Leave/End + Host Controls */}
      <header className="relative z-20 px-3 pt-2 pb-1 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              minimizingRef.current = true;
              onMinimize?.(room, currentUserRole);
            }}
            aria-label="Minimize Room"
            title="Minimize Room"
            className="px-2.5 h-8 rounded-full bg-black/60 border border-white/20 flex items-center gap-1 text-[10px] font-bold text-white"
          >
            <Minimize2 className="w-3.5 h-3.5 text-[#FFE07D]" />
            <span>Minimize</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !speakerMuted;
              setSpeakerMuted(next);
              agoraService.setRoomSpeakerMuted(next);
              notify(next ? 'Room speaker muted' : 'Room speaker active');
            }}
            aria-label={speakerMuted ? 'Unmute Room Speaker' : 'Mute Room Speaker'}
            title={speakerMuted ? 'Unmute Room Speaker' : 'Mute Room Speaker'}
            className={`w-8 h-8 rounded-full border flex items-center justify-center ${
              speakerMuted
                ? 'bg-zinc-900 border-red-400/60 text-red-300'
                : 'bg-black/60 border-white/20 text-white'
            }`}
          >
            {speakerMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div className="pointer-events-none flex items-center justify-center">
          <VidMateLogo size="xs" showLiveBadge />
        </div>

        <div className="flex items-center gap-1.5">
          {isAuthorized && (
            <button
              type="button"
              onClick={() => setShowHostControl(true)}
              aria-label="Host Controls"
              className="w-8 h-8 rounded-full bg-black/60 border border-[#F5B82E]/60 flex items-center justify-center text-[#FFE07D]"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          )}
          {isSelfHost ? (
            <button
              type="button"
              onClick={() => setShowEndConfirm(true)}
              aria-label="End Room"
              className="px-2.5 h-8 rounded-full vm-gloss-red flex items-center gap-1 text-[10px] font-bold text-white"
            >
              <Power className="w-3.5 h-3.5" />
              <span>End</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowReportModal(true)}
                aria-label="Report Room"
                title="Report Room"
                className="w-8 h-8 rounded-full bg-black/60 border border-white/20 flex items-center justify-center text-red-300 hover:border-red-400"
              >
                <Flag className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleLeaveRoom()}
                aria-label="Leave Room"
                className="px-2.5 h-8 rounded-full bg-black/60 border border-white/20 flex items-center gap-1 text-[10px] font-bold text-zinc-200 hover:text-white"
              >
                <LogOut className="w-3.5 h-3.5 text-[#FF4657]" />
                <span>Leave</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* ROOM IDENTITY BANNER */}
      <div className="relative z-20 px-3 pt-1 pb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => room.hostId && onViewProfile?.(room.hostId)}
            className="w-11 h-11 rounded-2xl overflow-hidden border border-[#F5B82E]/60 shrink-0"
          >
            <img
              src={room.hostAvatar || DEFAULT_AVATAR_SVG}
              alt={room.hostName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </button>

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
                <span className="font-mono-num">{members.length} Online</span>
              </button>
              {!isSelfHost && (
                <button
                  type="button"
                  onClick={() => {
                    const next = !isFollowing;
                    setIsFollowing(next);
                    if (room.hostId) {
                      void toggleFollowInFirestore(room.hostId, room.hostName, next);
                    }
                  }}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    isFollowing ? 'vm-gloss-dark-btn text-white' : 'vm-gloss-red text-white'
                  }`}
                >
                  {isFollowing ? 'Following' : '+ Follow'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Room Type & Conditional Host Level Badge */}
        <div className="shrink-0 flex flex-col items-end gap-1">
          {room.hostLevel > 0 && (
            <div className="flex flex-col items-center px-2 py-1 rounded-2xl bg-gradient-to-b from-[#3d0e4b] to-[#1a0424] border border-[#F5B82E]/70">
              <CrownIcon className="w-8 h-4 -mb-0.5" />
              <span className="text-[9px] font-black text-[#FFE07D] font-mono-num">
                Lv.{room.hostLevel}
              </span>
            </div>
          )}
          {(isSelfHost || ludoState.status === 'playing') && (
            <button
              type="button"
              onClick={() => setShowLudoModal(true)}
              className="px-2.5 py-1 rounded-full vm-gloss-gold text-[9px] font-extrabold inline-flex items-center gap-1"
            >
              <Dice5 className="w-3 h-3" />
              <span>Ludo</span>
            </button>
          )}
        </div>
      </div>

      {/* Room Notice Bar + Audio Recovery */}
      <div className="relative z-20 mx-3 mb-1.5 px-2.5 py-1 rounded-full bg-black/55 border border-purple-500/35 flex items-center justify-between gap-2 text-[10px]">
        <span className="text-purple-200 truncate">
          <strong className="text-[#FFE07D]">Notice:</strong> {room.announcement}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {rtcSnapshot?.autoplayBlocked && (
            <button
              type="button"
              onClick={() => void agoraService.resumeAudioPlayback()}
              className="px-1.5 py-0.2 rounded vm-gloss-gold text-[8px] font-black animate-pulse"
            >
              Tap Audio
            </button>
          )}
          {micPermDenied && canSpeak && (
            <button
              type="button"
              onClick={() => void handleToggleOwnMic()}
              className="px-1.5 py-0.2 rounded bg-amber-600 text-[8px] font-bold text-white"
            >
              Allow Mic
            </button>
          )}
          {rtcSnapshot?.status === 'unconfigured' && (
            <span className="px-1.5 py-0.2 rounded bg-amber-900/80 border border-amber-400/50 text-[8px] font-bold text-amber-200">
              Agora Keys Missing
            </span>
          )}
          {rtcSnapshot?.status === 'connecting' && (
            <span className="px-1.5 py-0.2 rounded bg-zinc-800 text-[8px] font-bold text-zinc-200">
              Connecting Audio...
            </span>
          )}
          {rtcSnapshot?.status === 'error' && (
            <span className="px-1.5 py-0.2 rounded bg-red-950/85 border border-red-400/50 text-[8px] font-bold text-red-200">
              Audio Error
            </span>
          )}
          {rtcSnapshot?.status === 'connected' && (
            <span className="px-1.5 py-0.2 rounded bg-emerald-950/85 border border-emerald-400/40 text-[8px] font-bold text-emerald-300">
              Voice Live
            </span>
          )}
          <span className="px-1.5 py-0.2 rounded bg-purple-700/60 text-[8px] font-bold text-white uppercase">
            {currentUserRole}
          </span>
        </div>
      </div>

      {/* MULTI-TIER PARTY SEATS */}
      <div className="relative z-20 px-3 py-1 space-y-2">
        {/* Top Row: Seat 2 (Co-Host) | Seat 1 (Host Center) | Seat 3 (Admin) */}
        <div className="grid grid-cols-3 items-end gap-2 pt-1">
          {[topSeats[1], topSeats[0], topSeats[2]].map((seat, idx) => {
            if (!seat) return null;
            const isCenterHost = idx === 1;
            const speaking = isSeatSpeaking(seat);
            return (
              <button
                key={seat.seatNumber}
                type="button"
                onClick={() => void handleSeatClick(seat)}
                className={`flex flex-col items-center relative ${
                  isCenterHost ? '-mt-1' : 'pb-0.5'
                }`}
              >
                <div className="relative">
                  {isCenterHost && (
                    <CrownIcon className="w-10 h-6 mx-auto -mb-2 relative z-10" />
                  )}
                  {speaking && (
                    <>
                      <span
                        aria-hidden="true"
                        className="absolute -inset-2 rounded-full bg-gradient-to-tr from-emerald-400/35 via-violet-500/35 to-emerald-400/35 blur-sm pointer-events-none"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -inset-1.5 rounded-full border-2 border-emerald-400 animate-ping opacity-80 pointer-events-none"
                      />
                    </>
                  )}
                  <div
                    className={`rounded-full p-[2.5px] transition-all duration-150 ${
                      speaking
                        ? isCenterHost
                          ? 'w-16 h-16 bg-gradient-to-tr from-emerald-400 via-violet-400 to-[#FFE07D] ring-2 ring-emerald-400 shadow-[0_0_28px_rgba(52,211,153,0.95)]'
                          : 'w-12 h-12 bg-gradient-to-tr from-emerald-400 via-violet-400 to-[#FFE07D] ring-2 ring-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.9)]'
                        : isCenterHost
                        ? 'w-16 h-16 bg-gradient-to-tr from-[#E879F9] via-[#FFE07D] to-[#FF2436] shadow-[0_0_24px_rgba(232,121,249,0.75)]'
                        : 'w-12 h-12 bg-gradient-to-tr from-[#F5B82E] via-[#A855F7] to-[#FF3847]'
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
                        {seat.locked ? (
                          <Lock className="w-4 h-4 text-[#FFE07D]" />
                        ) : (
                          <Plus className="w-4 h-4 text-zinc-300" />
                        )}
                      </div>
                    )}
                  </div>

                  {speaking && (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 -left-0.5 px-1 h-3.5 rounded-full bg-black/85 border border-emerald-400/80 flex items-end gap-[1.5px] py-0.5"
                    >
                      <span className="w-[2px] h-2 bg-emerald-400 rounded-full vm-wave-bar-1" />
                      <span className="w-[2px] h-2.5 bg-violet-400 rounded-full vm-wave-bar-2" />
                      <span className="w-[2px] h-2 bg-emerald-400 rounded-full vm-wave-bar-3" />
                    </span>
                  )}

                  {seat.occupantId && (
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center border border-black ${
                        seat.muted
                          ? 'bg-[#E50914] text-white'
                          : speaking
                          ? 'bg-emerald-500 text-black shadow-[0_0_8px_rgba(52,211,153,0.95)]'
                          : 'bg-gradient-to-tr from-emerald-500 to-violet-600 text-white'
                      }`}
                    >
                      {seat.muted ? (
                        <MicOff className="w-2.5 h-2.5" />
                      ) : (
                        <Mic className="w-2.5 h-2.5" />
                      )}
                    </span>
                  )}
                </div>

                {seat.roleLabel && (
                  <span
                    className={`mt-1 px-2 py-0.2 rounded-full text-[8px] font-extrabold ${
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
                  {isCenterHost && (seat.occupantLevel || 0) > 0 && (
                    <VerifiedBadge className="w-2.5 h-2.5" />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Middle Row: Seats 4..7 */}
        <div className="grid grid-cols-4 gap-2">
          {midSeats.map((seat) => {
            const speaking = isSeatSpeaking(seat);
            return (
              <button
                key={seat.seatNumber}
                type="button"
                onClick={() => void handleSeatClick(seat)}
                className="flex flex-col items-center"
              >
                <div className="relative">
                  {speaking && (
                    <>
                      <span
                        aria-hidden="true"
                        className="absolute -inset-1.5 rounded-full bg-gradient-to-tr from-emerald-400/35 via-violet-500/35 to-emerald-400/35 blur-sm pointer-events-none"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -inset-1 rounded-full border-2 border-emerald-400 animate-ping opacity-80 pointer-events-none"
                      />
                    </>
                  )}
                  <div
                    className={`w-11 h-11 rounded-full p-[2px] transition-all duration-150 ${
                      speaking
                        ? 'bg-gradient-to-tr from-emerald-400 via-violet-400 to-[#FFE07D] ring-2 ring-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.9)]'
                        : 'bg-gradient-to-tr from-[#F5B82E] via-[#FF3847] to-[#A855F7]'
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
                      <div className="w-full h-full rounded-full bg-[#15041e] flex items-center justify-center">
                        {seat.locked ? (
                          <Lock className="w-3.5 h-3.5 text-[#FFE07D]" />
                        ) : (
                          <Plus className="w-3.5 h-3.5 text-purple-200" />
                        )}
                      </div>
                    )}
                  </div>
                  {(seat.occupantLevel || 0) > 0 && (
                    <span className="absolute -top-1 -left-1 px-1 rounded bg-purple-700 text-[7px] font-bold text-white border border-purple-300/50">
                      {seat.occupantLevel}
                    </span>
                  )}
                  {speaking && (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 -left-0.5 px-1 h-3.5 rounded-full bg-black/85 border border-emerald-400/80 flex items-end gap-[1.5px] py-0.5"
                    >
                      <span className="w-[2px] h-2 bg-emerald-400 rounded-full vm-wave-bar-1" />
                      <span className="w-[2px] h-2.5 bg-violet-400 rounded-full vm-wave-bar-2" />
                      <span className="w-[2px] h-2 bg-emerald-400 rounded-full vm-wave-bar-3" />
                    </span>
                  )}
                  {seat.occupantId && (
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center border border-black ${
                        seat.muted
                          ? 'bg-[#E50914] text-white'
                          : speaking
                          ? 'bg-emerald-500 text-black shadow-[0_0_8px_rgba(52,211,153,0.95)]'
                          : 'bg-gradient-to-tr from-emerald-500 to-violet-600 text-white'
                      }`}
                    >
                      {seat.muted ? (
                        <MicOff className="w-2.5 h-2.5" />
                      ) : (
                        <Mic className="w-2.5 h-2.5" />
                      )}
                    </span>
                  )}
                </div>
                <span className="mt-1 text-[9px] font-semibold text-zinc-200 truncate max-w-[66px]">
                  {seat.occupantName || `Seat ${seat.seatNumber}`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bottom Row: Seats 8..11 */}
        <div className="grid grid-cols-4 gap-2">
          {lowSeats.map((seat) => {
            const speaking = isSeatSpeaking(seat);
            return (
              <button
                key={seat.seatNumber}
                type="button"
                onClick={() => void handleSeatClick(seat)}
                className="flex flex-col items-center"
              >
                <div className="relative">
                  {speaking && (
                    <>
                      <span
                        aria-hidden="true"
                        className="absolute -inset-1.5 rounded-full bg-gradient-to-tr from-emerald-400/35 via-violet-500/35 to-emerald-400/35 blur-sm pointer-events-none"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -inset-1 rounded-full border-2 border-emerald-400 animate-ping opacity-80 pointer-events-none"
                      />
                    </>
                  )}
                  <div
                    className={`w-11 h-11 rounded-full flex items-center justify-center relative transition-all duration-150 ${
                      speaking
                        ? 'bg-[#1b0526]/90 border-2 border-emerald-400 ring-2 ring-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.9)]'
                        : seat.locked
                        ? 'bg-[#190524]/90 border-2 border-[#F5B82E]/75'
                        : 'bg-[#1b0526]/90 border-2 border-purple-400/75'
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
                  {speaking && (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 -left-0.5 px-1 h-3.5 rounded-full bg-black/85 border border-emerald-400/80 flex items-end gap-[1.5px] py-0.5"
                    >
                      <span className="w-[2px] h-2 bg-emerald-400 rounded-full vm-wave-bar-1" />
                      <span className="w-[2px] h-2.5 bg-violet-400 rounded-full vm-wave-bar-2" />
                      <span className="w-[2px] h-2 bg-emerald-400 rounded-full vm-wave-bar-3" />
                    </span>
                  )}
                  {seat.occupantId && (
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center border border-black ${
                        seat.muted
                          ? 'bg-[#E50914] text-white'
                          : speaking
                          ? 'bg-emerald-500 text-black shadow-[0_0_8px_rgba(52,211,153,0.95)]'
                          : 'bg-gradient-to-tr from-emerald-500 to-violet-600 text-white'
                      }`}
                    >
                      {seat.muted ? (
                        <MicOff className="w-2.5 h-2.5" />
                      ) : (
                        <Mic className="w-2.5 h-2.5" />
                      )}
                    </span>
                  )}
                </div>
                <span className="mt-1 px-2 py-0.2 rounded-full bg-purple-900/70 border border-purple-400/40 text-[9px] font-bold text-white truncate max-w-[70px]">
                  {seat.occupantName
                    ? seat.occupantName
                    : seat.locked
                    ? seat.minLevel > 0
                      ? `Lv.${seat.minLevel}`
                      : 'Locked'
                    : `Seat ${seat.seatNumber}`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* LIVE CHAT FEED */}
      <div className="relative z-20 flex-1 px-3 py-1.5 flex items-end justify-between gap-2 min-h-0">
        <div className="flex-1 h-full overflow-y-auto space-y-1 pr-1 no-scrollbar">
          {messages.length === 0 ? (
            <p className="text-[11px] text-zinc-400 italic">
              Say hello to start the room conversation.
            </p>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className="text-[11px] leading-snug">
                {msg.type === 'system' ? (
                  <span className="text-zinc-400 italic">{msg.text}</span>
                ) : (
                  <>
                    {msg.badge && <span className="mr-1">{msg.badge}</span>}
                    <span className="font-bold text-[#FFE07D]">{msg.user}: </span>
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
            ))
          )}
        </div>

        {/* Floating Gift Burst */}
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

      {/* STRICT ROLE-SEPARATED BOTTOM BAR */}
      <form
        onSubmit={handleSendChat}
        className="relative z-20 px-3 pb-3 pt-1 flex items-center gap-1.5 bg-gradient-to-t from-black via-black/90 to-transparent"
      >
        {/* 1. Send Message */}
        <div className="flex-1 relative">
          <input
            type="text"
            value={chatDraft}
            onChange={(e) => setChatDraft(e.target.value)}
            placeholder="Send message..."
            className="w-full h-9 rounded-full vm-input pl-3.5 pr-8 text-xs text-white placeholder:text-zinc-400"
          />
          <button
            type="button"
            onClick={() => setChatDraft((d) => `${d} 💜`.trimStart())}
            aria-label="Add Emoji"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-300 hover:text-[#FFE07D]"
          >
            <Smile className="w-4 h-4" />
          </button>
        </div>

        {/* 2. Gift / Gifting Box (Available to All Roles) */}
        <button
          type="button"
          onClick={() => setShowGiftModal(true)}
          aria-label="Send Gift"
          className="w-9 h-9 rounded-full vm-gloss-red flex items-center justify-center text-white shrink-0"
        >
          <Gift className="w-4 h-4" />
        </button>

        {/* 3. Role-Specific Actions */}
        {!isAuthorized && !isSeatedParticipant && (
          // VIEWER ONLY: Strictly Gift + Message + Request Seat
          <button
            type="button"
            onClick={() => void handleRequestSeat()}
            disabled={requestedSeatPending}
            className={`px-3 h-9 rounded-full text-[11px] font-extrabold shrink-0 inline-flex items-center gap-1 ${
              requestedSeatPending
                ? 'bg-zinc-800 text-zinc-400 border border-white/10'
                : 'vm-gloss-gold text-black'
            }`}
          >
            <Hand className="w-3.5 h-3.5" />
            <span>{requestedSeatPending ? 'Requested' : 'Request Seat'}</span>
          </button>
        )}

        {!isAuthorized && isSeatedParticipant && (
          // SEATED PARTICIPANT ONLY: Own Mic On/Off + Leave Seat (+ Gift + Message)
          <>
            <button
              type="button"
              onClick={() => void handleToggleOwnMic()}
              aria-label="Toggle My Mic"
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border ${
                myMicMuted
                  ? 'bg-[#E50914] text-white border-[#FF6B78]/70'
                  : 'bg-gradient-to-tr from-emerald-500 to-violet-600 text-white border-emerald-300/60 shadow-[0_0_12px_rgba(52,211,153,0.45)]'
              }`}
            >
              {myMicMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => void handleLeaveSeat()}
              className="px-2.5 h-9 rounded-full bg-zinc-800 border border-white/15 text-[10px] font-bold text-red-300 shrink-0"
            >
              Leave Seat
            </button>
          </>
        )}

        {isAuthorized && (
          // HOST / AUTHORIZED MODERATOR ONLY: Mic + Music + Background + Host Control
          <>
            <button
              type="button"
              onClick={() => void handleToggleOwnMic()}
              aria-label="Toggle Host Mic"
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border ${
                myMicMuted
                  ? 'bg-[#E50914] text-white border-[#FF6B78]/70'
                  : 'bg-gradient-to-tr from-emerald-500 to-violet-600 text-white border-emerald-300/60 shadow-[0_0_12px_rgba(52,211,153,0.45)]'
              }`}
            >
              {myMicMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            {isSelfHost && (
              <button
                type="button"
                onClick={() => {
                  setHostTab('background');
                  setShowHostControl(true);
                }}
                aria-label="Room Background"
                className="w-9 h-9 rounded-full vm-gloss-dark-btn flex items-center justify-center text-[#FFE07D] shrink-0"
              >
                <ImageIcon className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setHostTab('members');
                setShowHostControl(true);
              }}
              aria-label="Host Controls"
              className="px-2.5 h-9 rounded-full vm-gloss-gold text-[10px] font-extrabold shrink-0 inline-flex items-center gap-1"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Controls</span>
            </button>
          </>
        )}
      </form>

      {/* HOST CONTROL PANEL (Authorized Only) */}
      {showHostControl && isAuthorized && (
        <div className="absolute inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col">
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

          {/* Tabs */}
          <div className="px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-white/10">
            {(
              [
                { id: 'members', label: 'Members' },
                { id: 'seats', label: 'Seats' },
                { id: 'mics', label: 'Mics' },
                ...(isSelfHost
                  ? ([
                      { id: 'background', label: 'Background' },
                      { id: 'room', label: 'Room' },
                      { id: 'music', label: 'Music & Ludo' },
                      { id: 'safety', label: 'Safety' },
                    ] as const)
                  : []),
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setHostTab(t.id);
                  if (t.id === 'members') void handleLoadInviteCandidates('');
                }}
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
            {/* MEMBERS & SEAT REQUESTS */}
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
                            {req.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void verifyRoomControl('accept_seat', {
                                targetUserId: req.id,
                                targetUsername: req.name,
                              })
                            }
                            className="px-2.5 py-1 rounded-full bg-emerald-600 text-[10px] font-bold text-white"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void verifyRoomControl('reject_seat', {
                                targetUserId: req.id,
                              })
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

                {isSelfHost && (
                  <div className="vm-card rounded-2xl p-3 space-y-2">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <UserPlus className="w-3.5 h-3.5 text-[#FFE07D]" />
                      <span>Invite Registered Users</span>
                    </div>
                    <input
                      type="text"
                      value={inviteQuery}
                      onChange={(e) => void handleLoadInviteCandidates(e.target.value)}
                      placeholder="Search real user name or @handle..."
                      className="w-full h-8 rounded-xl vm-input px-3 text-xs text-white"
                    />
                    {registeredUsers.length === 0 ? (
                      <p className="text-[10px] text-zinc-400">
                        No other registered accounts available to invite yet.
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-28 overflow-y-auto no-scrollbar">
                        {registeredUsers.slice(0, 5).map((u) => (
                          <div key={u.id} className="flex items-center justify-between text-xs">
                            <span className="text-zinc-200 truncate">{u.name}</span>
                            <button
                              type="button"
                              onClick={() => {
                                notify(`Room invite sent to ${u.name}`);
                              }}
                              className="px-2.5 py-0.5 rounded-full vm-gloss-red text-[10px] font-bold text-white"
                            >
                              Invite
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {isSelfHost && (
                  <div className="vm-card rounded-2xl p-3 space-y-1.5">
                    <div className="text-[11px] font-bold text-zinc-300">
                      Co-Host Explicit Permission Grants
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setGrantMics((v) => !v)}
                        className={`py-1 rounded-lg font-bold ${
                          grantMics ? 'vm-gloss-red text-white' : 'bg-white/10 text-zinc-400'
                        }`}
                      >
                        Mics: {grantMics ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setGrantSeats((v) => !v)}
                        className={`py-1 rounded-lg font-bold ${
                          grantSeats ? 'vm-gloss-red text-white' : 'bg-white/10 text-zinc-400'
                        }`}
                      >
                        Seats: {grantSeats ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setGrantChat((v) => !v)}
                        className={`py-1 rounded-lg font-bold ${
                          grantChat ? 'vm-gloss-red text-white' : 'bg-white/10 text-zinc-400'
                        }`}
                      >
                        Mod: {grantChat ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-bold text-white">
                    Room Members ({members.filter((m) => !m.banned).length})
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
                            className="w-8 h-8 rounded-full object-cover"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {m.name}
                            </div>
                            <div className="text-[10px] text-purple-300 capitalize">
                              {m.role}
                            </div>
                          </div>
                        </div>

                        {m.role !== 'host' && (
                          <div className="flex items-center gap-1 flex-wrap justify-end">
                            {isSelfHost && (
                              <button
                                type="button"
                                onClick={() =>
                                  void verifyRoomControl('assign_role', {
                                    targetUserId: m.id,
                                    role: m.role === 'co-host' ? 'viewer' : 'co-host',
                                    grants: {
                                      canManageMics: grantMics,
                                      canManageSeats: grantSeats,
                                      canModerateChat: grantChat,
                                    },
                                  })
                                }
                                className="px-2 py-0.5 rounded bg-purple-800 text-[9px] font-bold text-white"
                              >
                                {m.role === 'co-host' ? 'Revoke Co-Host' : 'Co-Host'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                void verifyRoomControl('mute_participant', {
                                  targetUserId: m.id,
                                })
                              }
                              className="px-2 py-0.5 rounded bg-zinc-800 text-[9px] font-bold text-white"
                            >
                              {m.muted ? 'Unmute' : 'Mute'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void verifyRoomControl('remove_from_seat', {
                                  targetUserId: m.id,
                                })
                              }
                              title="Remove from seat"
                              className="p-1 rounded bg-orange-900/70 text-orange-300"
                            >
                              <UserMinus className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </>
            )}

            {/* SEATS */}
            {hostTab === 'seats' && (
              <div className="space-y-2.5">
                {seats.map((s) => (
                  <div
                    key={s.seatNumber}
                    className="vm-card rounded-2xl p-2.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">
                        Seat #{s.seatNumber} {s.occupantName ? `· ${s.occupantName}` : '· Empty'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void verifyRoomControl(s.locked ? 'unlock_seat' : 'lock_seat', {
                            seatNumber: s.seatNumber,
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-white/10 text-[10px] font-semibold text-white inline-flex items-center gap-1"
                      >
                        {s.locked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                        {s.locked ? 'Unlock' : 'Lock'}
                      </button>
                      {s.occupantId && s.seatNumber > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            void verifyRoomControl('remove_from_seat', {
                              targetUserId: s.occupantId,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-red-900/70 text-[10px] font-bold text-red-200"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* MICS */}
            {hostTab === 'mics' && (
              <div className="space-y-2.5">
                {seats
                  .filter((s) => s.occupantId)
                  .map((s) => (
                    <div
                      key={s.seatNumber}
                      className="vm-card rounded-2xl p-2.5 flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-bold text-white">
                        #{s.seatNumber} {s.occupantName}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void verifyRoomControl('mute_participant', {
                            targetUserId: s.occupantId,
                          })
                        }
                        className={`px-3 py-1 rounded-full text-[10px] font-bold ${
                          s.muted ? 'bg-zinc-700 text-zinc-200' : 'vm-gloss-red text-white'
                        }`}
                      >
                        {s.muted ? 'Muted (Tap Unmute)' : 'Mic Active (Mute)'}
                      </button>
                    </div>
                  ))}
              </div>
            )}

            {/* HOST-ONLY ROOM BACKGROUND CUSTOMIZATION */}
            {hostTab === 'background' && isSelfHost && (
              <div className="space-y-3">
                <div className="text-xs font-bold text-[#FFE07D]">
                  Room Interior Background (Host Only · Live Preview)
                </div>

                {/* Built-in Animated Theme Presets */}
                <div className="grid grid-cols-2 gap-2">
                  {ROOM_BACKGROUNDS.map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => {
                        setDraftBgTheme(bg.id);
                        setDraftBgUrl('');
                      }}
                      className={`p-2.5 rounded-2xl text-left border transition-all bg-gradient-to-br ${bg.gradientClass} ${
                        draftBgTheme === bg.id && !draftBgUrl
                          ? 'border-[#FFE07D] ring-1 ring-[#FFE07D]'
                          : 'border-white/15'
                      }`}
                    >
                      <div className="text-xs font-extrabold text-white">{bg.name}</div>
                      <div className="text-[9px] text-zinc-300 mt-0.5">{bg.subtitle}</div>
                    </button>
                  ))}
                </div>

                {/* Upload Custom Image from Gallery */}
                <label className="w-full h-10 rounded-full vm-gloss-dark-btn border border-purple-400/50 flex items-center justify-center gap-2 text-xs font-bold text-white cursor-pointer">
                  <ImageIcon className="w-4 h-4 text-[#FFE07D]" />
                  <span>{savingBg ? 'Uploading...' : 'Upload Background from Gallery'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleGalleryBackgroundUpload(e)}
                    className="hidden"
                  />
                </label>

                {draftBgUrl && (
                  <div className="relative rounded-2xl overflow-hidden h-24 border border-[#F5B82E]/50">
                    <img
                      src={draftBgUrl}
                      alt="Background preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setDraftBgUrl('')}
                      className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/80 text-[10px] text-white"
                    >
                      Clear Photo
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleApplyBackground()}
                  className="w-full h-10 rounded-full vm-gloss-red text-xs font-extrabold text-white"
                >
                  Save & Apply Background
                </button>
              </div>
            )}

            {/* ROOM SETTINGS */}
            {hostTab === 'room' && isSelfHost && (
              <div className="space-y-3">
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Room Title</label>
                  <input
                    type="text"
                    value={room.title}
                    onChange={(e) => setRoom({ ...room, title: e.target.value })}
                    className="w-full h-9 rounded-xl vm-input px-3 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Announcement</label>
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
                        room.privacy === p ? 'vm-gloss-red text-white' : 'vm-gloss-dark-btn text-zinc-300'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await verifyRoomControl('update_room', {
                      title: room.title,
                      announcement: room.announcement,
                      privacy: room.privacy,
                    });
                    void updateRoomFirestore(room.id, {
                      title: room.title,
                      announcement: room.announcement,
                    });
                    onRoomUpdated?.(room);
                    notify('Room settings saved');
                  }}
                  className="w-full h-10 rounded-full vm-gloss-gold text-xs font-extrabold"
                >
                  Save Room Settings
                </button>
              </div>
            )}

            {/* MUSIC PLAYER (CURATED + GALLERY ONLY) & LUDO */}
            {hostTab === 'music' && isSelfHost && (
              <div className="space-y-3">
                <label className="w-full h-10 rounded-full vm-gloss-red flex items-center justify-center gap-2 text-xs font-bold text-white cursor-pointer">
                  <Music2 className="w-4 h-4" />
                  <span>Upload Audio File from Device</span>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleGalleryAudioPick}
                    className="hidden"
                  />
                </label>

                <div className="vm-card rounded-2xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {musicQueue[currentTrackIdx]?.title}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        {musicQueue[currentTrackIdx]?.artist}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsPlayingMusic((p) => !p)}
                        className="w-8 h-8 rounded-full vm-gloss-red flex items-center justify-center text-white"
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
                        className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white"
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

                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-zinc-300">Curated & Uploaded Audio</div>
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
                        }}
                        className={`text-left text-xs font-medium truncate ${
                          idx === currentTrackIdx ? 'text-[#FFE07D]' : 'text-white'
                        }`}
                      >
                        {idx + 1}. {trk.title}{' '}
                        <span className="text-[10px] text-purple-300">({trk.source})</span>
                      </button>
                      {trk.source === 'Gallery' && (
                        <button
                          type="button"
                          onClick={() =>
                            setMusicQueue((prev) => prev.filter((item) => item.id !== trk.id))
                          }
                          className="text-zinc-400 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowHostControl(false);
                    setShowLudoModal(true);
                  }}
                  className="w-full h-10 rounded-full vm-gloss-gold text-xs font-extrabold inline-flex items-center justify-center gap-2"
                >
                  <Dice5 className="w-4 h-4" />
                  <span>Open Party Room Ludo Game</span>
                </button>
              </div>
            )}

            {/* SAFETY & END ROOM */}
            {hostTab === 'safety' && isSelfHost && (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowHostControl(false);
                    setShowEndConfirm(true);
                  }}
                  className="w-full h-11 rounded-full vm-gloss-red text-xs font-extrabold text-white inline-flex items-center justify-center gap-2"
                >
                  <Power className="w-4 h-4" />
                  <span>End Party Room for All</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ONLINE MEMBERS MODAL */}
      {showMembersModal && (
        <div className="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="h-[55%] rounded-t-3xl bg-[#120418] border-t border-purple-400/50 p-4 flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <span className="text-sm font-bold text-white flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#FFE07D]" />
                <span>Online Members ({members.length})</span>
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
              {members.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setShowMembersModal(false);
                    onViewProfile?.(m.id);
                  }}
                  className="w-full vm-card rounded-xl px-3 py-2 flex items-center justify-between text-left"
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
                        {m.role} {m.level > 0 ? `· Lv.${m.level}` : ''}
                      </div>
                    </div>
                  </div>
                  {m.vipLevel > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-purple-900/70 text-[9px] font-bold text-[#FFE07D] inline-flex items-center gap-0.5">
                      <Crown className="w-2.5 h-2.5" /> VIP {m.vipLevel}
                    </span>
                  )}
                </button>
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
            <div className="grid grid-cols-4 gap-2 max-h-56 overflow-y-auto no-scrollbar">
              {activeGifts.map((g) => (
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

      {/* INTERACTIVE LUDO MODAL */}
      {showLudoModal && (
        <LudoBoardModal
          game={ludoState}
          isHost={isSelfHost}
          canInteract={isSelfHost || isSeatedParticipant}
          currentUserName={user.name}
          onStart={() => void dispatchLudo('start')}
          onReset={() => void dispatchLudo('reset')}
          onRoll={() => void dispatchLudo('roll')}
          onMoveToken={(tokenId) => void dispatchLudo('move', tokenId)}
          onClose={() => setShowLudoModal(false)}
        />
      )}

      {/* END ROOM CONFIRMATION DIALOG (HOST ONLY) */}
      {showEndConfirm && isSelfHost && (
        <div className="absolute inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full vm-card-gold rounded-3xl p-5 space-y-3 text-center">
            <h3 className="text-sm font-display font-bold text-white">
              End Party Room?
            </h3>
            <p className="text-xs text-zinc-300">
              This will end the Party Room session and disconnect all participants.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowEndConfirm(false)}
                className="h-10 rounded-full vm-gloss-dark-btn text-xs font-bold text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmEndRoom()}
                className="h-10 rounded-full vm-gloss-red text-xs font-bold text-white"
              >
                End Room
              </button>
            </div>
          </div>
        </div>
      )}

      {showReportModal && !isSelfHost && (
        <div className="absolute inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full vm-card-gold rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-bold text-white flex items-center gap-1.5">
                <Flag className="w-4 h-4 text-[#FF3847]" />
                <span>Report Party Room</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              {[
                'Inappropriate voice or chat behavior',
                'Harassment or bullying',
                'Spam, scam, or prohibited promotion',
                'Safety violation',
              ].map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setReportReason(reason)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold border ${
                    reportReason === reason
                      ? 'vm-gloss-red text-white border-[#FF4657]'
                      : 'bg-black/50 text-zinc-200 border-white/10'
                  }`}
                >
                  {reason}
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Details for moderation review..."
              className="w-full rounded-xl vm-input p-2.5 text-xs resize-none"
            />
            <button
              type="button"
              disabled={reportBusy || !reportReason.trim()}
              onClick={async () => {
                setReportBusy(true);
                const res = await submitReportApi({
                  targetType: 'room',
                  targetId: room.id,
                  reason: reportReason.trim(),
                }).catch(() => ({ ok: false, error: 'Failed to submit report' }));
                setReportBusy(false);
                void submitReportToFirestore('room', room.id, reportReason.trim()).catch(() => {});
                if (!res.ok) {
                  notify(res.error || 'Could not submit report');
                  return;
                }
                setShowReportModal(false);
                notify('Room report submitted');
              }}
              className="w-full h-10 rounded-full vm-gloss-red text-xs font-extrabold text-white disabled:opacity-60"
            >
              {reportBusy ? 'Submitting...' : 'Submit Report'}
            </button>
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
