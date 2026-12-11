import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Settings,
  Play,
  X,
  Search,
  Send,
  Bell,
  Heart,
  UserPlus,
  Gift,
  Radio,
  Crown,
  ShoppingBag,
  Wallet,
  Sparkles,
  Copy,
  Check,
  Share2,
  QrCode,
  Phone,
  PhoneCall,
  PhoneOff,
  PhoneMissed,
  Video as VideoIcon,
  VideoOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  RefreshCw,
  Image as ImageIcon,
  Film,
  Smile,
  Trash2,
  Ban,
  Flag,
  Award,
  Trophy,
  Building2,
  Upload,
  Palette,
  MessageCircle,
  Users,
} from 'lucide-react';
import {
  CallRecord,
  GiftItem,
  InboxThread,
  NotificationItem,
  ProfileCoverId,
  ScreenId,
  UserProfile,
  VideoPost,
} from '../types';
import {
  PORTRAITS,
  PROFILE_COVERS,
  STORE_GIFTS,
} from '../data/mockData';
import {
  CrownIcon,
  GiftArtwork,
  PhoenixWingsCover,
  VerifiedBadge,
} from '../components/VidMateBrand';

interface ProfileProps {
  user: UserProfile;
  videos: VideoPost[];
  coins: number;
  onUpdateProfile: (updates: Partial<UserProfile>) => void;
  onNavigate: (screen: ScreenId) => void;
}

const COUNTRY_OPTIONS = [
  { code: 'PK', name: 'Pakistan', flag: '🇵🇰' },
  { code: 'AE', name: 'UAE', flag: '🇦🇪' },
  { code: 'SA', name: 'Saudi Arabia', flag: '🇸🇦' },
  { code: 'UK', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'US', name: 'United States', flag: '🇺🇸' },
];

