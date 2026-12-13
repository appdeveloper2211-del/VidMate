import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Radio,
  Users,
  Video as VideoIcon,
  RefreshCw,
} from 'lucide-react';
import { ScreenId } from '../types';
import { DEFAULT_AVATAR_SVG } from '../data/mockData';
import { VerifiedBadge } from '../components/VidMateBrand';
import {
  fetchActiveLiveStreamsMeta,
  ServerLiveStream,
  subscribeRealtimeEvents,
} from '../services/permissionsApi';
import {
  FirestoreLiveSessionRecord,
  subscribeActiveLiveSessionsFirestore,
} from '../services/firebaseDataService';

export const GuestLiveScreen: React.FC<{
  onNavigate: (screen: ScreenId) => void;
  onSelectStream?: (stream: ServerLiveStream) => void;
}> = ({ onNavigate, onSelectStream }) => {
  const [streams, setStreams] = useState<ServerLiveStream[]>([]);
  const [fsStreams, setFsStreams] = useState<FirestoreLiveSessionRecord[]>([]);
  const [endedIds, setEndedIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(true);

  const loadStreams = useCallback(async () => {
    try {
      const { streams: list, endedIds: srvEnded } = await fetchActiveLiveStreamsMeta();
      if (srvEnded.length > 0) {
        setEndedIds((prev) => {
          const next = new Set(prev);
          for (const id of srvEnded) next.add(id);
          return next;
        });
        const endedSet = new Set(srvEnded);
        setFsStreams((prev) => prev.filter((fs) => !endedSet.has(fs.id)));
      }
      setStreams(list.filter((s) => s.isLive));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStreams();
    const unsubSse = subscribeRealtimeEvents({
      onStreamsUpdated: (data) => {
        if (data?.action === 'ended' && typeof data.streamId === 'string') {
          const id = data.streamId;
          setEndedIds((prev) => new Set(prev).add(id));
          setStreams((prev) => prev.filter((s) => s.id !== id));
          setFsStreams((prev) => prev.filter((fs) => fs.id !== id));
        }
        void loadStreams();
      },
      onStreamUpdated: (data) => {
        if (data?.isLive === false && typeof data.streamId === 'string') {
          const id = data.streamId;
          setEndedIds((prev) => new Set(prev).add(id));
          setStreams((prev) => prev.filter((s) => s.id !== id));
          setFsStreams((prev) => prev.filter((fs) => fs.id !== id));
        }
        void loadStreams();
      },
    });
    const unsubFs = subscribeActiveLiveSessionsFirestore((list) => {
      setFsStreams(list);
    });
    return () => {
      unsubSse();
      unsubFs();
    };
  }, [loadStreams]);

  const mergedStreams: ServerLiveStream[] = [...streams.filter((s) => !endedIds.has(s.id))];
  for (const fs of fsStreams) {
    if (endedIds.has(fs.id)) continue;
    if (!mergedStreams.some((s) => s.id === fs.id || s.channelName === fs.channelName)) {
      mergedStreams.push({
        id: fs.id,
        hostId: fs.hostUid,
        hostName: fs.hostName,
        hostAvatar: fs.coverUrl || DEFAULT_AVATAR_SVG,
        channelName: fs.channelName,
        category: fs.category,
        title: fs.title,
        coverTheme: 'Crimson Studio',
        viewers: fs.viewersCount,
        viewerIds: [fs.hostUid],
        likes: fs.likesCount,
        level: 0,
        vipLevel: 0,
        isLive: true,
        hostCamOn: true,
        hostMicOn: true,
        cameraFacing: 'user',
        guestRequests: [],
        approvedGuests: [],
        mutedUsers: [],
        blockedUsers: [],
        comments: [],
      });
    }
  }

  return (
    <div className="flex-1 flex flex-col vm-bg-app overflow-hidden">
      <header className="px-4 pt-3 pb-2 flex items-center justify-between border-b vm-divider">
        <button
          type="button"
          onClick={() => onNavigate('live')}
          className="w-8 h-8 flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <h1 className="text-sm font-display font-bold text-slate-900 dark:text-white">Guest Live Stage</h1>

        <button
          type="button"
          onClick={() => void loadStreams()}
          aria-label="Refresh Guest Live"
          className="w-8 h-8 flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 no-scrollbar">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500 dark:text-zinc-400">
            Checking active broadcasts accepting guests...
          </div>
        ) : mergedStreams.length === 0 ? (
          <div className="vm-card rounded-2xl p-6 text-center space-y-3">
            <VideoIcon className="w-9 h-9 text-[#FF3847] mx-auto" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">No Active Guest Broadcasts</h2>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              Start your own live broadcast or join an active live stream from the Live tab to request a guest seat.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('live')}
              className="px-5 py-2 rounded-full vm-gloss-red text-xs font-bold text-white inline-flex items-center gap-1.5"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Open Video Live</span>
            </button>
          </div>
        ) : (
          mergedStreams.map((s) => (
            <div
              key={s.id}
              className="vm-card rounded-2xl p-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={s.hostAvatar || DEFAULT_AVATAR_SVG}
                  alt={s.hostName}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full object-cover border border-[#F5B82E]"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {s.hostName}
                    </span>
                    <VerifiedBadge className="w-3 h-3 shrink-0" />
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-zinc-300 truncate">{s.title}</div>
                  <div className="text-[10px] text-slate-500 dark:text-zinc-400 flex items-center gap-2 mt-0.5 font-mono-num">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3 h-3" /> {s.viewers}
                    </span>
                    <span>· {s.approvedGuests.length} guests on stage</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (onSelectStream) {
                    onSelectStream(s);
                  } else {
                    onNavigate('live');
                  }
                }}
                className="px-3 py-1.5 rounded-full vm-gloss-red text-[10px] font-bold text-white shrink-0"
              >
                Watch &amp; Join
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
