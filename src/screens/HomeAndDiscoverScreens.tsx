import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  Heart,
  MessageCircle,
  Share2,
  Plus,
  Check,
  Music2,
  ChevronUp,
  ChevronDown,
  X,
  Send,
  ArrowLeft,
  Flame,
  Video as VideoIcon,
  Upload,
  Film,
  Gamepad2,
  Camera,
  Mic,
  MicOff,
  RefreshCw,
  Flag,
} from 'lucide-react';
import { ScreenId, UserProfile, VideoPost } from '../types';
import { DEFAULT_AVATAR_SVG } from '../data/mockData';
import { VerifiedBadge, CrownIcon } from '../components/VidMateBrand';
import {
  searchRegisteredUsersApi,
  ServerUserProfile,
  submitReportApi,
  toggleFollowApi,
} from '../services/permissionsApi';
import { auth } from '../services/firebaseClient';
import {
  toggleFollowInFirestore,
  uploadVideoAsset,
} from '../services/firebaseDataService';

interface HomeFeedProps {
  user: UserProfile;
  videos: VideoPost[];
  onToggleLike: (id: string) => void;
  onNavigate: (screen: ScreenId) => void;
  onViewProfile?: (userId: string) => void;
}

export const HomeFeedScreen: React.FC<HomeFeedProps> = ({
  user,
  videos,
  onToggleLike,
  onNavigate,
  onViewProfile,
}) => {
  const [activeTab, setActiveTab] = useState<'Following' | 'For You' | 'Trending'>('For You');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [followedIds, setFollowedIds] = useState<Record<string, boolean>>({});
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentsByVideo, setCommentsByVideo] = useState<
    Record<string, Array<{ id: string; user: string; text: string; time: string }>>
  >({});
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [reportVideoOpen, setReportVideoOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');

  const filtered = videos.filter((v) =>
    activeTab === 'For You' ? true : v.category === activeTab
  );
  const activeList = filtered.length > 0 ? filtered : videos;
  const safeIdx = activeList.length > 0 ? currentIndex % activeList.length : 0;
  const video = activeList[safeIdx];

  const handleNext = () => {
    if (activeList.length > 0) setCurrentIndex((prev) => (prev + 1) % activeList.length);
  };
  const handlePrev = () => {
    if (activeList.length > 0) {
      setCurrentIndex((prev) => (prev - 1 + activeList.length) % activeList.length);
    }
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!video || !commentText.trim()) return;
    setCommentsByVideo((prev) => ({
      ...prev,
      [video.id]: [
        { id: `c-${Date.now()}`, user: user.name, text: commentText.trim(), time: 'now' },
        ...(prev[video.id] || []),
      ],
    }));
    setCommentText('');
  };

  const showToast = (msg: string) => {
    setShareToast(msg);
    setTimeout(() => setShareToast(null), 1800);
  };

  const activeComments = video ? commentsByVideo[video.id] || [] : [];
  const isOwnVideo =
    Boolean(video) &&
    ((Boolean(video?.authorId) && video?.authorId === user.id) ||
      video?.handle === user.handle);

  return (
    <div className="relative flex-1 bg-black overflow-hidden select-none flex flex-col">
      {/* Top Navigation Bar: Games | Following | For You | Trending + Search */}
      <header className="relative z-20 flex items-center justify-between px-4 pt-3 pb-2">
        <button
          type="button"
          onClick={() => onNavigate('games')}
          aria-label="Open Games"
          className="px-2.5 py-1 rounded-full vm-gloss-dark-btn border-[#F5B82E]/50 text-[#FFE07D] text-[10px] font-bold flex items-center gap-1 hover:brightness-125"
        >
          <Gamepad2 className="w-3.5 h-3.5" />
          <span>Games</span>
        </button>
        <div className="flex items-center gap-5">
          {(['Following', 'For You', 'Trending'] as const).map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setActiveTab(tab);
                  setCurrentIndex(0);
                }}
                className={`relative pb-1 text-[13px] font-semibold whitespace-nowrap transition-colors ${
                  isActive ? 'text-white font-bold' : 'text-zinc-300/80 hover:text-white'
                }`}
              >
                {tab}
                {isActive && (
                  <span className="absolute left-1/2 -translate-x-1/2 -bottom-0.5 w-8 h-[2.5px] rounded-full bg-[#FF2436] shadow-[0_0_8px_#FF2436]" />
                )}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => onNavigate('discover')}
          aria-label="Discover creators"
          className="w-8 h-8 flex items-center justify-center text-white/90 hover:text-white"
        >
          <Search className="w-5 h-5" />
        </button>
      </header>

      {!video ? (
        <div className="flex-1 flex flex-col items-center justify-center px-6 text-center space-y-3">
          <div className="w-16 h-16 rounded-full vm-card-gold flex items-center justify-center">
            <Film className="w-8 h-8 text-[#FFE07D]" />
          </div>
          <h2 className="text-base font-display font-bold text-white">
            No Videos Posted Yet
          </h2>
          <p className="text-xs text-zinc-400 max-w-[260px]">
            Upload your first real short video using the + button below or jump into Live &amp; Party Rooms.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('create')}
              className="px-4 py-2 rounded-full vm-gloss-red text-xs font-bold text-white"
            >
              + Upload Video
            </button>
            <button
              type="button"
              onClick={() => onNavigate('live')}
              className="px-4 py-2 rounded-full vm-gloss-dark-btn text-xs font-bold text-[#FFE07D]"
            >
              Watch Live
            </button>
            <button
              type="button"
              onClick={() => onNavigate('games')}
              className="px-4 py-2 rounded-full vm-gloss-gold text-xs font-extrabold inline-flex items-center gap-1"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>Games</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Real Video Player or Poster */}
          {video.videoUrl ? (
            <video
              key={video.id}
              src={video.videoUrl}
              poster={video.poster || undefined}
              controls
              playsInline
              autoPlay
              loop
              className="absolute inset-0 w-full h-full object-cover bg-black"
            />
          ) : (
            <img
              src={video.poster || DEFAULT_AVATAR_SVG}
              alt={video.displayName}
              referrerPolicy="no-referrer"
              className={`absolute inset-0 w-full h-full object-cover transition-all duration-300 ${
                video.posterCropClass || 'object-center'
              }`}
            />
          )}

          {/* Contrast Scrims */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-transparent to-black/85 pointer-events-none" />

          {/* Vertical Video Switcher Arrows */}
          {activeList.length > 1 && (
            <div className="absolute right-3 top-16 z-20 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous video"
                className="w-7 h-7 rounded-full bg-black/50 border border-white/20 flex items-center justify-center text-white/80 hover:bg-[#E50914]/70"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next video"
                className="w-7 h-7 rounded-full bg-black/50 border border-white/20 flex items-center justify-center text-white/80 hover:bg-[#E50914]/70"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Right Action Rail */}
          <div className="absolute right-3 bottom-7 z-20 flex flex-col items-center gap-4">
            <div className="relative mb-1">
              <button
                type="button"
                onClick={() => {
                  if (video.authorId && onViewProfile) {
                    onViewProfile(video.authorId);
                  } else {
                    onNavigate('profile');
                  }
                }}
                className="w-11 h-11 rounded-full p-[1.5px] bg-gradient-to-tr from-[#E50914] to-[#F5B82E] block overflow-hidden shadow-[0_0_12px_rgba(229,9,20,0.6)]"
              >
                <img
                  src={video.avatar || DEFAULT_AVATAR_SVG}
                  alt={video.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full rounded-full object-cover"
                />
              </button>
              {!isOwnVideo && video.authorId && (
                <button
                  type="button"
                  onClick={async () => {
                    const targetId = video.authorId!;
                    const next = !followedIds[targetId];
                    const res = await toggleFollowApi(targetId, next, video.displayName);
                    if (!res.ok) {
                      showToast(res.error || 'Cannot follow');
                      return;
                    }
                    void toggleFollowInFirestore(targetId, video.displayName, next);
                    setFollowedIds((prev) => ({ ...prev, [targetId]: next }));
                  }}
                  aria-label="Follow creator"
                  className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full flex items-center justify-center border border-white text-white shadow ${
                    followedIds[video.authorId] ? 'bg-emerald-600' : 'bg-[#E50914]'
                  }`}
                >
                  {followedIds[video.authorId] ? (
                    <Check className="w-3 h-3" strokeWidth={3} />
                  ) : (
                    <Plus className="w-3 h-3" strokeWidth={3} />
                  )}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => onToggleLike(video.id)}
              className="flex flex-col items-center gap-0.5 group"
            >
              <div className="w-10 h-10 flex items-center justify-center">
                <Heart
                  className={`w-7 h-7 transition-transform group-active:scale-125 ${
                    video.likedByMe
                      ? 'fill-[#FF2436] text-[#FF2436] drop-shadow-[0_0_10px_rgba(255,36,54,0.8)]'
                      : 'fill-white/95 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]'
                  }`}
                />
              </div>
              <span className="text-[11px] font-bold text-white drop-shadow font-mono-num">
                {video.likesDisplay}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowComments(true)}
              className="flex flex-col items-center gap-0.5"
            >
              <div className="w-10 h-10 flex items-center justify-center">
                <MessageCircle className="w-7 h-7 fill-white/90 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]" />
              </div>
              <span className="text-[11px] font-bold text-white drop-shadow font-mono-num">
                {activeComments.length || video.commentsDisplay}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href).catch(() => {});
                showToast('Video link copied!');
              }}
              className="flex flex-col items-center gap-0.5"
            >
              <div className="w-10 h-10 flex items-center justify-center">
                <Share2 className="w-6 h-6 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]" />
              </div>
              <span className="text-[11px] font-bold text-white drop-shadow font-mono-num">
                {video.sharesDisplay}
              </span>
            </button>

            {!isOwnVideo && (
              <button
                type="button"
                onClick={() => {
                  setReportReason('');
                  setReportVideoOpen(true);
                }}
                aria-label="Report video"
                className="flex flex-col items-center gap-0.5"
              >
                <div className="w-9 h-9 rounded-full bg-black/45 flex items-center justify-center">
                  <Flag className="w-4 h-4 text-white/90" />
                </div>
              </button>
            )}
          </div>

          {/* Bottom-Left Creator Caption Overlay */}
          <div className="absolute left-4 right-20 bottom-6 z-20 flex flex-col gap-1">
            <div className="flex items-center gap-1.5">
              <span className="font-display font-bold text-[15px] text-white drop-shadow">
                {video.handle}
              </span>
              {video.verified && <VerifiedBadge className="w-3.5 h-3.5" />}
            </div>
            <p className="text-[13px] text-white/95 font-medium leading-snug drop-shadow">
              {video.caption}
            </p>
            <p className="text-[11px] text-zinc-300 font-medium drop-shadow">
              {video.hashtags}
            </p>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-200/90">
              <Music2 className="w-3.5 h-3.5 text-[#FF4657]" />
              <span className="truncate max-w-[190px]">{video.soundName}</span>
            </div>
          </div>
        </>
      )}

      {shareToast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full vm-gloss-red text-xs font-semibold text-white shadow-lg">
          {shareToast}
        </div>
      )}

      {/* Interactive Comments Drawer */}
      {showComments && video && (
        <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-sm flex flex-col justify-end">
          <div className="h-[62%] rounded-t-3xl bg-[#100407] border-t border-[#ff3a4a]/50 flex flex-col">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
              <span className="text-sm font-bold text-white">
                {activeComments.length} Comments
              </span>
              <button
                type="button"
                onClick={() => setShowComments(false)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-zinc-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-3 space-y-3 no-scrollbar">
              {activeComments.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-400">
                  Be the first to comment on this video!
                </div>
              ) : (
                activeComments.map((c) => (
                  <div key={c.id} className="flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-[#E50914]/30 border border-[#FF4657]/50 flex items-center justify-center text-[11px] font-bold shrink-0">
                      {c.user[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-zinc-200">{c.user}</span>
                        <span className="text-[10px] text-zinc-500">{c.time}</span>
                      </div>
                      <p className="text-xs text-zinc-300 mt-0.5">{c.text}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={handleAddComment}
              className="p-3 border-t border-white/10 flex items-center gap-2"
            >
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add a comment..."
                className="flex-1 h-9 rounded-full vm-input px-4 text-xs text-white placeholder:text-zinc-500"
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
      )}

      {reportVideoOpen && video && (
        <div className="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!reportReason.trim()) {
                showToast('Enter a reason to report');
                return;
              }
              const res = await submitReportApi({
                targetType: 'video',
                targetId: video.id,
                reason: reportReason.trim(),
              });
              setReportVideoOpen(false);
              showToast(res.ok ? 'Video reported to Super Admin' : res.error || 'Report failed');
            }}
            className="w-full rounded-3xl vm-modal-sheet border p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white">
                Report Video
              </h3>
              <button
                type="button"
                onClick={() => setReportVideoOpen(false)}
                className="w-7 h-7 rounded-full vm-gloss-dark-btn flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Describe the issue..."
              className="w-full rounded-xl vm-input p-2.5 text-xs resize-none"
            />
            <button type="submit" className="w-full h-10 rounded-full vm-gloss-red text-xs font-bold text-white">
              Submit Report
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export const DiscoverScreen: React.FC<{
  currentUser: UserProfile;
  onNavigate: (screen: ScreenId) => void;
  onViewProfile?: (userId: string) => void;
}> = ({ currentUser, onNavigate, onViewProfile }) => {
  const [query, setQuery] = useState('');
  const [creators, setCreators] = useState<ServerUserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [followed, setFollowed] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void searchRegisteredUsersApi(query)
      .then((list) => {
        if (active) setCreators(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  };

  return (
    <div className="flex-1 flex flex-col vm-bg-app overflow-hidden relative">
      <header className="px-4 pt-3 pb-2 flex items-center gap-2.5 border-b vm-divider">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="w-8 h-8 flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-[#FF4657] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search real creators by name, handle, or ID..."
            className="w-full h-9 rounded-full vm-input pl-9 pr-3 text-xs placeholder:text-slate-400 dark:placeholder:text-zinc-500"
          />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 no-scrollbar">
        <div
          onClick={() => onNavigate('live')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('live')}
          className="vm-card-gold rounded-2xl p-3.5 flex items-center justify-between cursor-pointer hover:brightness-110 transition-all"
        >
          <div className="flex items-center gap-3">
            <CrownIcon className="w-10 h-7 shrink-0" />
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-[#FFE07D]">
                <Flame className="w-3.5 h-3.5 text-[#FF3847]" />
                <span>Live Video Showcase</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-zinc-300 mt-0.5">
                Explore active live broadcasts right now
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full vm-gloss-red text-[11px] font-bold text-white">
            Watch
          </span>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-sm font-display font-bold text-slate-900 dark:text-white">Registered Creators</h2>
            <span className="text-[11px] text-amber-600 dark:text-[#F5B82E] font-medium font-mono-num">
              {creators.length} found
            </span>
          </div>

          {loading ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-zinc-400">Searching users...</div>
          ) : creators.length === 0 ? (
            <div className="vm-card rounded-2xl p-6 text-center text-xs text-slate-500 dark:text-zinc-400">
              No registered users matched your search.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {creators.map((c) => {
                const isMe = c.id === currentUser.id;
                return (
                  <div
                    key={c.id}
                    className="vm-card rounded-2xl p-3 flex flex-col items-center text-center relative overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => onViewProfile?.(c.id)}
                      className="w-16 h-16 rounded-full p-[2px] bg-gradient-to-tr from-[#E50914] via-[#F5B82E] to-[#FF4657] mt-1"
                    >
                      <img
                        src={c.avatar || DEFAULT_AVATAR_SVG}
                        alt={c.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full rounded-full object-cover"
                      />
                    </button>

                    <div className="mt-2 flex items-center gap-1 max-w-full">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{c.name}</span>
                      {c.verified && <VerifiedBadge className="w-3 h-3" />}
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-zinc-400 truncate max-w-full">
                      {c.handle}
                    </span>
                    <span className="text-[10px] text-amber-600 dark:text-[#F5B82E] font-semibold mt-0.5 font-mono-num">
                      {c.followersCount} Followers
                    </span>

                    {isMe ? (
                      <button
                        type="button"
                        onClick={() => onNavigate('profile')}
                        className="mt-2.5 w-full py-1.5 rounded-full text-[11px] font-bold vm-gloss-dark-btn text-amber-600 dark:text-[#FFE07D]"
                      >
                        Your Profile
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          const next = !followed[c.id];
                          const res = await toggleFollowApi(c.id, next, c.name);
                          if (!res.ok) {
                            showToast(res.error || 'Could not update follow');
                            return;
                          }
                          void toggleFollowInFirestore(c.id, c.name, next);
                          setFollowed((prev) => ({ ...prev, [c.id]: next }));
                        }}
                        className={`mt-2.5 w-full py-1.5 rounded-full text-[11px] font-bold transition-all ${
                          followed[c.id]
                            ? 'vm-gloss-dark-btn'
                            : 'vm-gloss-red text-white'
                        }`}
                      >
                        {followed[c.id] ? 'Following' : '+ Follow'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {toast && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full vm-gloss-gold text-xs font-extrabold shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
};

interface CreateVideoProps {
  user: UserProfile;
  onNavigate: (screen: ScreenId) => void;
  onPublishVideo: (payload: {
    caption: string;
    hashtags: string;
    sound: string;
    videoUrl?: string;
    poster: string;
  }) => Promise<void> | void;
}

export const CreateVideoScreen: React.FC<CreateVideoProps> = ({
  user,
  onNavigate,
  onPublishVideo,
}) => {
  const [selectedFilter, setSelectedFilter] = useState<'Royal Red' | 'Golden' | 'Obsidian' | 'Vivid'>('Royal Red');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string>('');
  const [posterPreviewUrl, setPosterPreviewUrl] = useState<string>(user.avatar || DEFAULT_AVATAR_SVG);
  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState('#VidMateLive');
  const [sound, setSound] = useState('Original Sound');
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Real Camera + Real Mic + Real Camera Rotating state
  const [cameraMode, setCameraMode] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [cameraMicOn, setCameraMicOn] = useState(true);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const activeCameraDeviceRef = useRef<string | null>(null);

  const filterClasses = {
    'Royal Red': 'saturate-125 contrast-110 sepia-[0.15] hue-rotate-[-12deg]',
    Golden: 'saturate-130 brightness-105 sepia-[0.22]',
    Obsidian: 'contrast-125 brightness-95 saturate-75',
    Vivid: 'saturate-150 contrast-105',
  };

  const stopCreateCamera = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      cameraStreamRef.current = null;
    }
    if (cameraVideoRef.current) {
      cameraVideoRef.current.srcObject = null;
    }
    setRecording(false);
  };

  useEffect(() => {
    return () => stopCreateCamera();
  }, []);

  useEffect(() => {
    if (!recording) {
      setRecordSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    if (cameraMode && cameraVideoRef.current && cameraStreamRef.current) {
      cameraVideoRef.current.srcObject = cameraStreamRef.current;
      void cameraVideoRef.current.play().catch(() => {});
    }
  }, [cameraMode, cameraFacing]);

  const startCreateCamera = async (
    targetFacing: 'user' | 'environment' = cameraFacing,
    isFlip = false
  ) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Camera capture is unavailable in this browser.');
      return;
    }
    setErrorMsg(null);
    const prevId = activeCameraDeviceRef.current;
    stopCreateCamera();

    let pickedDeviceId: string | undefined;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === 'videoinput');
      if (cams.length > 1) {
        const matcher =
          targetFacing === 'environment'
            ? /back|rear|environment|world|wide|ultra/i
            : /front|user|face|selfie/i;
        const idx = cams.findIndex((d) => d.deviceId === prevId);
        const nextCycle = idx >= 0 ? cams[(idx + 1) % cams.length] : undefined;
        const match =
          cams.find((d) => d.deviceId && d.deviceId !== prevId && matcher.test(d.label || '')) ||
          (isFlip && nextCycle && nextCycle.deviceId !== prevId ? nextCycle : undefined) ||
          (isFlip ? cams.find((d) => d.deviceId && d.deviceId !== prevId) : undefined);
        pickedDeviceId = match?.deviceId;
      }
    } catch {
      // ignore enumeration errors
    }

    const audioConstraint: MediaTrackConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    };

    const videoCandidates: MediaTrackConstraints[] = [];
    if (pickedDeviceId) {
      videoCandidates.push({ deviceId: { exact: pickedDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } });
    }
    videoCandidates.push({ facingMode: { exact: targetFacing }, width: { ideal: 1280 }, height: { ideal: 720 } });
    videoCandidates.push({ facingMode: { ideal: targetFacing }, width: { ideal: 1280 }, height: { ideal: 720 } });

    let stream: MediaStream | null = null;
    let lastErr: unknown = null;
    for (const videoConstraint of videoCandidates) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraint,
          audio: audioConstraint,
        });
        break;
      } catch (err) {
        lastErr = err;
        try {
          // Video-only fallback if microphone denied separately
          stream = await navigator.mediaDevices.getUserMedia({
            video: videoConstraint,
            audio: false,
          });
          setCameraMicOn(false);
          break;
        } catch {
          // continue trying next video constraint
        }
      }
    }

    if (!stream) {
      const msg =
        lastErr instanceof Error && /permission|notallowed/i.test(lastErr.message + lastErr.name)
          ? 'Camera/microphone permission denied. Allow access in browser settings and retry.'
          : 'Could not access hardware camera. Try choosing a video file instead.';
      setErrorMsg(msg);
      return;
    }

    stream.getAudioTracks().forEach((t) => {
      t.enabled = cameraMicOn;
    });
    const activeVid = stream.getVideoTracks()[0];
    const devId = activeVid?.getSettings?.()?.deviceId;
    if (devId) activeCameraDeviceRef.current = devId;

    cameraStreamRef.current = stream;
    setVideoPreviewUrl('');
    setVideoFile(null);
    setCameraFacing(targetFacing);
    setCameraMode(true);
    if (cameraVideoRef.current) {
      cameraVideoRef.current.srcObject = stream;
      void cameraVideoRef.current.play().catch(() => {});
    }
  };

  const handleToggleCreateMic = () => {
    const next = !cameraMicOn;
    setCameraMicOn(next);
    cameraStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const handleFlipCreateCamera = async () => {
    if (recording) return;
    const nextFacing: 'user' | 'environment' =
      cameraFacing === 'user' ? 'environment' : 'user';
    await startCreateCamera(nextFacing, true);
  };

  const handleToggleRecording = () => {
    if (recording) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setRecording(false);
      return;
    }
    const stream = cameraStreamRef.current;
    if (!stream || typeof MediaRecorder === 'undefined') {
      setErrorMsg('Video recording is unavailable in this browser.');
      return;
    }
    try {
      recordedChunksRef.current = [];
      const preferredMime = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };
      recorder.onstop = () => {
        const mime = recorder.mimeType || 'video/webm';
        const blob = new Blob(recordedChunksRef.current, { type: mime });
        if (blob.size > 0) {
          const file = new File([blob], `vidmate-${Date.now()}.webm`, { type: mime });
          setVideoFile(file);
          setVideoPreviewUrl(URL.createObjectURL(blob));
          stopCreateCamera();
          setCameraMode(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
    } catch {
      setErrorMsg('Unable to start camera recording.');
    }
  };

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCreateCamera();
    setCameraMode(false);
    setErrorMsg(null);
    setVideoFile(file);
    setVideoPreviewUrl(URL.createObjectURL(file));
  };

  const handlePosterFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPosterPreviewUrl(URL.createObjectURL(file));
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoFile && !caption.trim()) {
      setErrorMsg('Please record or select a video, or enter a caption before publishing.');
      return;
    }
    setUploading(true);
    setErrorMsg(null);
    try {
      let finalVideoUrl = videoPreviewUrl;
      if (videoFile && auth.currentUser) {
        try {
          finalVideoUrl = await uploadVideoAsset(auth.currentUser.uid, videoFile);
        } catch {
          finalVideoUrl = videoPreviewUrl;
        }
      }
      await onPublishVideo({
        caption: caption.trim() || 'New VidMate Clip',
        hashtags: hashtags.trim() || '#VidMateLive',
        sound: sound.trim() || 'Original Sound',
        videoUrl: finalVideoUrl || undefined,
        poster: posterPreviewUrl || user.avatar || DEFAULT_AVATAR_SVG,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish video.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="relative flex-1 flex flex-col bg-[#060204] overflow-hidden">
      {/* Real Hardware Camera Preview, Recorded/Selected Video Preview, or Studio Backdrop */}
      {cameraMode ? (
        <video
          ref={cameraVideoRef}
          autoPlay
          playsInline
          muted
          className={`absolute inset-0 w-full h-full object-cover ${
            cameraFacing === 'user' ? 'scale-x-[-1]' : ''
          } ${filterClasses[selectedFilter]}`}
        />
      ) : videoPreviewUrl ? (
        <video
          src={videoPreviewUrl}
          controls
          playsInline
          autoPlay
          loop
          muted
          className={`absolute inset-0 w-full h-full object-cover ${filterClasses[selectedFilter]}`}
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 30%, rgba(229,9,20,0.32), #060204 70%)',
          }}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-transparent to-black/92 pointer-events-none" />

      {/* Top Bar */}
      <header className="relative z-20 px-4 pt-3 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            stopCreateCamera();
            onNavigate('home');
          }}
          className="w-9 h-9 rounded-full bg-black/50 border border-white/20 flex items-center justify-center text-white"
        >
          <X className="w-4 h-4" />
        </button>

        <span className="text-sm font-display font-bold text-white">
          {recording ? `REC 00:${String(recordSeconds).padStart(2, '0')}` : 'Create Video'}
        </span>

        <button
          type="button"
          onClick={() => {
            stopCreateCamera();
            onNavigate('live');
          }}
          className="px-3 py-1 rounded-full vm-gloss-red text-[11px] font-bold text-white"
        >
          Go Live
        </button>
      </header>

      {/* Camera Mode Quick Hardware Controls (Rotate Camera, Mic On/Off, Record) */}
      {cameraMode && (
        <div className="relative z-20 flex-1 flex flex-col items-end justify-between px-4 py-3 pointer-events-none">
          <div className="flex flex-col items-center gap-2.5 pointer-events-auto">
            <button
              type="button"
              onClick={() => void handleFlipCreateCamera()}
              disabled={recording}
              aria-label="Rotate Camera"
              className="w-10 h-10 rounded-full bg-black/65 border border-white/30 flex flex-col items-center justify-center text-white disabled:opacity-40"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <span className="text-[9px] font-bold text-white drop-shadow">
              {cameraFacing === 'user' ? 'Front' : 'Rear'}
            </span>

            <button
              type="button"
              onClick={handleToggleCreateMic}
              aria-label={cameraMicOn ? 'Mute Camera Mic' : 'Unmute Camera Mic'}
              className={`w-10 h-10 rounded-full border flex items-center justify-center ${
                cameraMicOn
                  ? 'bg-gradient-to-tr from-emerald-500 to-violet-600 border-white/40 text-white'
                  : 'bg-[#E50914] border-red-300 text-white'
              }`}
            >
              {cameraMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            </button>
            <span className="text-[9px] font-bold text-white drop-shadow">
              {cameraMicOn ? 'Mic On' : 'Mic Off'}
            </span>
          </div>

          <div className="self-center pointer-events-auto pb-2 flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                stopCreateCamera();
                setCameraMode(false);
              }}
              className="px-3.5 py-2 rounded-full vm-gloss-dark-btn text-[11px] font-bold text-zinc-200"
            >
              Close Camera
            </button>
            <button
              type="button"
              onClick={handleToggleRecording}
              className={`px-5 py-2.5 rounded-full text-xs font-extrabold text-white shadow-lg flex items-center gap-2 ${
                recording ? 'bg-[#E50914] animate-pulse border border-white/60' : 'vm-gloss-red'
              }`}
            >
              <span
                className={`w-2.5 h-2.5 ${recording ? 'bg-white rounded-xs' : 'bg-white rounded-full'}`}
              />
              <span>{recording ? 'Stop Recording' : 'Start Recording'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Center Picker When No Video Selected & Camera Closed */}
      {!videoPreviewUrl && !cameraMode && (
        <div className="relative z-20 flex-1 flex flex-col items-center justify-center px-6 text-center space-y-3">
          <div className="w-16 h-16 rounded-full vm-gloss-red flex items-center justify-center shadow-[0_0_24px_rgba(229,9,20,0.6)]">
            <VideoIcon className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-base font-display font-bold text-white">
            Record or Upload a Video
          </h2>
          <p className="text-xs text-zinc-400">
            Open your real camera &amp; mic to record with front/rear flip, or upload an MP4/WebM clip.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => void startCreateCamera(cameraFacing, false)}
              className="px-5 py-2.5 rounded-full vm-gloss-red text-xs font-extrabold text-white inline-flex items-center gap-2"
            >
              <Camera className="w-4 h-4" />
              <span>Open Camera</span>
            </button>
            <label className="px-5 py-2.5 rounded-full vm-gloss-gold text-xs font-extrabold cursor-pointer inline-flex items-center gap-2">
              <Upload className="w-4 h-4" />
              <span>Choose Video File</span>
              <input
                type="file"
                accept="video/*"
                onChange={handleVideoFileChange}
                className="hidden"
              />
            </label>
          </div>
        </div>
      )}

      {/* Bottom Filter & Publish Controls */}
      <div className="relative z-20 mt-auto px-4 pb-5 space-y-3">
        <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar">
          {(['Royal Red', 'Golden', 'Obsidian', 'Vivid'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setSelectedFilter(f)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${
                selectedFilter === f
                  ? 'vm-gloss-red text-white'
                  : 'bg-black/65 border border-white/25 text-zinc-200'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <form onSubmit={handlePublish} className="vm-card rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void startCreateCamera(cameraFacing, false)}
                className="px-3 py-1.5 rounded-full vm-gloss-dark-btn text-[10px] font-bold text-white inline-flex items-center gap-1"
              >
                <Camera className="w-3 h-3 text-[#FF3847]" />
                <span>{cameraMode ? 'Restart Cam' : 'Camera'}</span>
              </button>
              <label className="px-3 py-1.5 rounded-full vm-gloss-dark-btn text-[10px] font-bold text-[#FFE07D] cursor-pointer inline-flex items-center gap-1">
                <Upload className="w-3 h-3" />
                <span>{videoFile ? 'Change Video' : 'Select Video'}</span>
                <input
                  type="file"
                  accept="video/*"
                  onChange={handleVideoFileChange}
                  className="hidden"
                />
              </label>
            </div>
            <label className="px-3 py-1.5 rounded-full vm-gloss-dark-btn text-[10px] font-bold text-zinc-200 cursor-pointer">
              Cover Image
              <input
                type="file"
                accept="image/*"
                onChange={handlePosterFileChange}
                className="hidden"
              />
            </label>
          </div>

          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Write a real caption..."
            className="w-full h-9 rounded-xl vm-input px-3 text-xs text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={hashtags}
              onChange={(e) => setHashtags(e.target.value)}
              placeholder="#VidMateLive"
              className="w-full h-9 rounded-xl vm-input px-3 text-xs text-zinc-300"
            />
            <input
              type="text"
              value={sound}
              onChange={(e) => setSound(e.target.value)}
              placeholder="Sound name"
              className="w-full h-9 rounded-xl vm-input px-3 text-xs text-zinc-300"
            />
          </div>

          {errorMsg && <div className="text-[11px] text-red-400">{errorMsg}</div>}

          <button
            type="submit"
            disabled={uploading}
            className="w-full h-10 rounded-full vm-gloss-red font-bold text-xs text-white disabled:opacity-50"
          >
            {uploading ? 'Publishing...' : 'Publish to Home Feed'}
          </button>
        </form>
      </div>
    </div>
  );
};