export const ProfileScreen: React.FC<ProfileProps> = ({
  user,
  videos,
  coins,
  onUpdateProfile,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<
    'Videos' | 'Live' | 'Liked' | 'Saved' | 'Watched'
  >('Videos');
  const [editing, setEditing] = useState(false);
  const [coverStudioOpen, setCoverStudioOpen] = useState(false);
  const [previewCoverId, setPreviewCoverId] = useState<ProfileCoverId>(user.coverId);
  const [copiedId, setCopiedId] = useState(false);

  // Sub-modals for Profile Actions
  const [activeModal, setActiveModal] = useState<
    | null
    | 'qr'
    | 'followers'
    | 'following'
    | 'achievements'
    | 'rankings'
    | 'agency'
  >(null);
  const [agencySubmitted, setAgencySubmitted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Edit Profile form states
  const [editName, setEditName] = useState(user.name);
  const [editBio, setEditBio] = useState(user.bio);
  const [editAvatar, setEditAvatar] = useState(user.avatar);
  const [editCountry, setEditCountry] = useState(user.countryCode);
  const [editGender, setEditGender] = useState(user.gender);
  const [editBirthday, setEditBirthday] = useState(user.birthday);
  const [editCity, setEditCity] = useState(user.city);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  };

  const activeCoverMeta =
    PROFILE_COVERS.find((c) => c.id === (coverStudioOpen ? previewCoverId : user.coverId)) ||
    PROFILE_COVERS[0];

  const handleCopyUserId = () => {
    navigator.clipboard?.writeText(user.id).catch(() => {});
    setCopiedId(true);
    notify(`Copied ID: ${user.id}`);
    setTimeout(() => setCopiedId(false), 1500);
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setEditAvatar(url);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const countryObj =
      COUNTRY_OPTIONS.find((c) => c.code === editCountry) || COUNTRY_OPTIONS[0];
    onUpdateProfile({
      name: editName.trim() || user.name,
      bio: editBio.trim() || user.bio,
      avatar: editAvatar,
      countryCode: countryObj.code,
      countryName: countryObj.name,
      countryFlag: countryObj.flag,
      gender: editGender,
      birthday: editBirthday,
      city: editCity,
    });
    setEditing(false);
    notify('Profile updated');
  };

  const gridItems =
    activeTab === 'Liked'
      ? videos.filter((v) => v.likedByMe || v.id === 'v1')
      : activeTab === 'Saved'
      ? videos.filter((v) => v.savedByMe || v.id === 'v2')
      : activeTab === 'Watched'
      ? videos.filter((v) => v.watchedByMe || v.id !== 'v4')
      : activeTab === 'Live'
      ? [
          {
            id: 'lv1',
            poster: PORTRAITS.sania,
            viewsDisplay: '12.8K',
            displayName: 'PK Showdown Replay',
          },
          {
            id: 'lv2',
            poster: PORTRAITS.ayesha,
            viewsDisplay: '8.9K',
            displayName: 'Night Music Stream',
          },
          {
            id: 'lv3',
            poster: PORTRAITS.mehak,
            viewsDisplay: '6.2K',
            displayName: 'VIP Lounge Chat',
          },
        ]
      : [
          ...videos,
          {
            id: 'pv5',
            poster: PORTRAITS.ali,
            viewsDisplay: '310K',
            displayName: 'Collab',
          },
          {
            id: 'pv6',
            poster: PORTRAITS.zain,
            viewsDisplay: '198K',
            displayName: 'Backstage',
          },
        ];

  return (
    <div className="relative flex-1 flex flex-col bg-[#060204] overflow-y-auto no-scrollbar">
      {/* Top Bar */}
      <header className="relative z-20 px-4 pt-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          aria-label="Back"
          className="w-8 h-8 flex items-center justify-center text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setPreviewCoverId(user.coverId);
              setCoverStudioOpen(true);
            }}
            className="px-2.5 py-1 rounded-full vm-gloss-dark-btn text-[10px] font-bold text-[#FFE07D] flex items-center gap-1"
          >
            <Palette className="w-3 h-3" />
            <span>Covers (5)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('qr')}
            aria-label="QR Code"
            className="w-8 h-8 rounded-full bg-black/55 border border-white/15 flex items-center justify-center text-zinc-200 hover:text-white"
          >
            <QrCode className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => notify('Profile link copied!')}
            aria-label="Share Profile"
            className="w-8 h-8 rounded-full bg-black/55 border border-white/15 flex items-center justify-center text-zinc-200 hover:text-white"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Profile Header with 5 Selectable Cover Backgrounds */}
      <div className="relative -mt-6 pt-6 flex flex-col items-center">
        <div
          className={`absolute inset-x-0 top-0 h-48 bg-gradient-to-b ${activeCoverMeta.gradientClass} pointer-events-none transition-all duration-300`}
        >
          <PhoenixWingsCover variant={activeCoverMeta.wingColor} />
        </div>

        {/* Royal Crown directly above Avatar */}
        <div className="relative z-10 -mb-2.5">
          <CrownIcon className="w-14 h-9" />
        </div>

        {/* Circular Profile Picture with Red/Gold VIP Frame & Online Status */}
        <div
          className="relative z-10 w-24 h-24 rounded-full p-[3px] shadow-[0_0_26px_rgba(229,9,20,0.75)]"
          style={{
            background: `linear-gradient(180deg, #FFE07D 0%, ${activeCoverMeta.accentHex} 55%, #F5B82E 100%)`,
          }}
        >
          <div className="w-full h-full rounded-full p-[2px] bg-[#090204]">
            <img
              src={user.avatar}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-cover"
            />
          </div>
          {user.online && (
            <span
              title="Online"
              className="absolute top-1.5 right-1.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-[#090204]"
            />
          )}
          <button
            type="button"
            onClick={() => onNavigate('vip')}
            className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full vm-gloss-gold text-[9px] font-black tracking-wide whitespace-nowrap"
          >
            VIP {user.vipLevel}
          </button>
        </div>

        {/* Username, Verification, Country Flag & Copyable ID */}
        <div className="relative z-10 mt-3.5 flex items-center gap-1.5">
          <h1 className="text-[18px] font-display font-bold text-white">{user.name}</h1>
          {user.verified && <VerifiedBadge className="w-4 h-4" />}
          <span className="text-sm" title={user.countryName}>
            {user.countryFlag}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopyUserId}
          className="relative z-10 text-xs text-zinc-300 font-mono-num mt-0.5 inline-flex items-center gap-1.5 hover:text-white"
        >
          <span>ID : {user.id}</span>
          {copiedId ? (
            <Check className="w-3 h-3 text-emerald-400" />
          ) : (
            <Copy className="w-3 h-3 text-zinc-400" />
          )}
        </button>

        <p className="relative z-10 mt-1 px-6 text-center text-[11px] text-zinc-300">
          {user.bio}
        </p>

        {/* Badges Strip */}
        <div className="relative z-10 mt-2 px-4 flex flex-wrap items-center justify-center gap-1">
          <span className="px-2 py-0.5 rounded-full bg-purple-800/80 border border-purple-400/50 text-[9px] font-bold text-white">
            Lv.{user.level}
          </span>
          <span className="px-2 py-0.5 rounded-full vm-gloss-gold text-[9px] font-black">
            Top Gifter
          </span>
          <span className="px-2 py-0.5 rounded-full vm-gloss-red text-[9px] font-bold text-white">
            Top 1 Rank
          </span>
          <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-[9px] font-semibold text-zinc-200">
            Royal Family
          </span>
          <span className="px-2 py-0.5 rounded-full bg-white/10 border border-[#F5B82E]/40 text-[9px] font-semibold text-[#FFE07D]">
            Agency
          </span>
        </div>

        {/* Complete Profile Statistics */}
        <div className="relative z-10 mt-3 w-full px-4 grid grid-cols-4 gap-1 text-center">
          <button type="button" onClick={() => setActiveModal('followers')}>
            <div className="text-sm font-extrabold text-white font-mono-num">
              {user.followersDisplay}
            </div>
            <div className="text-[10px] text-zinc-400">Followers</div>
          </button>
          <button type="button" onClick={() => setActiveModal('following')}>
            <div className="text-sm font-extrabold text-white font-mono-num">
              {user.followingCount}
            </div>
            <div className="text-[10px] text-zinc-400">Following</div>
          </button>
          <div>
            <div className="text-sm font-extrabold text-white font-mono-num">
              {user.likesDisplay}
            </div>
            <div className="text-[10px] text-zinc-400">Likes</div>
          </div>
          <div>
            <div className="text-sm font-extrabold text-white font-mono-num">
              {user.videosCount}
            </div>
            <div className="text-[10px] text-zinc-400">Videos</div>
          </div>
        </div>

        <div className="relative z-10 mt-2 w-full px-4 grid grid-cols-4 gap-1 text-center py-2 mx-4 rounded-2xl bg-black/45 border border-white/10 max-w-[356px]">
          <div>
            <div className="text-xs font-bold text-[#FFE07D] font-mono-num">
              {user.visitorsCount.toLocaleString()}
            </div>
            <div className="text-[9px] text-zinc-400">Visitors</div>
          </div>
          <div>
            <div className="text-xs font-bold text-[#FFE07D] font-mono-num">
              {user.profilePoints.toLocaleString()}
            </div>
            <div className="text-[9px] text-zinc-400">Points</div>
          </div>
          <div>
            <div className="text-xs font-bold text-purple-300 font-mono-num">
              Lv.{user.wealthLevel}
            </div>
            <div className="text-[9px] text-zinc-400">Wealth</div>
          </div>
          <div>
            <div className="text-xs font-bold text-pink-300 font-mono-num">
              Lv.{user.charmLevel}
            </div>
            <div className="text-[9px] text-zinc-400">Charm</div>
          </div>
        </div>

        {/* Action Buttons: Edit Profile + Follow Preview + Settings */}
        <div className="relative z-10 mt-3 w-full px-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditName(user.name);
              setEditBio(user.bio);
              setEditAvatar(user.avatar);
              setEditCountry(user.countryCode);
              setEditGender(user.gender);
              setEditBirthday(user.birthday);
              setEditCity(user.city);
              setEditing(true);
            }}
            className="flex-1 h-9 rounded-full vm-gloss-dark-btn text-xs font-bold text-white hover:brightness-110"
          >
            Edit Profile
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateProfile({
                followingMe: !user.followingMe,
                followersCount: user.followingMe
                  ? user.followersCount - 1
                  : user.followersCount + 1,
              })
            }
            className={`px-3.5 h-9 rounded-full text-xs font-bold ${
              user.followingMe ? 'vm-gloss-dark-btn text-zinc-200' : 'vm-gloss-red text-white'
            }`}
          >
            {user.followingMe ? 'Following' : '+ Follow'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="Settings"
            className="w-9 h-9 rounded-xl vm-gloss-dark-btn flex items-center justify-center text-white shrink-0"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>

        {/* Profile Actions Row: Upload Video | Achievements | Rankings | Agency | Store/Wallet */}
        <div className="relative z-10 mt-2.5 w-full px-4 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => onNavigate('create')}
            className="px-3 py-1.5 rounded-xl vm-gloss-red text-[10px] font-bold text-white inline-flex items-center gap-1 shrink-0"
          >
            <Upload className="w-3 h-3" />
            <span>Upload Video</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('achievements')}
            className="px-3 py-1.5 rounded-xl vm-card text-[10px] font-semibold text-[#FFE07D] inline-flex items-center gap-1 shrink-0"
          >
            <Award className="w-3 h-3" />
            <span>Achievements</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('rankings')}
            className="px-3 py-1.5 rounded-xl vm-card text-[10px] font-semibold text-white inline-flex items-center gap-1 shrink-0"
          >
            <Trophy className="w-3 h-3 text-[#FF3847]" />
            <span>Rankings</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('agency')}
            className="px-3 py-1.5 rounded-xl vm-card text-[10px] font-semibold text-purple-200 inline-flex items-center gap-1 shrink-0"
          >
            <Building2 className="w-3 h-3" />
            <span>Agency</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('wallet')}
            className="px-3 py-1.5 rounded-xl vm-card text-[10px] font-semibold text-[#F5B82E] inline-flex items-center gap-1 font-mono-num shrink-0"
          >
            <Wallet className="w-3 h-3" />
            <span>{coins.toLocaleString()}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('store')}
            className="px-3 py-1.5 rounded-xl vm-card text-[10px] font-semibold text-white inline-flex items-center gap-1 shrink-0"
          >
            <ShoppingBag className="w-3 h-3 text-[#FF4657]" />
            <span>Store</span>
          </button>
        </div>
      </div>

      {/* 5 Profile Tabs: Videos | Live | Liked | Saved | Watched */}
      <div className="mt-3 px-2 border-b border-white/10 flex items-center justify-around">
        {(['Videos', 'Live', 'Liked', 'Saved', 'Watched'] as const).map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`relative py-2.5 px-2 text-[11px] font-bold whitespace-nowrap transition-colors ${
                active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab === 'Watched' ? 'Watched' : tab}
              {active && (
                <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-9 h-[2.5px] rounded-full bg-[#FF2436] shadow-[0_0_8px_#FF2436]" />
              )}
            </button>
          );
        })}
      </div>

      {/* 3-Column Video Grid */}
      <div className="p-2 grid grid-cols-3 gap-1.5 pb-4">
        {gridItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(activeTab === 'Live' ? 'live' : 'home')}
            className="relative aspect-[3/4] rounded-xl overflow-hidden border border-[#ff3a4a]/25 bg-[#120508] group"
          >
            <img
              src={item.poster}
              alt={item.displayName}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${
                'posterCropClass' in item && item.posterCropClass ? item.posterCropClass : ''
              }`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
            <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 text-[10px] font-bold text-white font-mono-num">
              <Play className="w-2.5 h-2.5 fill-white" />
              <span>{item.viewsDisplay}</span>
            </div>
          </button>
        ))}
      </div>

      {/* FIVE SELECTABLE PROFILE COVERS STUDIO (Live Preview + Save) */}
      {coverStudioOpen && (
        <div className="absolute inset-0 z-50 bg-black/85 backdrop-blur-md flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#F5B82E]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-display font-bold text-[#FFE07D]">
                  Select Profile Cover (5 Themes)
                </h2>
                <p className="text-[10px] text-zinc-400">
                  Preview live above behind your avatar before applying
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCoverStudioOpen(false)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto no-scrollbar">
              {PROFILE_COVERS.map((cov, idx) => {
                const selected = previewCoverId === cov.id;
                return (
                  <button
                    key={cov.id}
                    type="button"
                    onClick={() => setPreviewCoverId(cov.id)}
                    className={`w-full rounded-2xl p-2.5 flex items-center gap-3 text-left transition-all ${
                      selected ? 'vm-card-gold' : 'vm-card hover:brightness-110'
                    }`}
                  >
                    <div
                      className={`w-16 h-11 rounded-xl bg-gradient-to-br ${cov.gradientClass} border border-white/25 overflow-hidden relative shrink-0`}
                    >
                      <PhoenixWingsCover variant={cov.wingColor} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-white">
                        Cover {idx + 1}: {cov.name}
                      </div>
                      <div className="text-[10px] text-zinc-400 truncate">
                        {cov.subtitle}
                      </div>
                    </div>
                    {selected && <Check className="w-4 h-4 text-[#FFE07D] shrink-0" />}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                onUpdateProfile({ coverId: previewCoverId });
                setCoverStudioOpen(false);
                notify('Profile cover saved!');
              }}
              className="w-full h-10 rounded-full vm-gloss-gold font-extrabold text-xs"
            >
              Apply & Save Cover
            </button>
          </div>
        </div>
      )}

      {/* COMPLETE EDIT PROFILE MODAL */}
      {editing && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-h-[90%] overflow-y-auto vm-card-gold rounded-3xl p-4 space-y-3 no-scrollbar"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-white">Edit Profile</h2>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Change Profile Picture + Change Cover */}
            <div className="flex items-center gap-3">
              <img
                src={editAvatar}
                alt="Avatar preview"
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-full object-cover border-2 border-[#F5B82E]"
              />
              <div className="flex-1 flex flex-wrap gap-1.5">
                <label className="px-3 py-1.5 rounded-full vm-gloss-red text-[10px] font-bold text-white cursor-pointer">
                  Change Picture
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setPreviewCoverId(user.coverId);
                    setCoverStudioOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-full vm-gloss-gold text-[10px] font-extrabold"
                >
                  Change Cover
                </button>
              </div>
            </div>

            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">Username</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full h-9 rounded-xl vm-input px-3 text-xs text-white"
              />
            </div>

            <div>
              <label className="text-[10px] text-zinc-400 block mb-1">Bio / Status</label>
              <textarea
                rows={2}
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                className="w-full rounded-xl vm-input p-2.5 text-xs text-white resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-zinc-400 block mb-1">Country</label>
                <select
                  value={editCountry}
                  onChange={(e) => setEditCountry(e.target.value)}
                  className="w-full h-9 rounded-xl vm-input px-2.5 text-xs text-white"
                >
                  {COUNTRY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code} className="bg-[#120508]">
                      {c.flag} {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] text-zinc-400 block mb-1">City</label>
                <input
                  type="text"
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="w-full h-9 rounded-xl vm-input px-3 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[10px] text-zinc-400 block mb-1">Gender</label>
                <select
                  value={editGender}
                  onChange={(e) => setEditGender(e.target.value)}
                  className="w-full h-9 rounded-xl vm-input px-2.5 text-xs text-white"
                >
                  <option value="Female" className="bg-[#120508]">Female</option>
                  <option value="Male" className="bg-[#120508]">Male</option>
                  <option value="Other" className="bg-[#120508]">Other</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-zinc-400 block mb-1">Birthday</label>
                <input
                  type="text"
                  value={editBirthday}
                  onChange={(e) => setEditBirthday(e.target.value)}
                  className="w-full h-9 rounded-xl vm-input px-3 text-xs text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-10 rounded-full vm-gloss-red font-bold text-xs text-white"
            >
              Save Changes
            </button>
          </form>
        </div>
      )}

      {/* SECONDARY ACTION MODALS (QR, Followers, Following, Achievements, Rankings, Agency) */}
      {activeModal && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full vm-card-gold rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-[#FFE07D] capitalize">
                {activeModal === 'qr'
                  ? 'Profile QR Code'
                  : activeModal === 'agency'
                  ? 'Official Agency Application'
                  : activeModal}
              </h2>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeModal === 'qr' && (
              <div className="flex flex-col items-center py-2 space-y-2">
                <div className="p-3 rounded-2xl bg-white">
                  <QrCode className="w-28 h-28 text-black" />
                </div>
                <span className="text-xs font-bold text-white">{user.name}</span>
                <span className="text-[11px] text-zinc-400 font-mono-num">
                  ID : {user.id}
                </span>
              </div>
            )}

            {(activeModal === 'followers' || activeModal === 'following') && (
              <div className="space-y-2 max-h-56 overflow-y-auto no-scrollbar">
                {[
                  { name: 'Ayesha Khan', id: '991240', avatar: PORTRAITS.ayesha },
                  { name: 'Ali_Raj', id: '449102', avatar: PORTRAITS.ali },
                  { name: 'Mehak 💕', id: '551289', avatar: PORTRAITS.mehak },
                  { name: 'Zain', id: '309481', avatar: PORTRAITS.zain },
                ].map((p) => (
                  <div
                    key={p.id}
                    className="vm-card rounded-xl p-2 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <img
                        src={p.avatar}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover"
                      />
                      <div>
                        <div className="text-xs font-bold text-white">{p.name}</div>
                        <div className="text-[10px] text-zinc-400 font-mono-num">
                          ID: {p.id}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('inbox')}
                      className="px-2.5 py-1 rounded-full vm-gloss-red text-[10px] font-bold text-white"
                    >
                      Message
                    </button>
                  </div>
                ))}
              </div>
            )}

            {activeModal === 'achievements' && (
              <div className="grid grid-cols-2 gap-2">
                {[
                  'Royal Crown Host',
                  '1M+ Followers',
                  '100 PK Wins',
                  'Top Gifter Elite',
                ].map((a) => (
                  <div key={a} className="vm-card rounded-xl p-2.5 text-center space-y-1">
                    <Award className="w-6 h-6 text-[#FFE07D] mx-auto" />
                    <div className="text-[11px] font-bold text-white">{a}</div>
                  </div>
                ))}
              </div>
            )}

            {activeModal === 'rankings' && (
              <div className="space-y-2">
                {[
                  { rank: 1, name: 'Sania Khan ♡', score: '56.4M' },
                  { rank: 2, name: 'Ayesha Khan', score: '42.1M' },
                  { rank: 3, name: 'Ali_Raj', score: '31.8M' },
                ].map((r) => (
                  <div
                    key={r.rank}
                    className="vm-card rounded-xl px-3 py-2 flex items-center justify-between"
                  >
                    <span className="text-xs font-bold text-white">
                      #{r.rank} {r.name}
                    </span>
                    <span className="text-xs font-bold text-[#FFE07D] font-mono-num">
                      {r.score}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {activeModal === 'agency' && (
              <div className="space-y-3">
                <p className="text-xs text-zinc-300">
                  Apply to join the official VidMate LIVE Creator Agency for host bonuses,
                  PK events & verified badges.
                </p>
                {agencySubmitted ? (
                  <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-300 text-center font-semibold">
                    Application submitted for {user.name} (ID: {user.id})!
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAgencySubmitted(true)}
                    className="w-full h-10 rounded-full vm-gloss-gold text-xs font-extrabold"
                  >
                    Submit Agency Application
                  </button>
                )}
              </div>
            )}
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

interface InboxProps {
  threads: InboxThread[];
  notifications: NotificationItem[];
  callHistory: CallRecord[];
  profilePoints: number;
  coins: number;
  onSendMessage: (
    threadId: string,
    payload: {
      text: string;
      kind?: 'text' | 'image' | 'video' | 'voice' | 'gift';
      mediaUrl?: string;
      durationSec?: number;
      giftName?: string;
    }
  ) => void;
  onDeleteThread: (threadId: string) => void;
  onToggleBlockThread: (threadId: string) => void;
  onAcceptRequest: (threadId: string) => void;
  onMarkAllRead: () => void;
  onRecordCall: (record: CallRecord, deduct50AudioPoints: boolean) => void;
  onSpendGiftInChat: (gift: GiftItem) => boolean;
  onNavigate: (screen: ScreenId) => void;
}

export const InboxScreen: React.FC<InboxProps> = ({
  threads,
  notifications,
  callHistory,
  profilePoints,
  coins,
  onSendMessage,
  onDeleteThread,
  onToggleBlockThread,
  onAcceptRequest,
  onMarkAllRead,
  onRecordCall,
  onSpendGiftInChat,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<
    | 'All'
    | 'Messages'
    | 'Notifications'
    | 'Audio Calls'
    | 'Video Calls'
    | 'Missed Calls'
    | 'Call History'
  >('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [showGiftTray, setShowGiftTray] = useState(false);
  const [showEmojiTray, setShowEmojiTray] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Active Audio / Video Call State (with strict one-time 50-point deduction on Audio Call Accept!)
  const [callState, setCallState] = useState<null | {
    callId: string;
    name: string;
    avatar: string;
    type: 'audio' | 'video';
    phase: 'incoming' | 'active';
    durationSec: number;
    micMuted: boolean;
    speakerOn: boolean;
    camOn: boolean;
    frontCam: boolean;
    pointsDeducted: boolean;
  }>(null);

  // Ref guard guarantees 50 points are deducted AT MOST ONCE per accepted audio call
  const deductedCallIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!callState || callState.phase !== 'active') return;
    const t = setInterval(() => {
      setCallState((prev) =>
        prev && prev.phase === 'active'
          ? { ...prev, durationSec: prev.durationSec + 1 }
          : prev
      );
    }, 1000);
    return () => clearInterval(t);
  }, [callState?.phase, callState?.callId]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const triggerIncomingCall = (
    type: 'audio' | 'video',
    name = 'Ayesha Khan',
    avatar = PORTRAITS.ayesha
  ) => {
    setCallState({
      callId: `call-${Date.now()}`,
      name,
      avatar,
      type,
      phase: 'incoming',
      durationSec: 0,
      micMuted: false,
      speakerOn: true,
      camOn: true,
      frontCam: true,
      pointsDeducted: false,
    });
  };

  const handleAcceptCall = () => {
    if (!callState) return;
    let shouldDeduct50 = false;
    if (
      callState.type === 'audio' &&
      !deductedCallIdsRef.current.has(callState.callId)
    ) {
      deductedCallIdsRef.current.add(callState.callId);
      shouldDeduct50 = true;
    }

    if (shouldDeduct50) {
      onRecordCall(
        {
          id: callState.callId,
          name: callState.name,
          avatar: callState.avatar,
          type: 'audio',
          direction: 'incoming',
          duration: 'Active',
          time: 'Just now',
          pointsDeducted: 50,
        },
        true
      );
      notify('Audio Call Accepted · 50 Points Deducted');
    }

    setCallState((prev) =>
      prev
        ? {
            ...prev,
            phase: 'active',
            pointsDeducted: shouldDeduct50 || prev.pointsDeducted,
          }
        : null
    );
  };

  const handleRejectOrEndCall = () => {
    if (!callState) return;
    if (callState.phase === 'incoming') {
      // Rejected / missed call -> ZERO points deducted!
      onRecordCall(
        {
          id: callState.callId,
          name: callState.name,
          avatar: callState.avatar,
          type: callState.type,
          direction: 'missed',
          duration: 'Rejected',
          time: 'Just now',
          pointsDeducted: 0,
        },
        false
      );
      notify('Call rejected · 0 points deducted');
    } else {
      const mm = String(Math.floor(callState.durationSec / 60)).padStart(2, '0');
      const ss = String(callState.durationSec % 60).padStart(2, '0');
      if (callState.type === 'video') {
        onRecordCall(
          {
            id: callState.callId,
            name: callState.name,
            avatar: callState.avatar,
            type: 'video',
            direction: 'incoming',
            duration: `${mm}:${ss}`,
            time: 'Just now',
          },
          false
        );
      }
      notify(`Call ended (${mm}:${ss})`);
    }
    setCallState(null);
  };

  const activeThread = threads.find((t) => t.id === selectedId) || null;
  const filteredThreads = threads.filter(
    (t) =>
      !t.blocked &&
      t.name.toLowerCase().includes(search.toLowerCase())
  );

  // AUDIO OR VIDEO CALL OVERLAY SCREEN
  if (callState) {
    const mm = String(Math.floor(callState.durationSec / 60)).padStart(2, '0');
    const ss = String(callState.durationSec % 60).padStart(2, '0');

    return (
      <div className="relative flex-1 flex flex-col bg-[#060204] overflow-hidden">
        {callState.type === 'video' && callState.phase === 'active' && callState.camOn ? (
          <img
            src={callState.avatar}
            alt={callState.name}
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover ${
              !callState.frontCam ? 'scale-x-[-1]' : ''
            }`}
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 35%, rgba(229,9,20,0.35), #060204 70%)',
            }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-transparent to-black/90 pointer-events-none" />

        {/* Self Preview PiP in Active Video Call */}
        {callState.type === 'video' && callState.phase === 'active' && (
          <div className="relative z-20 self-end m-4 w-20 h-28 rounded-2xl overflow-hidden border-2 border-[#F5B82E] bg-black shadow-xl">
            <img
              src={PORTRAITS.sania}
              alt="You"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="relative z-20 flex-1 flex flex-col items-center justify-center px-6 text-center">
          {(callState.type === 'audio' || callState.phase === 'incoming') && (
            <div className="w-28 h-28 rounded-full p-[3px] bg-gradient-to-tr from-[#E50914] via-[#F5B82E] to-[#A855F7] shadow-[0_0_32px_rgba(229,9,20,0.7)]">
              <img
                src={callState.avatar}
                alt={callState.name}
                referrerPolicy="no-referrer"
                className="w-full h-full rounded-full object-cover"
              />
            </div>
          )}

          <h2 className="mt-4 text-xl font-display font-bold text-white">
            {callState.name}
          </h2>
          <p className="mt-1 text-xs text-zinc-300">
            {callState.phase === 'incoming'
              ? callState.type === 'audio'
                ? 'Incoming Audio Call · 50 pts deducted only if accepted'
                : 'Incoming Video Call'
              : `${callState.type === 'audio' ? 'Audio' : 'Video'} Call · ${mm}:${ss}`}
          </p>

          {callState.pointsDeducted && (
            <div className="mt-3 px-3.5 py-1 rounded-full vm-gloss-gold text-[11px] font-extrabold shadow-lg">
              −50 Points Deducted (Audio Call)
            </div>
          )}
        </div>

        {/* Call Controls */}
        <div className="relative z-20 px-6 pb-8">
          {callState.phase === 'incoming' ? (
            <div className="flex items-center justify-around">
              <button
                type="button"
                onClick={handleRejectOrEndCall}
                className="flex flex-col items-center gap-1.5"
              >
                <div className="w-16 h-16 rounded-full bg-red-600 flex items-center justify-center text-white shadow-[0_0_20px_rgba(220,38,38,0.65)]">
                  <PhoneOff className="w-7 h-7" />
                </div>
                <span className="text-xs font-bold text-white">Reject</span>
              </button>

              <button
                type="button"
                onClick={handleAcceptCall}
                className="flex flex-col items-center gap-1.5"
              >
                <div className="w-16 h-16 rounded-full bg-emerald-600 flex items-center justify-center text-white shadow-[0_0_20px_rgba(16,185,129,0.65)]">
                  {callState.type === 'audio' ? (
                    <PhoneCall className="w-7 h-7" />
                  ) : (
                    <VideoIcon className="w-7 h-7" />
                  )}
                </div>
                <span className="text-xs font-bold text-white">Accept</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-around">
              <button
                type="button"
                onClick={() =>
                  setCallState((p) => (p ? { ...p, micMuted: !p.micMuted } : p))
                }
                className="w-12 h-12 rounded-full vm-gloss-dark-btn flex items-center justify-center text-white"
              >
                {callState.micMuted ? (
                  <MicOff className="w-5 h-5 text-red-400" />
                ) : (
                  <Mic className="w-5 h-5" />
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  setCallState((p) => (p ? { ...p, speakerOn: !p.speakerOn } : p))
                }
                className="w-12 h-12 rounded-full vm-gloss-dark-btn flex items-center justify-center text-white"
              >
                {callState.speakerOn ? (
                  <Volume2 className="w-5 h-5 text-[#FFE07D]" />
                ) : (
                  <VolumeX className="w-5 h-5 text-zinc-400" />
                )}
              </button>

              {callState.type === 'video' && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setCallState((p) => (p ? { ...p, camOn: !p.camOn } : p))
                    }
                    className="w-12 h-12 rounded-full vm-gloss-dark-btn flex items-center justify-center text-white"
                  >
                    {callState.camOn ? (
                      <VideoIcon className="w-5 h-5" />
                    ) : (
                      <VideoOff className="w-5 h-5 text-red-400" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCallState((p) => (p ? { ...p, frontCam: !p.frontCam } : p))
                    }
                    className="w-12 h-12 rounded-full vm-gloss-dark-btn flex items-center justify-center text-white"
                  >
                    <RefreshCw className="w-5 h-5" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={handleRejectOrEndCall}
                className="w-14 h-14 rounded-full bg-red-600 flex items-center justify-center text-white shadow-lg"
              >
                <PhoneOff className="w-6 h-6" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ONE-TO-ONE PRIVATE CHAT VIEW
  if (activeThread) {
    return (
      <div className="relative flex-1 flex flex-col bg-[#060204] overflow-hidden">
        <header className="px-3 pt-3 pb-2.5 flex items-center justify-between border-b border-[#ff3a4a]/25">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="w-8 h-8 flex items-center justify-center text-white shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <img
              src={activeThread.avatar}
              alt={activeThread.name}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-[#F5B82E] shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-sm font-bold text-white truncate">
                  {activeThread.name}
                </span>
                {activeThread.verified && <VerifiedBadge className="w-3.5 h-3.5" />}
              </div>
              <span className="text-[10px] text-emerald-400">
                {activeThread.online ? 'Online' : 'Offline'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                triggerIncomingCall('audio', activeThread.name, activeThread.avatar)
              }
              title="Audio Call (50 pts on accept)"
              className="w-8 h-8 rounded-full vm-gloss-dark-btn flex items-center justify-center text-[#FFE07D]"
            >
              <Phone className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                triggerIncomingCall('video', activeThread.name, activeThread.avatar)
              }
              title="Video Call"
              className="w-8 h-8 rounded-full vm-gloss-dark-btn flex items-center justify-center text-white"
            >
              <VideoIcon className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleBlockThread(activeThread.id);
                setSelectedId(null);
                notify(`Blocked ${activeThread.name}`);
              }}
              title="Block User"
              className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-red-400"
            >
              <Ban className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                onDeleteThread(activeThread.id);
                setSelectedId(null);
              }}
              title="Delete Conversation"
              className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-zinc-300"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {activeThread.isRequest && (
          <div className="mx-3 mt-2 p-2.5 rounded-2xl vm-card-gold flex items-center justify-between gap-2">
            <span className="text-[11px] text-white">Message Request</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onAcceptRequest(activeThread.id)}
                className="px-2.5 py-1 rounded-full bg-emerald-600 text-[10px] font-bold text-white"
              >
                Accept
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteThread(activeThread.id);
                  setSelectedId(null);
                }}
                className="px-2.5 py-1 rounded-full bg-zinc-700 text-[10px] font-bold text-white"
              >
                Reject
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 no-scrollbar">
          {activeThread.messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.fromMe ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[78%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed ${
                  m.fromMe
                    ? 'vm-gloss-red text-white rounded-br-sm'
                    : 'vm-card text-zinc-100 rounded-bl-sm'
                }`}
              >
                {m.kind === 'image' && m.mediaUrl ? (
                  <img
                    src={m.mediaUrl}
                    alt="Shared"
                    referrerPolicy="no-referrer"
                    className="w-40 h-40 object-cover rounded-xl mb-1"
                  />
                ) : m.kind === 'voice' ? (
                  <div className="flex items-center gap-2">
                    <Mic className="w-3.5 h-3.5 text-[#FFE07D]" />
                    <span>Voice message · 0:{String(m.durationSec || 8).padStart(2, '0')}</span>
                  </div>
                ) : m.kind === 'gift' ? (
                  <div className="flex items-center gap-1.5 font-bold text-[#FFE07D]">
                    <Gift className="w-3.5 h-3.5" />
                    <span>{m.text}</span>
                  </div>
                ) : (
                  m.text
                )}
              </div>
              <span className="text-[9px] text-zinc-500 mt-1 px-1">{m.time}</span>
            </div>
          ))}
        </div>

        {/* Emoji / Gift Quick Trays */}
        {showEmojiTray && (
          <div className="px-4 py-2 border-t border-white/10 flex items-center justify-around bg-[#110408]">
            {['❤️', '🔥', '👑', '💜', '😍', '🎉', '🌹'].map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  onSendMessage(activeThread.id, { text: em, kind: 'text' });
                  setShowEmojiTray(false);
                }}
                className="text-lg hover:scale-125 transition-transform"
              >
                {em}
              </button>
            ))}
          </div>
        )}

        {showGiftTray && (
          <div className="px-4 py-2.5 border-t border-white/10 grid grid-cols-4 gap-2 bg-[#110408]">
            {STORE_GIFTS.slice(0, 4).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  if (!onSpendGiftInChat(g)) {
                    notify('Not enough coins');
                    return;
                  }
                  onSendMessage(activeThread.id, {
                    text: `Sent ${g.name} 🎁`,
                    kind: 'gift',
                    giftName: g.name,
                  });
                  setShowGiftTray(false);
                }}
                className="vm-card rounded-xl p-1.5 flex flex-col items-center"
              >
                <GiftArtwork id={g.art} className="w-7 h-7" />
                <span className="text-[9px] text-white mt-0.5">{g.name}</span>
              </button>
            ))}
          </div>
        )}

        {/* Chat Composer: Emoji, Image, Video, Voice, Gift, Send */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            onSendMessage(activeThread.id, { text: draft.trim(), kind: 'text' });
            setDraft('');
          }}
          className="p-2.5 border-t border-white/10 flex items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => setShowEmojiTray(!showEmojiTray)}
            className="w-8 h-8 rounded-full vm-gloss-dark-btn flex items-center justify-center text-zinc-200 shrink-0"
          >
            <Smile className="w-4 h-4" />
          </button>
          <label className="w-8 h-8 rounded-full vm-gloss-dark-btn flex items-center justify-center text-zinc-200 shrink-0 cursor-pointer">
            <ImageIcon className="w-4 h-4" />
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                onSendMessage(activeThread.id, {
                  text: 'Photo',
                  kind: 'image',
                  mediaUrl: URL.createObjectURL(file),
                });
              }}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={() =>
              onSendMessage(activeThread.id, {
                text: 'Shared Video Clip 🎬',
                kind: 'video',
              })
            }
            title="Share Video"
            className="w-8 h-8 rounded-full vm-gloss-dark-btn flex items-center justify-center text-zinc-200 shrink-0"
          >
            <Film className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              onSendMessage(activeThread.id, {
                text: 'Voice note',
                kind: 'voice',
                durationSec: 9,
              })
            }
            title="Send Voice Message"
            className="w-8 h-8 rounded-full vm-gloss-dark-btn flex items-center justify-center text-[#FFE07D] shrink-0"
          >
            <Mic className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Message..."
            className="flex-1 h-9 rounded-full vm-input px-3 text-xs text-white placeholder:text-zinc-500 min-w-0"
          />
          <button
            type="button"
            onClick={() => setShowGiftTray(!showGiftTray)}
            className="w-8 h-8 rounded-full vm-gloss-gold flex items-center justify-center shrink-0"
          >
            <Gift className="w-4 h-4" />
          </button>
          <button
            type="submit"
            className="w-8 h-8 rounded-full vm-gloss-red flex items-center justify-center text-white shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    );
  }

  const tabs: (typeof activeTab)[] = [
    'All',
    'Messages',
    'Notifications',
    'Audio Calls',
    'Video Calls',
    'Missed Calls',
    'Call History',
  ];

  const showMessages = activeTab === 'All' || activeTab === 'Messages';
  const showNotifications = activeTab === 'All' || activeTab === 'Notifications';
  const showCalls =
    activeTab === 'Audio Calls' ||
    activeTab === 'Video Calls' ||
    activeTab === 'Missed Calls' ||
    activeTab === 'Call History';

  const visibleCalls = callHistory.filter((c) => {
    if (activeTab === 'Audio Calls') return c.type === 'audio';
    if (activeTab === 'Video Calls') return c.type === 'video';
    if (activeTab === 'Missed Calls') return c.direction === 'missed';
    return true;
  });

  return (
    <div className="relative flex-1 flex flex-col bg-[#060204] overflow-hidden">
      <header className="px-4 pt-3 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="w-8 h-8 flex items-center justify-center text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-display font-bold text-white">Inbox</h1>
        <span className="px-2.5 py-0.5 rounded-full vm-gloss-dark-btn text-[10px] font-bold text-[#FFE07D] font-mono-num">
          {profilePoints.toLocaleString()} pts
        </span>
      </header>

      {/* Search + 7 Main Inbox Tabs */}
      <div className="px-4 pb-2 space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[#FF4657] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search messages, calls, alerts..."
            className="w-full h-9 rounded-full vm-input pl-9 pr-3 text-xs text-white placeholder:text-zinc-500"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
                activeTab === tab
                  ? 'vm-gloss-red text-white'
                  : 'vm-gloss-dark-btn text-zinc-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Quick Call Triggers (Demonstrating Incoming Audio 50-Pt System & Video Call) */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => triggerIncomingCall('audio', 'Ayesha Khan', PORTRAITS.ayesha)}
            className="h-9 rounded-2xl vm-card-gold text-[11px] font-bold text-[#FFE07D] inline-flex items-center justify-center gap-1.5"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>Audio Call (50 pts)</span>
          </button>
          <button
            type="button"
            onClick={() => triggerIncomingCall('video', 'Ali_Raj', PORTRAITS.ali)}
            className="h-9 rounded-2xl vm-card text-[11px] font-bold text-white inline-flex items-center justify-center gap-1.5"
          >
            <VideoIcon className="w-3.5 h-3.5 text-[#FF3847]" />
            <span>Video Call</span>
          </button>
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-3 no-scrollbar">
        {/* MESSAGES & REQUESTS */}
        {showMessages && (
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#F5B82E]">
              Messages & Requests ({filteredThreads.length})
            </div>
            {filteredThreads.map((thread) => (
              <div
                key={thread.id}
                className="vm-card rounded-2xl p-3 flex items-center gap-3"
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(thread.id)}
                  className="flex-1 flex items-center gap-3 text-left min-w-0"
                >
                  <div className="relative shrink-0">
                    <img
                      src={thread.avatar}
                      alt={thread.name}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover border border-[#ff3a4a]/60"
                    />
                    {thread.online && (
                      <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-[#0e0306]" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-xs font-bold text-white truncate">
                          {thread.name}
                        </span>
                        {thread.verified && <VerifiedBadge className="w-3 h-3" />}
                        {thread.isRequest && (
                          <span className="px-1.5 py-0.2 rounded bg-purple-800 text-[8px] font-bold text-white">
                            Request
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-zinc-400 shrink-0">
                        {thread.time}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-300 truncate mt-0.5">
                      {thread.lastMessage}
                    </p>
                  </div>
                </button>

                {thread.unread > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full vm-gloss-red text-[9px] font-bold text-white flex items-center justify-center shrink-0">
                    {thread.unread}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* CALLS / MISSED CALLS / CALL HISTORY */}
        {(showCalls || activeTab === 'All') && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#F5B82E]">
                {activeTab === 'Missed Calls' ? 'Missed Calls' : 'Call History'}
              </span>
              <span className="text-[10px] text-zinc-400">
                Audio accept: −50 pts once
              </span>
            </div>
            {visibleCalls.map((call) => (
              <div
                key={call.id}
                className="vm-card rounded-2xl p-2.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={call.avatar}
                    alt={call.name}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover border border-[#ff3a4a]/50"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {call.name}
                    </div>
                    <div className="text-[10px] text-zinc-400 flex items-center gap-1.5">
                      {call.direction === 'missed' ? (
                        <PhoneMissed className="w-3 h-3 text-red-400" />
                      ) : call.type === 'video' ? (
                        <VideoIcon className="w-3 h-3 text-purple-300" />
                      ) : (
                        <Phone className="w-3 h-3 text-emerald-400" />
                      )}
                      <span>
                        {call.type.toUpperCase()} · {call.duration} · {call.time}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {call.pointsDeducted ? (
                    <span className="px-2 py-0.5 rounded-full bg-amber-950/70 border border-[#F5B82E]/50 text-[9px] font-bold text-[#FFE07D] font-mono-num">
                      -{call.pointsDeducted} pts
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() =>
                      triggerIncomingCall(call.type, call.name, call.avatar)
                    }
                    className="w-8 h-8 rounded-full vm-gloss-red flex items-center justify-center text-white"
                  >
                    {call.type === 'video' ? (
                      <VideoIcon className="w-3.5 h-3.5" />
                    ) : (
                      <Phone className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* NOTIFICATIONS */}
        {showNotifications && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#F5B82E]">
                Notifications ({notifications.length})
              </span>
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-[10px] text-zinc-300 hover:text-white"
              >
                Mark all read
              </button>
            </div>
            {notifications.slice(0, activeTab === 'All' ? 4 : 20).map((item) => (
              <div
                key={item.id}
                className={`vm-card rounded-2xl p-2.5 flex items-center gap-2.5 ${
                  item.unread ? 'border-[#ff3a4a]/80' : ''
                }`}
              >
                <div className="w-9 h-9 rounded-full vm-gloss-dark-btn flex items-center justify-center shrink-0 overflow-hidden">
                  {item.avatar ? (
                    <img
                      src={item.avatar}
                      alt={item.actor}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Bell className="w-4 h-4 text-[#FFE07D]" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] text-zinc-200 leading-snug">
                    <strong className="text-white">{item.actor}</strong> {item.text}
                  </p>
                  {item.senderMeta && (
                    <div className="text-[9px] text-[#FFE07D] mt-0.5">
                      {item.senderMeta}
                    </div>
                  )}
                  <span className="text-[9px] text-zinc-500">{item.time}</span>
                </div>
                {item.actionLabel && (
                  <button
                    type="button"
                    onClick={() => {
                      if (item.type === 'live') onNavigate('live');
                      else if (item.type === 'room') onNavigate('rooms');
                      else if (item.type === 'vip') onNavigate('vip');
                      else notify(`${item.actionLabel} completed!`);
                    }}
                    className="px-2.5 py-1 rounded-full vm-gloss-red text-[10px] font-bold text-white shrink-0"
                  >
                    {item.actionLabel}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {toast && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-full vm-gloss-gold text-xs font-extrabold shadow-lg whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
};

interface NotificationsProps {
  items: NotificationItem[];
  onMarkAllRead: () => void;
  onNavigate: (screen: ScreenId) => void;
}

export const NotificationsScreen: React.FC<NotificationsProps> = ({
  items,
  onMarkAllRead,
  onNavigate,
}) => {
  const [filter, setFilter] = useState<'All' | 'Gifts' | 'Live' | 'Follows' | 'System'>('All');

  const visible = items.filter((n) => {
    if (filter === 'Gifts') return n.type === 'gift';
    if (filter === 'Live') return n.type === 'live' || n.type === 'room';
    if (filter === 'Follows') return n.type === 'follow' || n.type === 'friend';
    if (filter === 'System')
      return n.type === 'vip' || n.type === 'level' || n.type === 'ranking' || n.type === 'system';
    return true;
  });

  const typeBadge = (type: NotificationItem['type']) => {
    switch (type) {
      case 'gift':
        return { icon: Gift, cls: 'vm-gloss-gold text-[#1f0a00]' };
      case 'live':
        return { icon: Radio, cls: 'vm-gloss-red text-white' };
      case 'room':
        return { icon: Users, cls: 'bg-purple-700 text-white' };
      case 'follow':
      case 'friend':
        return { icon: UserPlus, cls: 'bg-blue-600 text-white' };
      case 'comment':
        return { icon: MessageCircle, cls: 'bg-pink-600 text-white' };
      case 'vip':
      case 'level':
      case 'ranking':
        return { icon: Sparkles, cls: 'vm-gloss-gold text-[#1f0a00]' };
      default:
        return { icon: Heart, cls: 'vm-gloss-red text-white' };
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#060204] overflow-hidden">
      <header className="px-4 pt-3 pb-2.5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('inbox')}
          className="w-8 h-8 flex items-center justify-center text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-display font-bold text-white">Notifications</h1>
        <button
          type="button"
          onClick={onMarkAllRead}
          className="text-[11px] font-semibold text-[#F5B82E] hover:underline"
        >
          Read All
        </button>
      </header>

      <div className="px-4 pb-3 flex items-center gap-2 overflow-x-auto no-scrollbar">
        {(['All', 'Gifts', 'Live', 'Follows', 'System'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-3.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${
              filter === tab
                ? 'vm-gloss-red text-white'
                : 'vm-gloss-dark-btn text-zinc-300'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2.5 no-scrollbar">
        {visible.map((item) => {
          const badge = typeBadge(item.type);
          const Icon = badge.icon;
          return (
            <div
              key={item.id}
              className={`vm-card rounded-2xl p-3 flex items-center gap-3 ${
                item.unread ? 'border-[#ff3a4a]/80' : ''
              }`}
            >
              <div className="relative shrink-0">
                {item.avatar ? (
                  <img
                    src={item.avatar}
                    alt={item.actor}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-cover border border-[#ff3a4a]/50"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full vm-gloss-gold flex items-center justify-center">
                    <Crown className="w-5 h-5" />
                  </div>
                )}
                <div
                  className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center border border-black ${badge.cls}`}
                >
                  <Icon className="w-2.5 h-2.5" />
                </div>
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-xs text-zinc-200 leading-snug">
                  <span className="font-bold text-white">{item.actor} </span>
                  {item.text}
                </p>
                {item.senderMeta && (
                  <div className="text-[10px] text-[#FFE07D]">{item.senderMeta}</div>
                )}
                <span className="text-[10px] text-zinc-400">{item.time}</span>
              </div>

              {item.actionLabel && (
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      item.type === 'live'
                        ? 'live'
                        : item.type === 'room'
                        ? 'rooms'
                        : item.type === 'vip'
                        ? 'vip'
                        : 'inbox'
                    )
                  }
                  className="px-3 py-1 rounded-full vm-gloss-red text-[10px] font-bold text-white shrink-0"
                >
                  {item.actionLabel}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
