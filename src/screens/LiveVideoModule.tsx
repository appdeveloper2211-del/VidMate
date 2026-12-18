import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Search,
  Flame,
  Users,
  Mic,
  MicOff,
  Video as VideoIcon,
  VideoOff,
  RefreshCw,
  Crown,
  Gift,
  Smile,
  X,
  Radio,
  UserPlus,
  Minimize2,
  LogOut,
  Check,
  Volume2,
  VolumeX,
  Flag,
  Heart,
} from 'lucide-react';
import { GiftItem, LiveStreamItem, ScreenId, UserProfile } from '../types';
import { DEFAULT_AVATAR_SVG, STORE_GIFTS } from '../data/mockData';
import {
  CoinIcon,
  GiftArtwork,
  SilkBackdrop,
  VerifiedBadge,
  VidMateLogo,
} from '../components/VidMateBrand';
import {
  CoHostGrants,
  createBackendSession,
  createOwnLiveStreamWithStatus,
  dispatchLiveAction,
  endLiveStreamApi,
  fetchActiveLiveStreamsMeta,
  fetchLiveStreamDetailApi,
  heartbeatLiveStreamApi,
  joinLiveStreamWithStatusApi,
  leaveLiveStreamApi,
  searchRegisteredUsersApi,
  sendBeaconEndLive,
  sendBeaconLeaveLive,
  ServerLiveStream,
  ServerUserProfile,
  submitReportApi,
  subscribeRealtimeEvents,
  SystemRole,
  toggleFollowApi,
} from '../services/permissionsApi';
import { agoraService, RtcStatusSnapshot } from '../services/agoraService';
import {
  cleanupOwnStaleSessionsFirestore,
  createLiveSessionFirestore,
  FirestoreLiveSessionRecord,
  subscribeActiveLiveSessionsFirestore,
  toggleFollowInFirestore,
  touchLiveSessionFirestore,
  updateLiveSessionFirestore,
} from '../services/firebaseDataService';

interface LiveVideoModuleProps {
  user: UserProfile;
  coins: number;
  giftsCatalog?: GiftItem[];
  externalActiveStream?: { stream: LiveStreamItem; isOwnBroadcast: boolean } | null;
  onClearExternalStream?: () => void;
  onClearMinimizedSession?: () => void;
  onMinimizeLive?: (stream: LiveStreamItem, isOwnBroadcast: boolean) => void;
  onSpendCoins: (gift: GiftItem, count?: number) => boolean;
  onNavigate: (screen: ScreenId) => void;
  onViewProfile?: (userId: string) => void;
  onImmersiveChange?: (immersive: boolean) => void;
}

interface ExtendedLiveStream extends LiveStreamItem {
  feedBucket: 'Following' | 'Popular';
  backendStreamId: string;
}

function mapServerStream(s: ServerLiveStream): ExtendedLiveStream {
  const count = Math.max(1, Number(s.viewers || 1));
  return {
    id: s.id,
    backendStreamId: s.id,
    hostId: s.hostId,
    hostName: s.hostName,
    avatar: s.hostAvatar || DEFAULT_AVATAR_SVG,
    thumbnail: s.hostAvatar || DEFAULT_AVATAR_SVG,
    viewers: count >= 1000 ? `${(count / 1000).toFixed(1)}K` : String(count),
    viewerCount: count,
    category: s.category === 'Following' ? 'Following' : 'Popular',
    feedBucket: s.category === 'Following' ? 'Following' : 'Popular',
    title: s.title || `${s.hostName} Live`,
    level: s.level || 0,
    vipLevel: s.vipLevel || 0,
    channelName: s.channelName,
    isLive: s.isLive,
  };
}

