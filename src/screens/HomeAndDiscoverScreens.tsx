import React, { useState } from 'react';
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
  Sparkles,
  SlidersHorizontal,
  Video as VideoIcon,
  Timer,
  Upload,
} from 'lucide-react';
import { ScreenId, VideoPost } from '../types';
import { PORTRAITS } from '../data/mockData';
import { VerifiedBadge, CrownIcon } from '../components/VidMateBrand';

interface HomeFeedProps {
  videos: VideoPost[];
  onToggleLike: (id: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

export const HomeFeedScreen: React.FC<HomeFeedProps> = ({
  videos,
  onToggleLike,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<'Following' | 'For You' | 'Trending'>('For You');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [followedIds, setFollowedIds] = useState<Record<string, boolean>>({});
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [comments, setComments] = useState([
    { id: 'c1', user: 'Ali_Raj', text: 'Obsessed with this look ❤️🔥', time: '2m' },
    { id: 'c2', user: 'Mehak 💕', text: 'Queen of VidMate LIVE 👑', time: '5m' },
    { id: 'c3', user: 'Zain', text: 'Lighting & vibes are unreal!', time: '11m' },
  ]);
  const [shareToast, setShareToast] = useState(false);

  const filtered = videos.filter((v) =>
    activeTab === 'For You' ? true : v.category === activeTab
  );
  const activeList = filtered.length > 0 ? filtered : videos;
  const safeIdx = currentIndex % activeList.length;
  const video = activeList[safeIdx];

  const handleNext = () => setCurrentIndex((prev) => (prev + 1) % activeList.length);
  const handlePrev = () =>
    setCurrentIndex((prev) => (prev - 1 + activeList.length) % activeList.length);

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setComments((prev) => [
      { id: `c-${Date.now()}`, user: 'Sania Khan ♡', text: commentText.trim(), time: 'now' },
      ...prev,
    ]);
    setCommentText('');
  };

  const handleShare = () => {
    setShareToast(true);
    setTimeout(() => setShareToast(false), 1800);
  };

  return (
    <div className="relative flex-1 bg-black overflow-hidden select-none">
      {/* Full-bleed vertical video portrait */}
      <img
        src={video.poster}
        alt={video.displayName}
        referrerPolicy="no-referrer"
        className={`absolute inset-0 w-full h-full object-cover transition-all duration-300 ${
          video.posterCropClass || 'object-center'
        }`}
      />

      {/* Contrast Scrims */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-transparent to-black/85 pointer-events-none" />

      {/* Top Navigation Bar: Following | For You | Trending + Search */}
      <header className="relative z-20 flex items-center justify-between px-4 pt-3 pb-2">
        <div className="w-8" />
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

      {/* Subtle Vertical Video Switcher Arrows (Right Top) */}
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

      {/* Right Action Rail */}
      <div className="absolute right-3 bottom-7 z-20 flex flex-col items-center gap-4">
        {/* Creator Avatar + Follow + */}
        <div className="relative mb-1">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="w-11 h-11 rounded-full p-[1.5px] bg-gradient-to-tr from-[#E50914] to-[#F5B82E] block overflow-hidden shadow-[0_0_12px_rgba(229,9,20,0.6)]"
          >
            <img
              src={video.avatar}
              alt={video.displayName}
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-cover"
            />
          </button>
          <button
            type="button"
            onClick={() =>
              setFollowedIds((prev) => ({ ...prev, [video.id]: !prev[video.id] }))
            }
            aria-label="Follow creator"
            className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full flex items-center justify-center border border-white text-white shadow ${
              followedIds[video.id] ? 'bg-emerald-600' : 'bg-[#E50914]'
            }`}
          >
            {followedIds[video.id] ? (
              <Check className="w-3 h-3" strokeWidth={3} />
            ) : (
              <Plus className="w-3 h-3" strokeWidth={3} />
            )}
          </button>
        </div>

        {/* Heart / Likes */}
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

        {/* Comments */}
        <button
          type="button"
          onClick={() => setShowComments(true)}
          className="flex flex-col items-center gap-0.5"
        >
          <div className="w-10 h-10 flex items-center justify-center">
            <MessageCircle className="w-7 h-7 fill-white/90 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]" />
          </div>
          <span className="text-[11px] font-bold text-white drop-shadow font-mono-num">
            {video.commentsDisplay}
          </span>
        </button>

        {/* Share */}
        <button
          type="button"
          onClick={handleShare}
          className="flex flex-col items-center gap-0.5"
        >
          <div className="w-10 h-10 flex items-center justify-center">
            <Share2 className="w-6 h-6 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]" />
          </div>
          <span className="text-[11px] font-bold text-white drop-shadow font-mono-num">
            {video.sharesDisplay}
          </span>
        </button>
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

      {/* Share Toast */}
      {shareToast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full vm-gloss-red text-xs font-semibold text-white shadow-lg">
          Video link copied!
        </div>
      )}

      {/* Interactive Comments Drawer */}
      {showComments && (
        <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-sm flex flex-col justify-end">
          <div className="h-[62%] rounded-t-3xl bg-[#100407] border-t border-[#ff3a4a]/50 flex flex-col">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
              <span className="text-sm font-bold text-white">
                {video.commentsDisplay} Comments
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
              {comments.map((c) => (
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
              ))}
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
    </div>
  );
};

export const DiscoverScreen: React.FC<{ onNavigate: (screen: ScreenId) => void }> = ({
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [followed, setFollowed] = useState<Record<string, boolean>>({ c1: true });
  const [activeTag, setActiveTag] = useState('All');

  const creators = [
    {
      id: 'c1',
      name: 'Ayesha Khan',
      handle: '@Ayesha Khan',
      followers: '940K',
      tag: 'Dance & Reels',
      avatar: PORTRAITS.ayesha,
      verified: true,
      live: false,
    },
    {
      id: 'c2',
      name: 'Sania Khan ♡',
      handle: '@SaniaKhan',
      followers: '1.2M',
      tag: 'PK Queen',
      avatar: PORTRAITS.sania,
      verified: true,
      live: true,
    },
    {
      id: 'c3',
      name: 'Ali_Raj',
      handle: '@Ali_Raj',
      followers: '510K',
      tag: 'Gaming & Music',
      avatar: PORTRAITS.ali,
      verified: true,
      live: true,
    },
    {
      id: 'c4',
      name: 'Mehak 💕',
      handle: '@Mehak',
      followers: '380K',
      tag: 'Shayari & Audio',
      avatar: PORTRAITS.mehak,
      verified: false,
      live: true,
    },
    {
      id: 'c5',
      name: 'Zain',
      handle: '@ZainLive',
      followers: '420K',
      tag: 'Talk Show',
      avatar: PORTRAITS.zain,
      verified: true,
      live: true,
    },
    {
      id: 'c6',
      name: 'Zara Star',
      handle: '@ZaraOfficial',
      followers: '670K',
      tag: 'PK Challenger',
      avatar: PORTRAITS.opponent,
      verified: true,
      live: true,
    },
  ];

  const tags = ['All', '#VidMateLive', '#PKBattle', '#MusicRoom', '#Trending'];

  const visible = creators.filter((c) => {
    const matchesQ =
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.tag.toLowerCase().includes(query.toLowerCase());
    if (!matchesQ) return false;
    if (activeTag === '#PKBattle') return c.tag.includes('PK');
    if (activeTag === '#MusicRoom') return c.tag.includes('Music') || c.tag.includes('Shayari');
    return true;
  });

  return (
    <div className="flex-1 flex flex-col bg-[#060204] overflow-hidden">
      <header className="px-4 pt-3 pb-2 flex items-center gap-2.5 border-b border-[#ff3a4a]/20">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="w-8 h-8 flex items-center justify-center text-zinc-300 hover:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-[#FF4657] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search creators, rooms, hashtags..."
            className="w-full h-9 rounded-full vm-input pl-9 pr-3 text-xs text-white placeholder:text-zinc-500"
          />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 no-scrollbar">
        {/* Trending Hashtags */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {tags.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActiveTag(t)}
              className={`px-3.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-all ${
                activeTag === t
                  ? 'vm-gloss-red text-white'
                  : 'vm-gloss-dark-btn text-zinc-300 hover:text-white'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Featured PK Event Banner */}
        <div
          onClick={() => onNavigate('pk')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('pk')}
          className="vm-card-gold rounded-2xl p-3.5 flex items-center justify-between cursor-pointer hover:brightness-110 transition-all"
        >
          <div className="flex items-center gap-3">
            <CrownIcon className="w-10 h-7 shrink-0" />
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#FFE07D]">
                <Flame className="w-3.5 h-3.5 text-[#FF3847]" />
                <span>Royal PK Championship</span>
              </div>
              <p className="text-[11px] text-zinc-300 mt-0.5">
                Watch Sania vs Zara live battle now
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full vm-gloss-red text-[11px] font-bold text-white">
            Watch
          </span>
        </div>

        {/* Creator Cards Grid */}
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-sm font-display font-bold text-white">Trending Creators</h2>
            <span className="text-[11px] text-[#F5B82E] font-medium">Top Rising</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {visible.map((c) => (
              <div
                key={c.id}
                className="vm-card rounded-2xl p-3 flex flex-col items-center text-center relative overflow-hidden"
              >
                {c.live && (
                  <button
                    type="button"
                    onClick={() => onNavigate('live')}
                    className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#E50914] text-[9px] font-extrabold text-white tracking-wider shadow"
                  >
                    LIVE
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate('profile')}
                  className="w-16 h-16 rounded-full p-[2px] bg-gradient-to-tr from-[#E50914] via-[#F5B82E] to-[#FF4657] mt-1"
                >
                  <img
                    src={c.avatar}
                    alt={c.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover"
                  />
                </button>

                <div className="mt-2 flex items-center gap-1 max-w-full">
                  <span className="text-xs font-bold text-white truncate">{c.name}</span>
                  {c.verified && <VerifiedBadge className="w-3 h-3" />}
                </div>
                <span className="text-[10px] text-zinc-400">{c.tag}</span>
                <span className="text-[10px] text-[#F5B82E] font-semibold mt-0.5 font-mono-num">
                  {c.followers} Followers
                </span>

                <button
                  type="button"
                  onClick={() =>
                    setFollowed((prev) => ({ ...prev, [c.id]: !prev[c.id] }))
                  }
                  className={`mt-2.5 w-full py-1.5 rounded-full text-[11px] font-bold transition-all ${
                    followed[c.id]
                      ? 'vm-gloss-dark-btn text-zinc-200'
                      : 'vm-gloss-red text-white'
                  }`}
                >
                  {followed[c.id] ? 'Following' : '+ Follow'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

interface CreateVideoProps {
  onNavigate: (screen: ScreenId) => void;
  onPublishVideo: (caption: string, hashtags: string, sound: string) => void;
}

export const CreateVideoScreen: React.FC<CreateVideoProps> = ({
  onNavigate,
  onPublishVideo,
}) => {
  const [selectedFilter, setSelectedFilter] = useState<'Royal Red' | 'Golden' | 'Obsidian' | 'Vivid'>('Royal Red');
  const [speed, setSpeed] = useState<'0.5x' | '1x' | '2x'>('1x');
  const [timerSec, setTimerSec] = useState<3 | 10>(3);
  const [recording, setRecording] = useState(false);
  const [recordedClip, setRecordedClip] = useState(false);
  const [caption, setCaption] = useState('Crimson Studio Vibes ❤️');
  const [hashtags, setHashtags] = useState('#VidMateLive #Trending');
  const [sound, setSound] = useState('Royal Beat — VidMate Studio');
  const [trimEnd, setTrimEnd] = useState(15);

  const filterClasses = {
    'Royal Red': 'saturate-125 contrast-110 sepia-[0.15] hue-rotate-[-12deg]',
    Golden: 'saturate-130 brightness-105 sepia-[0.22]',
    Obsidian: 'contrast-125 brightness-95 saturate-75',
    Vivid: 'saturate-150 contrast-105',
  };

  const handleRecordTap = () => {
    if (recording) {
      setRecording(false);
      setRecordedClip(true);
    } else {
      setRecording(true);
      setTimeout(() => {
        setRecording(false);
        setRecordedClip(true);
      }, 1500);
    }
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    onPublishVideo(caption.trim() || 'New VidMate Clip ❤️', hashtags, sound);
  };

  return (
    <div className="relative flex-1 flex flex-col bg-black overflow-hidden">
      {/* Live Camera Preview */}
      <img
        src={PORTRAITS.sania}
        alt="Camera Preview"
        referrerPolicy="no-referrer"
        className={`absolute inset-0 w-full h-full object-cover transition-all duration-300 ${filterClasses[selectedFilter]}`}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-transparent to-black/90 pointer-events-none" />

      {/* Top Bar */}
      <header className="relative z-20 px-4 pt-3 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="w-9 h-9 rounded-full bg-black/50 border border-white/20 flex items-center justify-center text-white"
        >
          <X className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() =>
            setSound((s) =>
              s.includes('Royal') ? 'Midnight Velvet — Sania Live' : 'Royal Beat — VidMate Studio'
            )
          }
          className="px-3.5 py-1.5 rounded-full vm-gloss-dark-btn flex items-center gap-1.5 text-[11px] font-semibold text-white max-w-[200px]"
        >
          <Music2 className="w-3.5 h-3.5 text-[#FF3847] shrink-0" />
          <span className="truncate">{sound}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('live')}
          className="px-3 py-1 rounded-full vm-gloss-red text-[11px] font-bold text-white"
        >
          Go Live
        </button>
      </header>

      {/* Right Camera Tool Controls */}
      {!recordedClip && (
        <div className="relative z-20 self-end mr-3 mt-4 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => setTimerSec((t) => (t === 3 ? 10 : 3))}
            className="flex flex-col items-center gap-0.5 text-white"
          >
            <div className="w-10 h-10 rounded-full bg-black/55 border border-[#ff3a4a]/50 flex items-center justify-center">
              <Timer className="w-4 h-4 text-[#F5B82E]" />
            </div>
            <span className="text-[10px] font-semibold">{timerSec}s</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setSpeed((s) => (s === '1x' ? '2x' : s === '2x' ? '0.5x' : '1x'))
            }
            className="flex flex-col items-center gap-0.5 text-white"
          >
            <div className="w-10 h-10 rounded-full bg-black/55 border border-[#ff3a4a]/50 flex items-center justify-center">
              <SlidersHorizontal className="w-4 h-4 text-[#FF4657]" />
            </div>
            <span className="text-[10px] font-semibold">{speed}</span>
          </button>

          <button
            type="button"
            onClick={() => setRecordedClip(true)}
            className="flex flex-col items-center gap-0.5 text-white"
          >
            <div className="w-10 h-10 rounded-full bg-black/55 border border-[#ff3a4a]/50 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-[#FFE07D]" />
            </div>
            <span className="text-[10px] font-semibold">Edit</span>
          </button>
        </div>
      )}

      {/* Bottom Editing / Capture Controls */}
      <div className="relative z-20 mt-auto px-4 pb-5 space-y-3">
        {/* Filter Presets */}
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

        {recordedClip ? (
          <form
            onSubmit={handlePublish}
            className="vm-card rounded-2xl p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#F5B82E]">Trim & Publish ({trimEnd}s)</span>
              <button
                type="button"
                onClick={() => setRecordedClip(false)}
                className="text-zinc-400 hover:text-white text-[11px]"
              >
                Retake
              </button>
            </div>
            <input
              type="range"
              min={5}
              max={30}
              value={trimEnd}
              onChange={(e) => setTrimEnd(Number(e.target.value))}
              className="w-full accent-[#E50914]"
            />
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write a caption..."
              className="w-full h-9 rounded-xl vm-input px-3 text-xs text-white"
            />
            <input
              type="text"
              value={hashtags}
              onChange={(e) => setHashtags(e.target.value)}
              placeholder="#VidMateLive #Trending"
              className="w-full h-9 rounded-xl vm-input px-3 text-xs text-zinc-300"
            />
            <button
              type="submit"
              className="w-full h-10 rounded-full vm-gloss-red font-bold text-xs text-white"
            >
              Publish to Home Feed
            </button>
          </form>
        ) : (
          <div className="flex items-center justify-around pt-1">
            <button
              type="button"
              onClick={() => setRecordedClip(true)}
              className="flex flex-col items-center gap-1 text-zinc-200"
            >
              <div className="w-10 h-10 rounded-xl vm-gloss-dark-btn flex items-center justify-center">
                <Upload className="w-4 h-4 text-[#F5B82E]" />
              </div>
              <span className="text-[10px]">Upload</span>
            </button>

            <button
              type="button"
              onClick={handleRecordTap}
              aria-label="Record video"
              className={`w-[70px] h-[70px] rounded-full p-1.5 border-2 transition-all ${
                recording
                  ? 'border-[#FFD166] scale-105 shadow-[0_0_24px_#FF2436]'
                  : 'border-white/80 shadow-[0_0_18px_rgba(229,9,20,0.65)]'
              }`}
            >
              <div
                className={`w-full h-full vm-gloss-red flex items-center justify-center transition-all ${
                  recording ? 'rounded-xl scale-75' : 'rounded-full'
                }`}
              >
                <VideoIcon className="w-6 h-6 text-white" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('live')}
              className="flex flex-col items-center gap-1 text-zinc-200"
            >
              <div className="w-10 h-10 rounded-xl vm-gloss-dark-btn flex items-center justify-center">
                <Flame className="w-4 h-4 text-[#FF3847]" />
              </div>
              <span className="text-[10px]">Live</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