export const LiveVideoScreen: React.FC<LiveVideoModuleProps> = ({
  user,
  coins,
  giftsCatalog,
  externalActiveStream,
  onClearExternalStream,
  onClearMinimizedSession,
  onMinimizeLive,
  onSpendCoins,
  onNavigate,
  onViewProfile,
  onImmersiveChange,
}) => {
  const effectiveUserId = user.uid || user.id;
  const [categoryTab, setCategoryTab] = useState<'Following' | 'Popular'>('Popular');
  const [streams, setStreams] = useState<ExtendedLiveStream[]>([]);
  const [fsStreams, setFsStreams] = useState<FirestoreLiveSessionRecord[]>([]);
  const [endedIds, setEndedIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(true);
  const [activeStream, setActiveStream] = useState<ExtendedLiveStream | null>(null);
  const [ownStream, setOwnStream] = useState<ExtendedLiveStream | null>(null);
  const [feedToast, setFeedToast] = useState<string | null>(null);

  const [sessionRole, setSessionRole] = useState<SystemRole>('VIEWER');
  const [coHostGrants, setCoHostGrants] = useState<CoHostGrants>({
    canManageMics: false,
    canManageGuests: false,
    canManageSeats: false,
    canModerateChat: false,
    canEditTitle: false,
  });
  const [guestApproved, setGuestApproved] = useState(false);

  const showFeedToast = (msg: string) => {
    setFeedToast(msg);
    setTimeout(() => setFeedToast(null), 2400);
  };

  const markStreamEndedLocally = useCallback((endedId: string) => {
    if (!endedId) return;
    setEndedIds((prev) => {
      if (prev.has(endedId)) return prev;
      const next = new Set(prev);
      next.add(endedId);
      return next;
    });
    setStreams((prev) => prev.filter((s) => s.id !== endedId));
    setFsStreams((prev) => prev.filter((s) => s.id !== endedId));
  }, []);

  const loadStreams = useCallback(async () => {
    try {
      const { streams: serverList, endedIds: srvEndedIds } = await fetchActiveLiveStreamsMeta();
      if (srvEndedIds.length > 0) {
        setEndedIds((prev) => {
          const next = new Set(prev);
          for (const id of srvEndedIds) next.add(id);
          return next;
        });
      }
      const endedSet = new Set(srvEndedIds);
      setStreams(serverList.filter((s) => s.isLive).map(mapServerStream));
      if (endedSet.size > 0) {
        setFsStreams((prev) => prev.filter((fs) => !endedSet.has(fs.id)));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStreams();
    const unsubSse = subscribeRealtimeEvents({
      onStreamsUpdated: (data) => {
        if (data?.action === 'ended' && typeof data.streamId === 'string') {
          markStreamEndedLocally(data.streamId);
        }
        void loadStreams();
      },
      onStreamUpdated: (data) => {
        if (data?.isLive === false && typeof data.streamId === 'string') {
          markStreamEndedLocally(data.streamId);
          void loadStreams();
        } else if (data?.stream) {
          void loadStreams();
        }
      },
    });
    const unsubFs = subscribeActiveLiveSessionsFirestore((list) => {
      setFsStreams(list);
    });
    const timer = setInterval(() => {
      if (!activeStream) void loadStreams();
    }, 8000);
    return () => {
      unsubSse();
      unsubFs();
      clearInterval(timer);
    };
  }, [activeStream, loadStreams, markStreamEndedLocally]);

  useEffect(() => {
    onImmersiveChange?.(Boolean(activeStream));
    return () => onImmersiveChange?.(false);
  }, [activeStream, onImmersiveChange]);

  // Restore minimized Live stream cleanly
  useEffect(() => {
    if (!externalActiveStream) return;
    const ext = externalActiveStream.stream;
    const isOwner = externalActiveStream.isOwnBroadcast || ext.hostId === effectiveUserId;
    const restored: ExtendedLiveStream = {
      ...ext,
      backendStreamId: ext.id,
      feedBucket: ext.category === 'Following' ? 'Following' : 'Popular',
    };
    setSessionRole(isOwner ? 'HOST' : 'VIEWER');
    setGuestApproved(isOwner);
    setOwnStream(isOwner ? restored : null);
    setActiveStream(restored);
    onClearExternalStream?.();
  }, [externalActiveStream, onClearExternalStream, effectiveUserId]);

  // Start Host Live Broadcast
  const handleStartBroadcast = async () => {
    onClearMinimizedSession?.();
    void agoraService.resumeAudioPlayback();
    await agoraService.leaveAudioRoom();
    await agoraService.leaveVideoLive();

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
      showFeedToast(
        msg && !msg.startsWith('Failed to create role session')
          ? `Unable to connect to live server (${msg}). Please try again.`
          : 'Unable to start live room on server. Please try again.'
      );
      return;
    }

    const createRes = await createOwnLiveStreamWithStatus(
      `${user.name}'s Live`,
      'Crimson Studio',
      categoryTab
    ).catch((err) => ({
      ok: false as const,
      status: 0,
      error: err instanceof Error ? err.message : 'Network error',
      stream: undefined,
    }));
    if (!createRes.ok || !createRes.stream) {
      showFeedToast(createRes.error || 'Unable to start live room on server. Please try again.');
      return;
    }

    const hostStream = mapServerStream(createRes.stream);

    void cleanupOwnStaleSessionsFirestore(effectiveUserId, {
      exceptLiveId: hostStream.backendStreamId,
      cleanLive: true,
      cleanRooms: false,
    });
    void createLiveSessionFirestore({
      sessionId: hostStream.backendStreamId,
      hostName: hostStream.hostName,
      channelName: hostStream.channelName || `live_${hostStream.backendStreamId}`,
      title: hostStream.title,
      category: categoryTab,
      coverUrl: hostStream.avatar,
    });

    setStreams((prev) => [hostStream, ...prev.filter((s) => s.id !== hostStream.id)]);
    setSessionRole('HOST');
    setGuestApproved(true);
    setOwnStream(hostStream);
    setActiveStream(hostStream);
  };

  // Join another person's broadcast strictly as VIEWER unless actual Host owner
  const handleWatchStream = async (stream: ExtendedLiveStream) => {
    onClearMinimizedSession?.();
    void agoraService.resumeAudioPlayback();
    await agoraService.leaveAudioRoom();
    await agoraService.leaveVideoLive();

    const isOwner = stream.hostId === user.id || (Boolean(user.uid) && stream.hostId === user.uid);
    const targetRole: SystemRole = isOwner ? 'HOST' : 'VIEWER';
    try {
      await createBackendSession({
        userId: effectiveUserId,
        username: user.name,
        avatar: user.avatar,
        role: targetRole,
        coHostGrants: {
          canManageMics: false,
          canManageGuests: false,
          canManageSeats: false,
          canModerateChat: false,
          canEditTitle: false,
        },
        guestApproved: isOwner,
      });
    } catch (err) {
      showFeedToast(err instanceof Error ? err.message : 'Unable to connect session to server.');
      return;
    }

    const joinRes = await joinLiveStreamWithStatusApi(stream.backendStreamId, {
      hostId: stream.hostId,
      hostName: stream.hostName,
      hostAvatar: stream.avatar,
      channelName: stream.channelName,
      title: stream.title,
      category: stream.feedBucket,
    }).catch(() => ({
      ok: false as const,
      status: 500,
      error: 'Network error joining stream',
      stream: undefined as ServerLiveStream | undefined,
    }));
    if (!joinRes.ok) {
      showFeedToast(joinRes.error || 'This live broadcast has ended.');
      void loadStreams();
      return;
    }

    const joinedStream = joinRes.stream ? mapServerStream(joinRes.stream) : stream;
    setSessionRole(targetRole);
    setGuestApproved(isOwner);
    setOwnStream(isOwner ? joinedStream : null);
    setActiveStream(joinedStream);
  };

  if (activeStream) {
    return (
      <VideoLiveStage
        stream={activeStream}
        isOwnBroadcast={Boolean(ownStream && ownStream.id === activeStream.id)}
        user={user}
        coins={coins}
        giftsCatalog={giftsCatalog}
        sessionRole={sessionRole}
        coHostGrants={coHostGrants}
        guestApproved={guestApproved}
        onGuestApprovedChange={setGuestApproved}
        onRoleChange={async (nextRole, nextGrants, nextGuestApproved) => {
          if (nextGrants) setCoHostGrants(nextGrants);
          await createBackendSession({
            userId: effectiveUserId,
            username: user.name,
            avatar: user.avatar,
            role: nextRole,
            coHostGrants: nextGrants || coHostGrants,
            guestApproved:
              typeof nextGuestApproved === 'boolean' ? nextGuestApproved : guestApproved,
          }).catch(() => {});
          setSessionRole(nextRole);
          if (typeof nextGuestApproved === 'boolean') setGuestApproved(nextGuestApproved);
        }}
        onMinimize={() => {
          const isOwner = sessionRole === 'HOST' && (Boolean(ownStream) || activeStream.hostId === effectiveUserId);
          onMinimizeLive?.(activeStream, isOwner);
          setActiveStream(null);
        }}
        onExit={(endedId) => {
          void agoraService.leaveVideoLive();
          if (endedId) {
            markStreamEndedLocally(endedId);
          }
          setActiveStream(null);
          setOwnStream(null);
          void loadStreams();
        }}
        onSpendCoins={onSpendCoins}
        onNavigate={onNavigate}
        onViewProfile={onViewProfile}
      />
    );
  }

  const mergedStreams: ExtendedLiveStream[] = [...streams.filter((s) => !endedIds.has(s.id))];
  for (const fs of fsStreams) {
    if (endedIds.has(fs.id)) continue;
    if (!mergedStreams.some((s) => s.id === fs.id || s.channelName === fs.channelName)) {
      mergedStreams.push({
        id: fs.id,
        backendStreamId: fs.id,
        hostId: fs.hostUid,
        hostName: fs.hostName,
        avatar: fs.coverUrl || DEFAULT_AVATAR_SVG,
        thumbnail: fs.coverUrl || DEFAULT_AVATAR_SVG,
        viewers: fs.viewersCount >= 1000 ? `${(fs.viewersCount / 1000).toFixed(1)}K` : String(fs.viewersCount),
        viewerCount: fs.viewersCount,
        category: fs.category,
        feedBucket: fs.category,
        title: fs.title,
        level: 0,
        vipLevel: 0,
        channelName: fs.channelName,
        isLive: true,
      });
    }
  }

  const visibleStreams = mergedStreams.filter(
    (s) => categoryTab === 'Popular' || s.feedBucket === 'Following'
  );

  return (
    <div className="relative flex-1 flex flex-col vm-bg-app overflow-hidden">
      {/* VIDEO LIVE ONLY HEADER — Go Live | Following | Popular + Refresh / Discover */}
      <header className="px-4 pt-3 pb-2 flex items-center justify-between gap-2 border-b vm-divider">
        <button
          type="button"
          onClick={() => void handleStartBroadcast()}
          className="px-3 py-1.5 rounded-full vm-gloss-red text-[11px] font-extrabold text-white flex items-center gap-1.5"
        >
          <Radio className="w-3.5 h-3.5" />
          <span>Go Live</span>
        </button>

        <div className="flex items-center gap-5">
          {(['Following', 'Popular'] as const).map((tab) => {
            const active = categoryTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setCategoryTab(tab)}
                className={`relative pb-1 text-[13px] transition-colors ${
                  active
                    ? 'font-bold text-slate-900 dark:text-white'
                    : 'font-semibold text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab}
                {active && (
                  <span className="absolute left-1/2 -translate-x-1/2 -bottom-0.5 w-8 h-[2.5px] rounded-full bg-[var(--vm-primary-bright)] shadow-[0_0_8px_var(--vm-primary-bright)]" />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void loadStreams()}
            aria-label="Refresh Live Streams"
            className="w-8 h-8 flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            aria-label="Search Live Creators"
            className="w-8 h-8 flex items-center justify-center text-slate-600 dark:text-zinc-200 hover:text-slate-900 dark:hover:text-white"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3 no-scrollbar">
        {/* VidMate LIVE Broadcast Hero */}
        <div className="w-full relative h-28 rounded-2xl overflow-hidden border border-[#ff3a4a]/60 shadow-[0_0_24px_rgba(229,9,20,0.3)] flex items-center justify-between px-4">
          <SilkBackdrop variant="banner" />
          <div className="relative z-10 scale-[0.68] -ml-4">
            <VidMateLogo size="sm" showLiveBadge />
          </div>
          <div className="relative z-10 text-right space-y-1.5">
            <div className="text-xs font-extrabold text-[#FFE07D]">
              Live Video Broadcasts
            </div>
            <button
              type="button"
              onClick={() => void handleStartBroadcast()}
              className="px-3 py-1 rounded-full vm-gloss-red text-[10px] font-bold text-white"
            >
              Start Your Live
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500 dark:text-zinc-400">
            Loading active broadcasts...
          </div>
        ) : visibleStreams.length === 0 ? (
          <div className="vm-card rounded-2xl p-6 text-center space-y-2.5">
            <Radio className="w-8 h-8 text-[#FF3847] mx-auto" />
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              No Live Video Broadcasts Yet
            </div>
            <p className="text-[11px] text-slate-600 dark:text-zinc-400">
              Only active hosts appear here. Tap Go Live to start broadcasting with real camera and audio.
            </p>
            <button
              type="button"
              onClick={() => void handleStartBroadcast()}
              className="px-5 py-2 rounded-full vm-gloss-red text-xs font-bold text-white"
            >
              Go Live Now
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {visibleStreams.map((stream) => (
              <button
                key={stream.id}
                type="button"
                onClick={() => void handleWatchStream(stream)}
                className="relative aspect-[3/3.8] rounded-2xl overflow-hidden border border-[#ff3a4a]/50 shadow-[0_0_16px_rgba(229,9,20,0.2)] group text-left"
              >
                <img
                  src={stream.thumbnail}
                  alt={stream.hostName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/90" />

                <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                  <span className="px-1.5 py-0.5 rounded bg-[#E50914] text-[9px] font-extrabold text-white tracking-wider">
                    LIVE VIDEO
                  </span>
                  <span className="px-1.5 py-0.5 rounded-full bg-black/65 text-[10px] font-semibold text-white flex items-center gap-1 font-mono-num">
                    <Flame className="w-2.5 h-2.5 text-[#FF3847]" />
                    {stream.viewers}
                  </span>
                </div>

                <div className="absolute bottom-2 left-2 right-2 space-y-0.5">
                  <div className="text-[10px] font-semibold text-pink-200 truncate">
                    {stream.title}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <img
                      src={stream.avatar}
                      alt={stream.hostName}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover border border-[#F5B82E]"
                    />
                    <span className="text-xs font-bold text-white truncate">
                      {stream.hostName}
                    </span>
                    <VerifiedBadge className="w-3 h-3 shrink-0" />
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
      {feedToast && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full vm-gloss-gold text-xs font-extrabold shadow-lg whitespace-nowrap">
          {feedToast}
        </div>
      )}
    </div>
  );
};

interface VideoLiveStageProps {
  stream: ExtendedLiveStream;
  isOwnBroadcast: boolean;
  user: UserProfile;
  coins: number;
  giftsCatalog?: GiftItem[];
  sessionRole: SystemRole;
  coHostGrants: CoHostGrants;
  guestApproved: boolean;
  onGuestApprovedChange: (approved: boolean) => void;
  onRoleChange: (
    role: SystemRole,
    grants?: CoHostGrants,
    guestApproved?: boolean
  ) => Promise<void>;
  onMinimize: () => void;
  onExit: (endedId?: string) => void;
  onSpendCoins: (gift: GiftItem, count?: number) => boolean;
  onNavigate: (screen: ScreenId) => void;
  onViewProfile?: (userId: string) => void;
}

const VideoLiveStage: React.FC<VideoLiveStageProps> = ({
  stream,
  isOwnBroadcast,
  user,
  coins,
  giftsCatalog,
  sessionRole,
  coHostGrants,
  guestApproved,
  onGuestApprovedChange,
  onRoleChange,
  onMinimize,
  onExit,
  onSpendCoins,
  onNavigate,
  onViewProfile,
}) => {
  const effectiveUserId = user.uid || user.id;
  const isHost =
    sessionRole === 'HOST' &&
    (isOwnBroadcast || stream.hostId === user.id || (Boolean(user.uid) && stream.hostId === user.uid));
  const isApprovedGuest = sessionRole === 'GUEST' && guestApproved;
  const canManageGuests = isHost || (sessionRole === 'CO_HOST' && coHostGrants.canManageGuests);

  const [liveActive, setLiveActive] = useState(stream.isLive !== false);
  const [liveTitle, setLiveTitle] = useState(stream.title);
  const [hostName, setHostName] = useState(stream.hostName);
  const [hostAvatar, setHostAvatar] = useState(stream.avatar || DEFAULT_AVATAR_SVG);
  const [cameraOn, setCameraOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [hostMicOn, setHostMicOn] = useState(true);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [cameraFront, setCameraFront] = useState(true);
  const [localPreviewActive, setLocalPreviewActive] = useState(false);
  const [cameraPermDenied, setCameraPermDenied] = useState(false);
  const [guestCamOn, setGuestCamOn] = useState(true);
  const [guestMicOn, setGuestMicOn] = useState(true);

  const liveVideoContainerRef = useRef<HTMLDivElement | null>(null);
  const liveGuestSelfRef = useRef<HTMLDivElement | null>(null);
  const minimizingRef = useRef(false);
  const exitedRef = useRef(false);
  const [rtcSnapshot, setRtcSnapshot] = useState<RtcStatusSnapshot | null>(null);

  const [following, setFollowing] = useState(false);
  const [viewerCount, setViewerCount] = useState(Math.max(1, stream.viewerCount || 1));
  const [likesCount, setLikesCount] = useState(0);
  const [requestedToJoin, setRequestedToJoin] = useState(false);

  const [comments, setComments] = useState<
    Array<{ id: string; user: string; text: string; badge?: string }>
  >([]);
  const [commentDraft, setCommentDraft] = useState('');
  const [giftBanner, setGiftBanner] = useState<
    { id: number; sender: string; giftName: string; qty: number; art: GiftItem['art']; avatar?: string }[]
  >([]);
  const [fullScreenGift, setFullScreenGift] = useState<{
    gift: GiftItem;
    sender: string;
    qty: number;
    key: number;
  } | null>(null);

  const [guestRequests, setGuestRequests] = useState<
    { userId: string; username: string; avatar?: string }[]
  >([]);
  const [guestInvites, setGuestInvites] = useState<
    { userId: string; username: string; avatar?: string; invitedBy: string; invitedAt: string }[]
  >([]);
  const [activeGuests, setActiveGuests] = useState<
    { userId: string; username: string; avatar?: string; muted: boolean; camOn: boolean; facing?: 'user' | 'environment' }[]
  >([]);
  const [registeredUsers, setRegisteredUsers] = useState<ServerUserProfile[]>([]);

  const [activeSheet, setActiveSheet] = useState<
    null | 'hostTitle' | 'guests' | 'gifts' | 'hostProfile' | 'confirmEnd' | 'report'
  >(null);
  const [reportReason, setReportReason] = useState('Inappropriate live content');
  const [reportBusy, setReportBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const activeGifts = giftsCatalog && giftsCatalog.length > 0 ? giftsCatalog : STORE_GIFTS;

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2000);
  };

  // Join Agora RTC live channel (with native MediaStream camera preview fallback for publishers)
  useEffect(() => {
    let active = true;
    minimizingRef.current = false;
    void agoraService.joinVideoLive({
      streamId: stream.backendStreamId,
      hostId: stream.hostId,
      canPublish: isHost || isApprovedGuest,
      isHost,
      videoContainer: liveVideoContainerRef.current,
      qualityMode: 'HD',
      onStatusChange: (snap) => {
        if (!active) return;
        setRtcSnapshot(snap);
        if (typeof snap.localPreviewActive === 'boolean') {
          setLocalPreviewActive(snap.localPreviewActive);
        }
        if (typeof snap.permissionDenied === 'boolean') {
          setCameraPermDenied(snap.permissionDenied);
        }
        if (
          (isHost || isApprovedGuest) &&
          typeof snap.cameraOn === 'boolean' &&
          (snap.permissionDenied || snap.errorMessage || snap.cameraOn)
        ) {
          setCameraOn(snap.cameraOn);
          setGuestCamOn(snap.cameraOn);
        }
        if ((isHost || isApprovedGuest) && typeof snap.micMuted === 'boolean' && snap.permissionDenied) {
          setMicOn(!snap.micMuted);
          setGuestMicOn(!snap.micMuted);
        }
        if (typeof snap.speakerMuted === 'boolean') {
          setSpeakerMuted(snap.speakerMuted);
        }
        if (snap.facingMode) {
          setCameraFront(snap.facingMode === 'user');
        }
      },
    });
    return () => {
      active = false;
      if (!minimizingRef.current) {
        void agoraService.leaveVideoLive();
      }
    };
  }, [stream.backendStreamId, stream.hostId, isHost, isApprovedGuest]);

  // Prevent screen sleep while hosting or participating on live camera stage
  useEffect(() => {
    if (!(isHost || isApprovedGuest)) return;
    let wakeLock: { release?: () => Promise<void> } | null = null;
    let released = false;
    const requestLock = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release?: () => Promise<void> }> };
        };
        if (nav.wakeLock && !released) {
          wakeLock = await nav.wakeLock.request('screen');
        }
      } catch {
        // Wake Lock API optional
      }
    };
    void requestLock();
    return () => {
      released = true;
      void wakeLock?.release?.().catch(() => {});
    };
  }, [isHost, isApprovedGuest]);

  useEffect(() => {
    if (liveVideoContainerRef.current) {
      agoraService.attachVideoContainer(liveVideoContainerRef.current);
    }
    if (isApprovedGuest && !isHost && liveGuestSelfRef.current) {
      agoraService.attachLiveGuestSelfContainer(liveGuestSelfRef.current);
    }
  }, [
    cameraOn,
    guestCamOn,
    isHost,
    isApprovedGuest,
    rtcSnapshot?.remoteCount,
    rtcSnapshot?.hostRemoteVideoActive,
    rtcSnapshot?.status,
    localPreviewActive,
  ]);

  // Subscribe to SSE real-time stream updates + fallback poll + 15s heartbeat + reliable viewer leave cleanup
  useEffect(() => {
    let cancelled = false;

    const applySnapshot = (found: ServerLiveStream) => {
      if (cancelled) return;
      if (!found.isLive) {
        if (!isHost && liveActive && !exitedRef.current) {
          exitedRef.current = true;
          setLiveActive(false);
          notify('Host ended the live broadcast');
          setTimeout(() => onExit(), 1200);
        }
        return;
      }
      setViewerCount(Math.max(1, found.viewers || 1));
      setLikesCount(Math.max(0, Number(found.likes || 0)));
      setLiveTitle(found.title);
      if (found.hostName) setHostName(found.hostName);
      if (found.hostAvatar) setHostAvatar(found.hostAvatar);
      setComments(found.comments || []);
      const reqs = found.guestRequests || [];
      const invites = found.guestInvites || [];
      const approved = found.approvedGuests || [];
      setGuestRequests(reqs);
      setGuestInvites(invites);
      setActiveGuests(approved);
      setRequestedToJoin(reqs.some((r) => r.userId === effectiveUserId));
      setHostMicOn(found.hostMicOn !== false);
      if (!isHost) {
        setCameraOn(found.hostCamOn !== false);
        setCameraFront(found.cameraFacing !== 'environment');
      }
      const myGuestRecord = approved.find((g) => g.userId === effectiveUserId);
      const amGuest = Boolean(myGuestRecord);
      if (myGuestRecord && !isHost) {
        const shouldBeMicOn = !myGuestRecord.muted;
        if (shouldBeMicOn !== guestMicOn && myGuestRecord.muted) {
          setGuestMicOn(false);
          void agoraService.setLiveMicEnabled(false);
          notify('Host muted your microphone');
        }
      }
      if (amGuest && !guestApproved && !isHost) {
        void onRoleChange('GUEST', undefined, true);
      } else if (!amGuest && guestApproved && !isHost) {
        void onRoleChange('VIEWER', undefined, false);
      }
    };

    const syncStream = async () => {
      const found = await fetchLiveStreamDetailApi(stream.backendStreamId);
      if (cancelled) return;
      if (!found || !found.isLive) {
        if (!isHost && liveActive && !exitedRef.current) {
          exitedRef.current = true;
          setLiveActive(false);
          notify('Host ended the live broadcast');
          setTimeout(() => onExit(), 1200);
        }
        return;
      }
      applySnapshot(found);
    };

    void syncStream();

    const unsubSse = subscribeRealtimeEvents({
      onStreamUpdated: (data) => {
        if (data?.streamId !== stream.backendStreamId) return;
        if (data.stream) {
          applySnapshot(data.stream as ServerLiveStream);
        } else {
          void syncStream();
        }
      },
    });

    const syncTimer = setInterval(() => void syncStream(), 6000);
    const hbTimer = setInterval(() => {
      void heartbeatLiveStreamApi(stream.backendStreamId);
    }, 15000);
    const fsKeepaliveTimer = isHost
      ? setInterval(() => {
          void touchLiveSessionFirestore(stream.backendStreamId);
        }, 120000)
      : null;

    const onPageHide = () => {
      if (minimizingRef.current || exitedRef.current) return;
      if (isHost) {
        sendBeaconEndLive(stream.backendStreamId);
        void updateLiveSessionFirestore(stream.backendStreamId, { status: 'ended' });
      } else {
        sendBeaconLeaveLive(stream.backendStreamId);
      }
    };
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);

    return () => {
      cancelled = true;
      unsubSse();
      clearInterval(syncTimer);
      clearInterval(hbTimer);
      if (fsKeepaliveTimer) clearInterval(fsKeepaliveTimer);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
      if (!isHost && !minimizingRef.current && !exitedRef.current) {
        void leaveLiveStreamApi(stream.backendStreamId).catch(() => {});
      }
    };
  }, [stream.backendStreamId, isHost, liveActive, effectiveUserId, guestApproved]);

  useEffect(() => {
    if (activeSheet === 'guests' && canManageGuests) {
      void searchRegisteredUsersApi('').then(setRegisteredUsers);
    }
  }, [activeSheet, canManageGuests]);

  const runServerLiveAction = async (
    action: string,
    payload: Record<string, unknown> = {}
  ): Promise<boolean> => {
    const res = await dispatchLiveAction(stream.backendStreamId, action, payload);
    if (!res.ok) {
      notify(res.error || `Action blocked (${res.status})`);
      return false;
    }
    if (res.stream) {
      setComments(res.stream.comments || []);
      setGuestRequests(res.stream.guestRequests || []);
      setGuestInvites(res.stream.guestInvites || []);
      setActiveGuests(res.stream.approvedGuests || []);
      setViewerCount(Math.max(1, res.stream.viewers || 1));
      setLikesCount(Math.max(0, Number(res.stream.likes || 0)));
    }
    return true;
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = commentDraft.trim();
    if (!text) return;
    setCommentDraft('');
    setComments((prev) => [
      ...prev.slice(-30),
      { id: `lc-${Date.now()}`, user: user.name, text, badge: '✨' },
    ]);
    await dispatchLiveAction(stream.backendStreamId, 'comment', { text });
  };

  const handleSendGift = (gift: GiftItem, qty = 1) => {
    const ok = onSpendCoins(gift, qty);
    if (!ok) {
      notify('Not enough coins — opening Wallet');
      setActiveSheet(null);
      setTimeout(() => onNavigate('wallet'), 700);
      return;
    }
    setGiftBanner((prev) => [
      ...prev.slice(-1),
      {
        id: Date.now(),
        sender: user.name,
        giftName: gift.name,
        qty,
        art: gift.art,
        avatar: user.avatar,
      },
    ]);
    setFullScreenGift({ gift, sender: user.name, qty, key: Date.now() });
    setTimeout(() => setFullScreenGift(null), 2300);
    setActiveSheet(null);
    void dispatchLiveAction(stream.backendStreamId, 'gift', { giftId: gift.id });
  };

  const handleViewerLeave = async () => {
    exitedRef.current = true;
    await leaveLiveStreamApi(stream.backendStreamId).catch(() => {});
    onExit();
  };

  const handleHostEndConfirmed = async () => {
    exitedRef.current = true;
    const res = await endLiveStreamApi(stream.backendStreamId);
    if (!res.ok && res.status !== 404) {
      exitedRef.current = false;
      notify(res.error || 'Only the host can end this broadcast');
      return;
    }
    await Promise.all([
      updateLiveSessionFirestore(stream.backendStreamId, { status: 'ended' }),
      cleanupOwnStaleSessionsFirestore(effectiveUserId, {
        cleanLive: true,
        cleanRooms: false,
      }),
    ]);
    await agoraService.leaveVideoLive();
    setLiveActive(false);
    setActiveSheet(null);
    notify('Broadcast ended');
    onExit(stream.backendStreamId);
  };

  const formatCompact = (n: number) =>
    n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n);

  const showStageFallbackImg =
    cameraOn &&
    (isHost
      ? !localPreviewActive
      : !rtcSnapshot?.hostRemoteVideoActive && (rtcSnapshot?.remoteCount || 0) === 0);

  return (
    <div className="relative flex-1 flex flex-col bg-black overflow-hidden select-none">
      {/* FULL-SCREEN LIVE VIDEO LAYER (Video container stays mounted so toggling Camera Off -> On never loses track) */}
      <div className="absolute inset-0 z-0 overflow-hidden bg-[#090205]">
        {showStageFallbackImg && (
          <img
            src={hostAvatar || stream.thumbnail}
            alt={hostName}
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover ${!cameraFront ? 'scale-x-[-1]' : ''}`}
          />
        )}
        <div
          ref={liveVideoContainerRef}
          className={`absolute inset-0 pointer-events-none transition-opacity duration-200 ${
            cameraOn ? 'opacity-100' : 'opacity-0'
          }`}
        />
        {!cameraOn && (
          <div className="absolute inset-0 bg-[#090205] flex flex-col items-center justify-center gap-2.5 z-10 px-6 text-center">
            <VideoOff className="w-10 h-10 text-[#FF3847]" />
            <span className="text-xs font-semibold text-zinc-300">
              {cameraPermDenied && (isHost || isApprovedGuest)
                ? 'Camera permission denied in browser'
                : 'Camera Off'}
            </span>
            {(isHost || isApprovedGuest) && (
              <button
                type="button"
                onClick={async () => {
                  const res = await agoraService.setLiveCameraEnabled(true);
                  setCameraOn(res.cameraOn);
                  setGuestCamOn(res.cameraOn);
                  setLocalPreviewActive(res.previewActive);
                  setCameraPermDenied(Boolean(res.permissionDenied));
                  if (res.ok) {
                    notify('Camera enabled');
                    await runServerLiveAction(isHost ? 'toggle_camera' : 'guest_camera', {
                      enabled: true,
                    });
                  } else if (res.error) {
                    notify(res.error);
                  }
                }}
                className="px-4 py-1.5 rounded-full vm-gloss-red text-[11px] font-bold text-white"
              >
                {cameraPermDenied ? 'Allow Camera & Retry' : 'Turn Camera On'}
              </button>
            )}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-transparent to-black/90 pointer-events-none z-10" />
      </div>

      {/* TOP HEADER — Host Profile, Viewer Count, Minimize, Leave / End */}
      <header className="relative z-20 px-3 pt-2.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          {/* Host Profile Pill */}
          <div className="flex items-center gap-1.5 pl-1 pr-1.5 py-1 rounded-full bg-black/60 border border-white/20 backdrop-blur-sm min-w-0">
            <button
              type="button"
              onClick={() => {
                if (onViewProfile && stream.hostId) {
                  minimizingRef.current = true;
                  onMinimize();
                  onViewProfile(stream.hostId);
                } else {
                  setActiveSheet('hostProfile');
                }
              }}
              className="flex items-center gap-1.5 min-w-0 text-left"
            >
              <img
                src={hostAvatar || DEFAULT_AVATAR_SVG}
                alt={hostName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-[#F5B82E]"
              />
              <div className="min-w-0 pr-1">
                <div className="flex items-center gap-1">
                  <span className="text-[11px] font-bold text-white truncate max-w-[82px]">
                    {hostName}
                  </span>
                  <VerifiedBadge className="w-3 h-3" />
                </div>
                <div className="text-[9px] text-zinc-300 truncate max-w-[90px]">
                  {liveTitle}
                </div>
              </div>
            </button>

            {!isHost && stream.hostId !== user.id && (
              <button
                type="button"
                onClick={async () => {
                  const next = !following;
                  const res = await toggleFollowApi(stream.hostId, next, stream.hostName);
                  if (!res.ok) {
                    notify(res.error || 'Could not update follow');
                    return;
                  }
                  void toggleFollowInFirestore(stream.hostId, stream.hostName, next);
                  setFollowing(next);
                }}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap ${
                  following ? 'vm-gloss-dark-btn text-white' : 'vm-gloss-red text-white'
                }`}
              >
                {following ? 'Following' : '+ Follow'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="px-2.5 py-1 rounded-full bg-black/60 border border-white/15 flex items-center gap-1 text-[10px] font-bold text-white font-mono-num">
              <Users className="w-3 h-3 text-zinc-300" />
              <span>{formatCompact(viewerCount)}</span>
            </div>

            {!isHost && (
              <button
                type="button"
                onClick={() => {
                  const next = !speakerMuted;
                  setSpeakerMuted(next);
                  void agoraService.setLiveSpeakerMuted(next);
                  notify(next ? 'Stream audio muted' : 'Stream audio unmuted');
                }}
                aria-label={speakerMuted ? 'Unmute Live Audio' : 'Mute Live Audio'}
                className={`w-7 h-7 rounded-full border flex items-center justify-center ${
                  speakerMuted
                    ? 'bg-zinc-900 border-red-400/60 text-red-300'
                    : 'bg-black/60 border-white/20 text-white'
                }`}
              >
                {speakerMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            )}

            {!isHost && (
              <button
                type="button"
                onClick={() => setActiveSheet('report')}
                aria-label="Report Live Stream"
                title="Report Stream"
                className="w-7 h-7 rounded-full bg-black/60 border border-white/20 flex items-center justify-center text-red-300 hover:border-red-400"
              >
                <Flag className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                minimizingRef.current = true;
                onMinimize();
              }}
              aria-label="Minimize Live"
              title="Minimize Live"
              className="w-7 h-7 rounded-full bg-black/60 border border-white/20 flex items-center justify-center text-white hover:border-[#F5B82E]"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>

            {isHost ? (
              <button
                type="button"
                onClick={() => setActiveSheet('confirmEnd')}
                aria-label="End Live Broadcast"
                className="px-2.5 py-1 rounded-full vm-gloss-red text-[10px] font-extrabold text-white flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                <span>End</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleViewerLeave()}
                aria-label="Leave Live Broadcast"
                className="px-2.5 py-1 rounded-full bg-black/70 border border-white/25 text-[10px] font-bold text-white flex items-center gap-1"
              >
                <LogOut className="w-3 h-3" />
                <span>Leave</span>
              </button>
            )}
          </div>
        </div>

        {/* RTC Status & Autoplay Resume Pill */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span
              className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                cameraPermDenied && (isHost || isApprovedGuest)
                  ? 'bg-amber-950/80 border-amber-400/50 text-amber-200'
                  : rtcSnapshot?.status === 'connected'
                  ? 'bg-emerald-950/80 border-emerald-400/50 text-emerald-300'
                  : rtcSnapshot?.status === 'unconfigured'
                  ? 'bg-amber-950/80 border-amber-400/50 text-amber-200'
                  : localPreviewActive && cameraOn
                  ? 'bg-emerald-950/80 border-emerald-400/50 text-emerald-300'
                  : 'bg-black/65 border-white/20 text-zinc-300'
              }`}
            >
              {cameraPermDenied && (isHost || isApprovedGuest)
                ? 'Camera Permission Required'
                : rtcSnapshot?.status === 'connected'
                ? 'Agora Live Connected'
                : rtcSnapshot?.status === 'unconfigured'
                ? localPreviewActive && cameraOn
                  ? `Local Preview (${cameraFront ? 'Front' : 'Rear'}) · Agora Keys Needed`
                  : 'Agora Keys Required for Remote Broadcast'
                : localPreviewActive && cameraOn
                ? `Live Camera (${cameraFront ? 'Front' : 'Rear'})`
                : rtcSnapshot?.status === 'connecting'
                ? 'Connecting Agora...'
                : sessionRole}
            </span>
            {!isHost && !hostMicOn && (
              <span className="px-2 py-0.5 rounded-full bg-red-950/85 border border-red-400/50 text-[9px] font-bold text-red-200 inline-flex items-center gap-1">
                <MicOff className="w-2.5 h-2.5" />
                Host Muted
              </span>
            )}
            {rtcSnapshot?.autoplayBlocked && (
              <button
                type="button"
                onClick={() => void agoraService.resumeAudioPlayback()}
                className="px-2 py-0.5 rounded-full vm-gloss-gold text-[9px] font-extrabold animate-pulse"
              >
                Tap for Audio
              </button>
            )}
          </div>
          {isHost && (
            <button
              type="button"
              onClick={async () => {
                const res = await agoraService.flipLiveCamera();
                setCameraFront(res.facing === 'user');
                notify(res.message);
                await runServerLiveAction('flip_camera', { facing: res.facing });
              }}
              aria-label="Switch Front or Rear Camera"
              className="px-2 py-0.5 rounded-full bg-[#E50914] text-[9px] font-extrabold text-white inline-flex items-center gap-1"
            >
              <RefreshCw className="w-2.5 h-2.5" />
              <span>{cameraOn ? `HOST · ${cameraFront ? 'Front' : 'Rear'}` : 'HOST · Cam Off'}</span>
            </button>
          )}
        </div>
      </header>

      {/* ACTIVE GUEST VIDEO SLOTS */}
      {(activeGuests.length > 0 || isApprovedGuest) && (
        <div className="relative z-20 self-start ml-3 mt-2 flex flex-col gap-1.5">
          {isApprovedGuest && (
            <div className="w-20 h-24 rounded-xl overflow-hidden border border-emerald-400 bg-black/80 relative">
              {guestCamOn ? (
                <>
                  <img
                    src={user.avatar || DEFAULT_AVATAR_SVG}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div
                    ref={liveGuestSelfRef}
                    className="absolute inset-0 pointer-events-none"
                  />
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[9px] text-zinc-400">
                  Cam Off
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-black/75 px-1 py-0.5 flex items-center justify-between z-10">
                <span className="text-[8px] font-bold text-emerald-300 truncate">
                  Guest: You
                </span>
                {!guestMicOn && <MicOff className="w-2.5 h-2.5 text-red-400" />}
              </div>
            </div>
          )}
          {activeGuests
            .filter((g) => g.userId !== effectiveUserId)
            .map((g) => (
              <div
                key={g.userId}
                className="w-16 h-20 rounded-xl overflow-hidden border border-[#F5B82E]/70 bg-black/70 relative"
              >
                <img
                  src={g.avatar || DEFAULT_AVATAR_SVG}
                  alt={g.username}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {g.camOn !== false && (
                  <div
                    ref={(el) => agoraService.attachLiveGuestContainer(g.userId, el)}
                    className="absolute inset-0 pointer-events-none"
                  />
                )}
                <div className="absolute inset-x-0 bottom-0 bg-black/75 px-1 py-0.5 flex items-center justify-between z-10">
                  <span className="text-[8px] font-bold text-white truncate">{g.username}</span>
                  {g.muted && <MicOff className="w-2.5 h-2.5 text-red-400" />}
                </div>
              </div>
            ))}
        </div>
      )}

      {/* APPROVED GUEST PERSONAL MIC / CAMERA / FLIP / LEAVE GUEST RAIL ONLY */}
      {isApprovedGuest && !isHost && (
        <div className="absolute right-2.5 top-28 z-20 flex flex-col items-center gap-2.5">
          <button
            type="button"
            aria-label="Guest Mic"
            onClick={async () => {
              const next = !guestMicOn;
              const micRes = await agoraService.setLiveMicEnabled(next);
              if (micRes.error && next) {
                notify(micRes.error);
              }
              setGuestMicOn(micRes.enabled);
              await runServerLiveAction('guest_mic', { enabled: micRes.enabled });
            }}
            className={`w-9 h-9 rounded-full border flex items-center justify-center ${
              guestMicOn ? 'vm-gloss-red border-white/40 text-white' : 'bg-zinc-900 border-red-500 text-red-400'
            }`}
          >
            {guestMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          </button>
          <button
            type="button"
            aria-label="Guest Camera"
            onClick={async () => {
              const next = !guestCamOn;
              const res = await agoraService.setLiveCameraEnabled(next);
              setGuestCamOn(res.cameraOn);
              setLocalPreviewActive(res.previewActive);
              setCameraPermDenied(Boolean(res.permissionDenied));
              if (res.error && next) {
                notify(res.error);
              }
              await runServerLiveAction('guest_camera', { enabled: res.cameraOn });
            }}
            className={`w-9 h-9 rounded-full border flex items-center justify-center ${
              guestCamOn ? 'vm-gloss-red border-white/40 text-white' : 'bg-zinc-900 border-red-500 text-red-400'
            }`}
          >
            {guestCamOn ? <VideoIcon className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
          </button>
          <button
            type="button"
            aria-label="Guest Flip Camera"
            onClick={async () => {
              const res = await agoraService.flipLiveCamera();
              setCameraFront(res.facing === 'user');
              notify(res.message);
              await runServerLiveAction('guest_flip_camera', { facing: res.facing });
            }}
            className="w-9 h-9 rounded-full border bg-black/75 border-white/30 flex items-center justify-center text-white"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={async () => {
              await runServerLiveAction('leave_guest');
              await onRoleChange('VIEWER', undefined, false);
              notify('Left guest stage');
            }}
            className="px-2.5 py-1 rounded-full bg-black/75 border border-red-400/60 text-[9px] font-bold text-red-300"
          >
            Leave Stage
          </button>
        </div>
      )}

      {/* GIFT BANNER + LIVE COMMENTS */}
      <div className="relative z-20 mt-auto px-3 space-y-1.5">
        {giftBanner.map((gb) => (
          <div
            key={gb.id}
            className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#4b081b]/90 via-[#2a052e]/85 to-transparent border border-[#F5B82E]/50"
          >
            <img
              src={gb.avatar || DEFAULT_AVATAR_SVG}
              alt={gb.sender}
              referrerPolicy="no-referrer"
              className="w-5 h-5 rounded-full object-cover"
            />
            <span className="text-[10px] text-white">
              <strong>{gb.sender}</strong> sent{' '}
              <span className="text-[#FFE07D] font-bold">{gb.giftName}</span>
            </span>
            <GiftArtwork id={gb.art} className="w-5 h-5" />
            <span className="font-display font-black italic text-xs text-[#FFE07D]">
              x{gb.qty}
            </span>
          </div>
        ))}

        <div className="max-h-28 overflow-y-auto space-y-1 pr-4 no-scrollbar">
          {comments.map((c) => (
            <div key={c.id} className="text-[11px] leading-snug drop-shadow">
              {c.badge && <span className="mr-1">{c.badge}</span>}
              <span className="font-bold text-[#93C5FD]">{c.user}: </span>
              <span className="text-white">{c.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* PENDING GUEST INVITATION BANNER (Accept / Decline Consent Flow) */}
      {!isHost &&
        !isApprovedGuest &&
        guestInvites.some((inv) => inv.userId === effectiveUserId) && (
          <div className="relative z-30 mx-3 mb-2 p-2.5 rounded-2xl bg-black/85 border border-[#F5B82E]/80 shadow-xl flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold text-[#FFE07D] truncate">
                Stage Invitation
              </div>
              <div className="text-[10px] text-zinc-200 truncate">
                {guestInvites.find((inv) => inv.userId === effectiveUserId)?.invitedBy || hostName}{' '}
                invited you to join as Guest
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  const ok = await runServerLiveAction('accept_guest_invite');
                  if (ok) {
                    await onRoleChange('GUEST', undefined, true);
                    notify('You joined the live stage as Guest!');
                  }
                }}
                className="px-2.5 py-1 rounded-full bg-emerald-600 text-[10px] font-bold text-white"
              >
                Accept
              </button>
              <button
                type="button"
                onClick={async () => {
                  await runServerLiveAction('reject_guest_invite');
                  notify('Invitation declined');
                }}
                className="px-2.5 py-1 rounded-full bg-zinc-700 text-[10px] font-bold text-white"
              >
                Decline
              </button>
            </div>
          </div>
        )}

      {/* STRICT VIEWER BAR: Send Message + Like + Gift + Request/Cancel Join Live */}
      <form
        onSubmit={handleSendComment}
        className="relative z-20 px-3 pt-2 pb-2.5 flex items-center gap-1.5"
      >
        <div className="flex-1 relative">
          <input
            type="text"
            value={commentDraft}
            onChange={(e) => setCommentDraft(e.target.value)}
            placeholder="Send message..."
            className="w-full h-9 rounded-full vm-input pl-3.5 pr-8 text-xs text-white placeholder:text-zinc-400"
          />
          <button
            type="button"
            aria-label="Send Quick Reaction"
            onClick={async () => {
              setComments((prev) => [
                ...prev.slice(-30),
                { id: `em-${Date.now()}`, user: user.name, text: '❤️🔥', badge: '✨' },
              ]);
              await dispatchLiveAction(stream.backendStreamId, 'comment', { text: '❤️🔥' });
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-300"
          >
            <Smile className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          aria-label="Like Live Stream"
          onClick={async () => {
            setLikesCount((prev) => prev + 1);
            await dispatchLiveAction(stream.backendStreamId, 'like', { count: 1 });
          }}
          className="px-2.5 h-9 rounded-full bg-black/65 border border-pink-400/50 flex items-center gap-1 text-pink-300 shrink-0 text-[10px] font-bold font-mono-num"
        >
          <Heart className="w-3.5 h-3.5 fill-pink-500 text-pink-500" />
          <span>{likesCount > 0 ? formatCompact(likesCount) : ''}</span>
        </button>

        <button
          type="button"
          aria-label="Send Gifts"
          onClick={() => setActiveSheet('gifts')}
          className="w-9 h-9 rounded-full vm-gloss-red flex items-center justify-center text-white shrink-0"
        >
          <Gift className="w-4 h-4" />
        </button>

        {!isHost && !isApprovedGuest && (
          <button
            type="button"
            onClick={async () => {
              if (requestedToJoin) {
                const ok = await runServerLiveAction('cancel_guest_request');
                if (ok) {
                  setRequestedToJoin(false);
                  notify('Guest request cancelled');
                }
                return;
              }
              const ok = await runServerLiveAction('request_guest');
              if (ok) {
                setRequestedToJoin(true);
                notify('Request to join broadcast sent to Host!');
              }
            }}
            className={`px-3 h-9 rounded-full text-[10px] font-extrabold shrink-0 ${
              requestedToJoin ? 'vm-gloss-dark-btn text-[#FFE07D]' : 'vm-gloss-gold'
            }`}
          >
            {requestedToJoin ? 'Cancel Req' : '+ Join Live'}
          </button>
        )}
      </form>

      {/* HOST-ONLY CONTROL BAR (Zero controls rendered in Viewer DOM) */}
      {isHost && (
        <div className="relative z-20 px-2 py-2 bg-black/85 border-t border-[#ff3a4a]/40 flex items-center justify-around gap-1">
          <button
            type="button"
            onClick={() => setActiveSheet('hostTitle')}
            className="flex flex-col items-center gap-0.5"
          >
            <div className="w-8 h-8 rounded-full bg-[#1a050b] border border-[#F5B82E]/50 flex items-center justify-center text-[#FFE07D]">
              <Crown className="w-3.5 h-3.5" />
            </div>
            <span className="text-[9px] text-zinc-200">Title</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet('guests')}
            className="flex flex-col items-center gap-0.5 relative"
          >
            <div className="w-8 h-8 rounded-full bg-[#1a050b] border border-[#ff3a4a]/45 flex items-center justify-center text-white">
              <UserPlus className="w-3.5 h-3.5" />
            </div>
            {guestRequests.length > 0 && (
              <span className="absolute -top-0.5 right-0 px-1 rounded-full bg-[#FF2436] text-[8px] font-bold text-white">
                {guestRequests.length}
              </span>
            )}
            <span className="text-[9px] text-zinc-200">Guests</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              const next = !micOn;
              const micRes = await agoraService.setLiveMicEnabled(next);
              if (micRes.error && next) {
                notify(micRes.error);
              }
              setMicOn(micRes.enabled);
              await runServerLiveAction('toggle_mic', { enabled: micRes.enabled });
            }}
            className="flex flex-col items-center gap-0.5"
          >
            <div
              className={`w-8 h-8 rounded-full border flex items-center justify-center ${
                micOn
                  ? 'bg-[#1a050b] border-[#ff3a4a]/45 text-white'
                  : 'vm-gloss-red border-[#FFE07D] text-white'
              }`}
            >
              {micOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            </div>
            <span className="text-[9px] text-zinc-200">Mic</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              const next = !cameraOn;
              const res = await agoraService.setLiveCameraEnabled(next);
              setCameraOn(res.cameraOn);
              setLocalPreviewActive(res.previewActive);
              setCameraPermDenied(Boolean(res.permissionDenied));
              if (res.error && next) {
                notify(res.error);
              } else {
                notify(res.cameraOn ? 'Camera On' : 'Camera Off');
              }
              await runServerLiveAction('toggle_camera', { enabled: res.cameraOn });
            }}
            className="flex flex-col items-center gap-0.5"
          >
            <div
              className={`w-8 h-8 rounded-full border flex items-center justify-center ${
                cameraOn
                  ? 'bg-[#1a050b] border-[#ff3a4a]/45 text-white'
                  : 'vm-gloss-red border-[#FFE07D] text-white'
              }`}
            >
              {cameraOn ? (
                <VideoIcon className="w-3.5 h-3.5" />
              ) : (
                <VideoOff className="w-3.5 h-3.5" />
              )}
            </div>
            <span className="text-[9px] text-zinc-200">{cameraOn ? 'Cam On' : 'Cam Off'}</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              const res = await agoraService.flipLiveCamera();
              setCameraFront(res.facing === 'user');
              notify(res.message);
              await runServerLiveAction('flip_camera', { facing: res.facing });
            }}
            className="flex flex-col items-center gap-0.5"
          >
            <div className="w-8 h-8 rounded-full bg-[#1a050b] border border-[#ff3a4a]/45 flex items-center justify-center text-white">
              <RefreshCw className="w-3.5 h-3.5" />
            </div>
            <span className="text-[9px] text-zinc-200">
              {cameraFront ? 'Front' : 'Rear'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet('confirmEnd')}
            className="flex flex-col items-center gap-0.5"
          >
            <div className="w-8 h-8 rounded-full vm-gloss-red border border-[#FFE07D]/60 flex items-center justify-center text-white">
              <Radio className="w-3.5 h-3.5" />
            </div>
            <span className="text-[9px] text-[#FFE07D] font-bold">End</span>
          </button>
        </div>
      )}

      {/* FULL-SCREEN GIFT ANIMATION */}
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

      {/* HOST CONFIRM END MODAL */}
      {activeSheet === 'confirmEnd' && isHost && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full vm-card-gold rounded-3xl p-5 text-center space-y-3">
            <Radio className="w-8 h-8 text-[#FF3847] mx-auto" />
            <h3 className="text-sm font-display font-bold text-white">
              End Live Broadcast for Everyone?
            </h3>
            <p className="text-[11px] text-zinc-300">
              Your stream will close immediately for all viewers and be removed from the Live feed.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="h-10 rounded-full vm-gloss-dark-btn text-xs font-bold text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleHostEndConfirmed()}
                className="h-10 rounded-full vm-gloss-red text-xs font-bold text-white"
              >
                End Live
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SEND GIFTS SHEET */}
      {activeSheet === 'gifts' && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white inline-flex items-center gap-2">
                Send Gift · <CoinIcon className="w-3.5 h-3.5" /> {coins.toLocaleString()}
              </span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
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
                  onClick={() => handleSendGift(g, 1)}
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

      {/* HOST PROFILE MODAL */}
      {activeSheet === 'hostProfile' && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full vm-card-gold rounded-3xl p-4 space-y-3 text-center relative">
            <button
              type="button"
              onClick={() => setActiveSheet(null)}
              className="absolute right-3 top-3 w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={stream.avatar || DEFAULT_AVATAR_SVG}
              alt={stream.hostName}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-full object-cover mx-auto border-2 border-[#F5B82E]"
            />
            <div className="flex items-center justify-center gap-1">
              <span className="text-sm font-bold text-white">{stream.hostName}</span>
              <VerifiedBadge className="w-3.5 h-3.5" />
            </div>
            <div className="text-[11px] text-[#FFE07D] font-mono-num">
              {stream.level > 0 ? `Lv.${stream.level} · ` : ''}
              {stream.vipLevel > 0 ? `VIP ${stream.vipLevel} · ` : ''}
              ID: {stream.hostId}
            </div>
          </div>
        </div>
      )}

      {/* HOST-ONLY: TITLE SETTINGS */}
      {activeSheet === 'hostTitle' && isHost && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#FFE07D]">
                Update Broadcast Title
              </span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={liveTitle}
              onChange={(e) => setLiveTitle(e.target.value)}
              placeholder="Live Broadcast Title..."
              className="w-full h-9 rounded-xl vm-input px-3 text-xs text-white"
            />
            <button
              type="button"
              onClick={async () => {
                const ok = await runServerLiveAction('update_title', { title: liveTitle });
                if (ok) {
                  void updateLiveSessionFirestore(stream.backendStreamId, { title: liveTitle });
                  setActiveSheet(null);
                  notify('Broadcast title updated');
                }
              }}
              className="w-full h-10 rounded-full vm-gloss-red text-xs font-bold text-white inline-flex items-center justify-center gap-1"
            >
              <Check className="w-3.5 h-3.5" /> Save Title
            </button>
          </div>
        </div>
      )}

      {/* HOST-ONLY: REAL GUEST REQUESTS & USER INVITE */}
      {activeSheet === 'guests' && canManageGuests && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col justify-end">
          <div className="max-h-[75%] overflow-y-auto rounded-t-3xl bg-[#110409] border-t border-[#ff3a4a]/60 p-4 space-y-3 no-scrollbar">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">Guest Requests & Invites</span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#FFE07D]">
                Pending Requests ({guestRequests.length})
              </div>
              {guestRequests.length === 0 ? (
                <div className="text-[11px] text-zinc-400 py-2">
                  No pending guest requests right now.
                </div>
              ) : (
                guestRequests.map((gr) => (
                  <div key={gr.userId} className="vm-card rounded-xl p-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <img
                        src={gr.avatar || DEFAULT_AVATAR_SVG}
                        alt={gr.username}
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded-full object-cover"
                      />
                      <span className="text-xs font-bold text-white">{gr.username}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await runServerLiveAction('accept_guest', {
                            targetUserId: gr.userId,
                            targetUsername: gr.username,
                          });
                        }}
                        className="px-2.5 py-1 rounded-full bg-emerald-600 text-[10px] font-bold text-white"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await runServerLiveAction('reject_guest', { targetUserId: gr.userId });
                        }}
                        className="px-2.5 py-1 rounded-full bg-zinc-700 text-[10px] font-bold text-white"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {activeGuests.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-emerald-300">
                  Active Guests ({activeGuests.length}/6)
                </div>
                {activeGuests.map((ag) => (
                  <div key={ag.userId} className="vm-card rounded-xl p-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={ag.avatar || DEFAULT_AVATAR_SVG}
                        alt={ag.username}
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 rounded-full object-cover shrink-0"
                      />
                      <span className="text-xs font-bold text-white truncate">{ag.username}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void runServerLiveAction('host_mute_guest', {
                            targetUserId: ag.userId,
                            muted: !ag.muted,
                          })
                        }
                        className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                          ag.muted ? 'bg-amber-600 text-white' : 'bg-zinc-700 text-zinc-100'
                        }`}
                      >
                        {ag.muted ? 'Unmute' : 'Mute'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void runServerLiveAction('remove_guest', { targetUserId: ag.userId })
                        }
                        className="px-2.5 py-1 rounded-full bg-red-900/80 text-[10px] font-bold text-red-100"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-zinc-300">
                Invite Registered Users
              </div>
              {registeredUsers.filter((u) => u.id !== user.id).length === 0 ? (
                <div className="text-[11px] text-zinc-500">
                  No other registered users online right now.
                </div>
              ) : (
                registeredUsers
                  .filter((u) => u.id !== user.id)
                  .slice(0, 6)
                  .map((u) => {
                    const alreadyGuest = activeGuests.some((g) => g.userId === u.id);
                    const alreadyInvited = guestInvites.some((inv) => inv.userId === u.id);
                    return (
                      <div key={u.id} className="vm-card rounded-xl p-2 flex items-center justify-between">
                        <span className="text-xs font-bold text-white truncate">{u.name}</span>
                        <button
                          type="button"
                          disabled={alreadyGuest || alreadyInvited}
                          onClick={async () => {
                            const ok = await runServerLiveAction('invite_guest', {
                              targetUserId: u.id,
                              targetUsername: u.name,
                            });
                            if (ok) notify(`Invitation sent to ${u.name}`);
                          }}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold text-white ${
                            alreadyGuest
                              ? 'bg-emerald-700/80'
                              : alreadyInvited
                              ? 'bg-zinc-700 text-[#FFE07D]'
                              : 'vm-gloss-red'
                          }`}
                        >
                          {alreadyGuest ? 'On Stage' : alreadyInvited ? 'Invited' : 'Invite'}
                        </button>
                      </div>
                    );
                  })
              )}
            </div>
          </div>
        </div>
      )}

      {activeSheet === 'report' && !isHost && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full vm-card-gold rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white inline-flex items-center gap-1.5">
                <Flag className="w-4 h-4 text-[#FF3847]" /> Report Live Stream
              </span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              {[
                'Inappropriate live content',
                'Harassment or abusive behavior',
                'Spam or scam links',
                'Underage or safety concern',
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
              placeholder="Describe the issue..."
              className="w-full rounded-xl vm-input p-2.5 text-xs resize-none"
            />
            <button
              type="button"
              disabled={reportBusy || !reportReason.trim()}
              onClick={async () => {
                setReportBusy(true);
                const res = await submitReportApi({
                  targetType: 'live',
                  targetId: stream.backendStreamId,
                  reason: reportReason.trim(),
                }).catch(() => ({ ok: false, error: 'Failed to submit report' }));
                setReportBusy(false);
                if (!res.ok) {
                  notify(res.error || 'Could not submit report');
                  return;
                }
                setActiveSheet(null);
                notify('Report submitted to moderation team');
              }}
              className="w-full h-10 rounded-full vm-gloss-red text-xs font-extrabold text-white disabled:opacity-60"
            >
              {reportBusy ? 'Submitting...' : 'Submit Report'}
            </button>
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
