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
  Upload,
  Palette,
  MessageCircle,
  Users,
  Shield,
  UserCheck,
  Reply,
  Pencil,
  Square,
  Clock,
  Flag,
} from 'lucide-react';
import {
  CallRecord,
  DirectMessage,
  GiftItem,
  InboxThread,
  NotificationItem,
  ProfileCoverId,
  ScreenId,
  UserProfile,
  VideoPost,
} from '../types';
import {
  DEFAULT_AVATAR_SVG,
  PROFILE_COVERS,
  STORE_GIFTS,
} from '../data/mockData';
import {
  CrownIcon,
  GiftArtwork,
  PhoenixWingsCover,
  VerifiedBadge,
} from '../components/VidMateBrand';
import { auth } from '../services/firebaseClient';
import {
  toggleFollowInFirestore,
  updatePrivacySettingsInFirestore,
  uploadProfileAsset,
  uploadVoiceAsset,
} from '../services/firebaseDataService';
import {
  deleteInboxMessageApi,
  editInboxMessageApi,
  fetchUserProfileApi,
  searchRegisteredUsersApi,
  sendInboxMessageApi,
  ServerUserProfile,
  startDmThreadApi,
  submitReportApi,
  toggleFollowApi,
  updateProfileApi,
  uploadProfileMediaApi,
  uploadVoiceRecordingApi,
} from '../services/permissionsApi';

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

interface ProfileProps {
  user: UserProfile;
  viewingUserId?: string | null;
  canOpenAdmin?: boolean;
  videos: VideoPost[];
  coins: number;
  onUpdateProfile: (updates: Partial<UserProfile>) => void;
  onBackToOwnProfile?: () => void;
  onStartDirectChat?: (target: { id: string; name: string; avatar: string }) => void;
  onNavigate: (screen: ScreenId) => void;
}

const COUNTRY_OPTIONS = [
  { code: 'US', name: 'Global / US', flag: '🌐' },
  { code: 'PK', name: 'Pakistan', flag: '🇵🇰' },
  { code: 'AE', name: 'UAE', flag: '🇦🇪' },
  { code: 'SA', name: 'Saudi Arabia', flag: '🇸🇦' },
  { code: 'UK', name: 'United Kingdom', flag: '🇬🇧' },
];

export const ProfileScreen: React.FC<ProfileProps> = ({
  user,
  viewingUserId,
  canOpenAdmin = false,
  videos,
  coins,
  onUpdateProfile,
  onBackToOwnProfile,
  onStartDirectChat,
  onNavigate,
}) => {
  const isOwnProfile =
    !viewingUserId ||
    viewingUserId === user.id ||
    (Boolean(user.uid) && viewingUserId === user.uid);
  const targetProfileId = user.uid || user.id;

  const [viewedUser, setViewedUser] = useState<UserProfile | null>(null);
  const [isFollowingViewed, setIsFollowingViewed] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const [activeTab, setActiveTab] = useState<
    'Videos' | 'Live' | 'Liked' | 'Saved' | 'Watched'
  >('Videos');
  const [editing, setEditing] = useState(false);
  const [coverStudioOpen, setCoverStudioOpen] = useState(false);
  const [previewCoverId, setPreviewCoverId] = useState<ProfileCoverId>(user.coverId);
  const [copiedId, setCopiedId] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportingSubmitting, setReportingSubmitting] = useState(false);

  const [activeModal, setActiveModal] = useState<
    | null
    | 'qr'
    | 'followers'
    | 'following'
    | 'giftCollection'
    | 'accountInfo'
    | 'privacy'
  >(null);
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [privacyMessages, setPrivacyMessages] = useState(true);
  const [privacyOnline, setPrivacyOnline] = useState(true);
  const [privacyPrivate, setPrivacyPrivate] = useState(false);

  const [editName, setEditName] = useState(user.name);
  const [editHandle, setEditHandle] = useState(user.handle);
  const [editBio, setEditBio] = useState(user.bio);
  const [editAvatar, setEditAvatar] = useState(user.avatar);
  const [editCountry, setEditCountry] = useState(user.countryCode);
  const [editGender, setEditGender] = useState(user.gender);
  const [editBirthday, setEditBirthday] = useState(user.birthday);
  const [editCity, setEditCity] = useState(user.city);

  useEffect(() => {
    if (!editing && !coverStudioOpen) {
      setEditName(user.name);
      setEditHandle(user.handle);
      setEditBio(user.bio);
      setEditAvatar(user.avatar);
      setEditCountry(user.countryCode);
      setEditGender(user.gender);
      setEditBirthday(user.birthday);
      setEditCity(user.city);
      setPreviewCoverId(user.coverId);
    }
  }, [user, editing, coverStudioOpen]);

  useEffect(() => {
    if (isOwnProfile) {
      setViewedUser(null);
      return;
    }
    let active = true;
    setLoadingProfile(true);
    void fetchUserProfileApi(viewingUserId!)
      .then((res) => {
        if (!active || !res) return;
        const p = res.profile;
        setIsFollowingViewed(res.isFollowing);
        setViewedUser({
          ...user,
          id: p.id,
          uid: p.uid,
          name: p.name,
          handle: p.handle,
          bio: p.bio,
          avatar: p.avatar || DEFAULT_AVATAR_SVG,
          coverId: (p.coverId as ProfileCoverId) || 'royal-red-gold',
          customCoverUrl: p.customCoverUrl,
          countryCode: p.countryCode || 'US',
          countryName: COUNTRY_OPTIONS.find((c) => c.code === p.countryCode)?.name || 'Global',
          countryFlag: COUNTRY_OPTIONS.find((c) => c.code === p.countryCode)?.flag || '🌐',
          city: p.city || '',
          gender: p.gender || 'Not set',
          birthday: p.birthday || 'Not set',
          vipLevel: p.vipLevel || 0,
          level: p.level || 0,
          followersCount: p.followersCount || 0,
          followersDisplay: String(p.followersCount || 0),
          followingCount: p.followingCount || 0,
          videosCount: p.videosCount || 0,
          likesDisplay: String(p.likesCount || 0),
          visitorsCount: p.visitorsCount || 0,
          profilePoints: p.profilePoints || 0,
          wealthLevel: 0,
          charmLevel: 0,
          equippedFrame: '',
          verified: p.verified,
          badges: [],
          giftCollection: [],
        });
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });
    return () => {
      active = false;
    };
  }, [isOwnProfile, viewingUserId]);

  const profile = isOwnProfile ? user : viewedUser;

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const nameCooldownDays = profile?.nameUpdatedAt
    ? Math.max(0, Math.ceil((FOURTEEN_DAYS_MS - (Date.now() - profile.nameUpdatedAt)) / 86400000))
    : 0;
  const handleCooldownDays = profile?.handleUpdatedAt
    ? Math.max(0, Math.ceil((THIRTY_DAYS_MS - (Date.now() - profile.handleUpdatedAt)) / 86400000))
    : 0;

  const activeCoverMeta =
    PROFILE_COVERS.find(
      (c) => c.id === (coverStudioOpen ? previewCoverId : profile?.coverId || user.coverId)
    ) || PROFILE_COVERS[0];

  const handleCopyUserId = () => {
    const idStr = profile?.id || '';
    navigator.clipboard?.writeText(idStr || '0').catch(() => {});
    setCopiedId(true);
    notify(`Copied ID: ${idStr}`);
    setTimeout(() => setCopiedId(false), 1500);
  };

  const uploadPersistentProfileImage = async (
    kind: 'avatar' | 'cover',
    file: File
  ): Promise<string | null> => {
    if (!file.type.startsWith('image/')) {
      throw new Error('Please choose a valid JPG, PNG, or WEBP image.');
    }
    if (auth.currentUser) {
      try {
        return await uploadProfileAsset(auth.currentUser.uid, kind, file);
      } catch {
        // Fall through to persistent backend media upload
      }
    }
    const serverUrl = await uploadProfileMediaApi(kind, file);
    if (!serverUrl) {
      throw new Error('Image upload failed. Please try a smaller image.');
    }
    return serverUrl;
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isOwnProfile) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setEditError(null);
    setUploadingAsset(true);
    try {
      const remoteUrl = await uploadPersistentProfileImage('avatar', file);
      if (remoteUrl) {
        setEditAvatar(remoteUrl);
        notify('Picture uploaded. Tap Save Changes to apply.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not upload profile picture';
      setEditError(msg);
      notify(msg);
    } finally {
      setUploadingAsset(false);
    }
  };

  const handleCoverImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isOwnProfile) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAsset(true);
    try {
      const remoteUrl = await uploadPersistentProfileImage('cover', file);
      if (!remoteUrl) return;
      const saveRes = await updateProfileApi(targetProfileId, {
        customCoverUrl: remoteUrl,
      });
      if (!saveRes.ok && saveRes.status !== 401) {
        notify(saveRes.error || 'Could not save custom cover');
        return;
      }
      onUpdateProfile({ customCoverUrl: remoteUrl });
      setCoverStudioOpen(false);
      notify('Custom cover saved!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not upload custom cover');
    } finally {
      setUploadingAsset(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwnProfile) return;
    setEditError(null);

    const nextName = editName.trim();
    const rawHandle = editHandle.trim();
    const nextHandle = rawHandle
      ? rawHandle.startsWith('@')
        ? rawHandle
        : `@${rawHandle}`
      : user.handle;

    if (nextName !== user.name && nameCooldownDays > 0) {
      setEditError(`Display Name can only be changed every 14 days (${nameCooldownDays} day(s) remaining).`);
      return;
    }
    if (nextHandle.toLowerCase() !== user.handle.toLowerCase() && handleCooldownDays > 0) {
      setEditError(`Username can only be changed every 30 days (${handleCooldownDays} day(s) remaining).`);
      return;
    }

    const countryObj =
      COUNTRY_OPTIONS.find((c) => c.code === editCountry) || COUNTRY_OPTIONS[0];

    setSavingProfile(true);
    try {
      const safeAvatar =
        editAvatar && !editAvatar.startsWith('blob:') ? editAvatar : user.avatar;
      const apiRes = await updateProfileApi(targetProfileId, {
        name: nextName || user.name,
        handle: nextHandle,
        bio: editBio.trim(),
        avatar: safeAvatar,
        countryCode: countryObj.code,
        gender: editGender,
        birthday: editBirthday,
        city: editCity.trim(),
      });

      if (!apiRes.ok && apiRes.status !== 401) {
        setEditError(apiRes.error || 'Could not update profile');
        return;
      }

      const now = Date.now();
      const canonical = apiRes.profile;
      const resolvedCountryCode = canonical?.countryCode || countryObj.code;
      const resolvedCountry =
        COUNTRY_OPTIONS.find((c) => c.code === resolvedCountryCode) || countryObj;

      onUpdateProfile({
        name: canonical?.name || nextName || user.name,
        handle: canonical?.handle || nextHandle,
        bio: canonical?.bio ?? editBio.trim(),
        avatar: canonical?.avatar || safeAvatar,
        coverId: (canonical?.coverId as ProfileCoverId) || user.coverId,
        customCoverUrl:
          canonical?.customCoverUrl !== undefined
            ? canonical.customCoverUrl || undefined
            : user.customCoverUrl,
        countryCode: resolvedCountry.code,
        countryName: resolvedCountry.name,
        countryFlag: resolvedCountry.flag,
        gender: canonical?.gender ?? editGender,
        birthday: canonical?.birthday ?? editBirthday,
        city: canonical?.city ?? editCity.trim(),
        nameUpdatedAt:
          canonical?.nameUpdatedAt ??
          (nextName && nextName !== user.name ? now : user.nameUpdatedAt),
        handleUpdatedAt:
          canonical?.handleUpdatedAt ??
          (nextHandle.toLowerCase() !== user.handle.toLowerCase() ? now : user.handleUpdatedAt),
      });
      setEditing(false);
      notify('Profile updated');
    } finally {
      setSavingProfile(false);
    }
  };

  const giftCollection = profile?.giftCollection || [];
  const profileVideos = profile
    ? videos.filter((v) =>
        isOwnProfile
          ? !v.authorId ||
            v.authorId === user.id ||
            (Boolean(user.uid) && v.authorId === user.uid) ||
            v.handle === user.handle
          : v.authorId === profile.id || v.handle === profile.handle
      )
    : [];

  const gridItems =
    activeTab === 'Liked'
      ? profileVideos.filter((v) => v.likedByMe)
      : activeTab === 'Saved'
      ? profileVideos.filter((v) => v.savedByMe)
      : activeTab === 'Watched'
      ? profileVideos.filter((v) => v.watchedByMe)
      : activeTab === 'Live'
      ? []
      : profileVideos;

  return (
    <div className="relative flex-1 flex flex-col vm-bg-app overflow-y-auto no-scrollbar">
      {/* Top Bar */}
      <header className="relative z-20 px-4 pt-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            if (!isOwnProfile && onBackToOwnProfile) {
              onBackToOwnProfile();
            } else {
              onNavigate('home');
            }
          }}
          aria-label="Back"
          className="w-8 h-8 rounded-full bg-black/45 flex items-center justify-center text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-1.5">
          {isOwnProfile && canOpenAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              aria-label="Super Admin"
              title="Super Admin Console"
              className="w-8 h-8 rounded-full bg-black/55 border border-[#F5B82E]/70 flex items-center justify-center text-[#FFE07D] hover:brightness-125"
            >
              <Shield className="w-4 h-4" />
            </button>
          )}
          {isOwnProfile && (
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
          )}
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
            onClick={() => {
              navigator.clipboard?.writeText(profile?.id || '').catch(() => {});
              notify('Profile ID copied!');
            }}
            aria-label="Share Profile"
            className="w-8 h-8 rounded-full bg-black/55 border border-white/15 flex items-center justify-center text-zinc-200 hover:text-white"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </header>

      {loadingProfile ? (
        <div className="flex-1 flex items-center justify-center text-xs text-zinc-400">
          Loading profile...
        </div>
      ) : !profile ? (
        <div className="flex-1 flex flex-col items-center justify-center px-6 text-center space-y-3">
          <div className="text-sm font-bold text-white">Profile not found</div>
          <p className="text-xs text-zinc-400">
            This creator profile could not be loaded right now.
          </p>
          <button
            type="button"
            onClick={() => (onBackToOwnProfile ? onBackToOwnProfile() : onNavigate('home'))}
            className="px-4 py-2 rounded-full vm-gloss-dark-btn text-xs font-bold text-white"
          >
            Go Back
          </button>
        </div>
      ) : (
        <>
          <div className="relative -mt-6 pt-6 flex flex-col items-center">
            <div
              className={`absolute inset-x-0 top-0 h-52 bg-gradient-to-b ${activeCoverMeta.gradientClass} pointer-events-none transition-all duration-300 overflow-hidden`}
            >
              {profile.customCoverUrl && !coverStudioOpen ? (
                <>
                  <img
                    src={profile.customCoverUrl}
                    alt="Profile cover"
                    className="w-full h-full object-cover opacity-65"
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-[#060204]" />
                </>
              ) : (
                <PhoenixWingsCover variant={activeCoverMeta.wingColor} />
              )}
            </div>

            {profile.vipLevel > 0 && (
              <div className="relative z-10 -mb-2.5">
                <CrownIcon className="w-14 h-9" />
              </div>
            )}

            <div className="relative z-10">
              <div
                aria-hidden="true"
                className="absolute -inset-1.5 rounded-full opacity-70 blur-sm"
                style={{
                  background: `conic-gradient(from 0deg, #FFE07D, ${activeCoverMeta.accentHex}, #A855F7, #FFE07D)`,
                }}
              />
              <div
                className="relative w-24 h-24 rounded-full p-[3px] shadow-[0_0_26px_rgba(229,9,20,0.75)]"
                style={{
                  background: `linear-gradient(180deg, #FFE07D 0%, ${activeCoverMeta.accentHex} 55%, #F5B82E 100%)`,
                }}
              >
                <div className="w-full h-full rounded-full p-[2px] bg-[#090204]">
                  <img
                    src={profile.avatar || DEFAULT_AVATAR_SVG}
                    alt={profile.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
                {profile.online && (
                  <span
                    title="Online"
                    className="absolute top-1.5 right-1.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-[#090204]"
                  />
                )}
                {profile.vipLevel > 0 && (
                  <button
                    type="button"
                    onClick={() => isOwnProfile && onNavigate('vip')}
                    className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full vm-gloss-gold text-[9px] font-black tracking-wide whitespace-nowrap"
                  >
                    VIP {profile.vipLevel}
                  </button>
                )}
              </div>
            </div>

            <div className="relative z-10 mt-3.5 flex items-center gap-1.5">
              <h1 className="text-[18px] font-display font-bold text-slate-900 dark:text-white">{profile.name}</h1>
              {profile.verified && <VerifiedBadge className="w-4 h-4" />}
              <span className="text-sm" title={profile.countryName}>
                {profile.countryFlag}
              </span>
            </div>

            <div className="relative z-10 text-xs text-amber-700 dark:text-[#FFE07D] font-medium mt-0.5">
              {profile.handle}
            </div>

            <button
              type="button"
              onClick={handleCopyUserId}
              className="relative z-10 text-xs text-slate-600 dark:text-zinc-300 font-mono-num mt-0.5 inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white"
            >
              <span>ID : {profile.id || 'Not assigned'}</span>
              {copiedId ? (
                <Check className="w-3 h-3 text-emerald-500 dark:text-emerald-400" />
              ) : (
                <Copy className="w-3 h-3 text-slate-400 dark:text-zinc-400" />
              )}
            </button>

            {profile.bio && (
              <p className="relative z-10 mt-1 px-6 text-center text-[11px] text-slate-600 dark:text-zinc-300">
                {profile.bio}
              </p>
            )}

            {/* Earned Badges Only */}
            {(profile.level > 0 || profile.badges.length > 0) && (
              <div className="relative z-10 mt-2 px-4 flex flex-wrap items-center justify-center gap-1">
                {profile.level > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-purple-800/80 border border-purple-400/50 text-[9px] font-bold text-white">
                    Lv.{profile.level}
                  </span>
                )}
                {profile.badges.map((b) => (
                  <span
                    key={b}
                    className="px-2 py-0.5 rounded-full vm-gloss-gold text-[9px] font-black"
                  >
                    {b}
                  </span>
                ))}
              </div>
            )}

            {/* Real Profile Statistics */}
            <div className="relative z-10 mt-3 w-full px-4 grid grid-cols-4 gap-1 text-center">
              <button type="button" onClick={() => setActiveModal('followers')}>
                <div className="text-sm font-extrabold text-slate-900 dark:text-white font-mono-num">
                  {profile.followersCount}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-zinc-400">Followers</div>
              </button>
              <button type="button" onClick={() => setActiveModal('following')}>
                <div className="text-sm font-extrabold text-slate-900 dark:text-white font-mono-num">
                  {profile.followingCount}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-zinc-400">Following</div>
              </button>
              <div>
                <div className="text-sm font-extrabold text-slate-900 dark:text-white font-mono-num">
                  {profile.likesDisplay || '0'}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-zinc-400">Likes</div>
              </div>
              <div>
                <div className="text-sm font-extrabold text-slate-900 dark:text-white font-mono-num">
                  {profile.videosCount}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-zinc-400">Videos</div>
              </div>
            </div>

            <div className="relative z-10 mt-2 w-full px-4 grid grid-cols-4 gap-1 text-center py-2 mx-4 rounded-2xl vm-card max-w-[356px]">
              <div>
                <div className="text-xs font-bold text-amber-600 dark:text-[#FFE07D] font-mono-num">
                  {profile.visitorsCount.toLocaleString()}
                </div>
                <div className="text-[9px] text-slate-500 dark:text-zinc-400">Visitors</div>
              </div>
              <div>
                <div className="text-xs font-bold text-amber-600 dark:text-[#FFE07D] font-mono-num">
                  {profile.profilePoints.toLocaleString()}
                </div>
                <div className="text-[9px] text-slate-500 dark:text-zinc-400">Points</div>
              </div>
              <div>
                <div className="text-xs font-bold text-purple-600 dark:text-purple-300 font-mono-num">
                  Lv.{profile.wealthLevel}
                </div>
                <div className="text-[9px] text-slate-500 dark:text-zinc-400">Wealth</div>
              </div>
              <div>
                <div className="text-xs font-bold text-pink-600 dark:text-pink-300 font-mono-num">
                  Lv.{profile.charmLevel}
                </div>
                <div className="text-[9px] text-slate-500 dark:text-zinc-400">Charm</div>
              </div>
            </div>

            {/* Action Row: Strictly Separated Own Profile vs Other User Profile */}
            {isOwnProfile ? (
              <div className="relative z-10 mt-3 w-full px-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditName(user.name);
                    setEditHandle(user.handle);
                    setEditBio(user.bio);
                    setEditAvatar(user.avatar);
                    setEditCountry(user.countryCode);
                    setEditGender(user.gender);
                    setEditBirthday(user.birthday);
                    setEditCity(user.city);
                    setEditError(null);
                    setEditing(true);
                  }}
                  className="flex-1 h-9 rounded-full vm-gloss-dark-btn text-xs font-bold hover:brightness-110"
                >
                  Edit Profile
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('settings')}
                  aria-label="Settings"
                  className="w-9 h-9 rounded-xl vm-gloss-dark-btn flex items-center justify-center shrink-0"
                >
                  <Settings className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="relative z-10 mt-3 w-full px-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const next = !isFollowingViewed;
                    const res = await toggleFollowApi(profile.id, next, profile.name);
                    if (!res.ok) {
                      notify(res.error || 'Could not update follow');
                      return;
                    }
                    void toggleFollowInFirestore(profile.id, profile.name, next);
                    setIsFollowingViewed(next);
                    if (viewedUser) {
                      setViewedUser({
                        ...viewedUser,
                        followersCount:
                          res.targetFollowersCount ??
                          Math.max(0, viewedUser.followersCount + (next ? 1 : -1)),
                      });
                    }
                  }}
                  className={`flex-1 h-9 rounded-full text-xs font-bold ${
                    isFollowingViewed ? 'vm-gloss-dark-btn' : 'vm-gloss-red text-white'
                  }`}
                >
                  {isFollowingViewed ? 'Following' : '+ Follow'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onStartDirectChat?.({
                      id: profile.id,
                      name: profile.name,
                      avatar: profile.avatar,
                    })
                  }
                  className="flex-1 h-9 rounded-full vm-gloss-gold text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Message</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReportReason('');
                    setReportModalOpen(true);
                  }}
                  aria-label="Report User"
                  title="Report User"
                  className="w-9 h-9 rounded-xl vm-gloss-dark-btn flex items-center justify-center text-red-500 shrink-0"
                >
                  <Flag className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Quick Tools Strip (Own Profile Only for Account/Privacy/Upload/Wallet/Store) */}
            {isOwnProfile && (
              <div className="relative z-10 mt-2.5 w-full px-4 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setActiveModal('giftCollection')}
                  className="px-3 py-1.5 rounded-xl vm-card-gold text-[10px] font-bold text-[#FFE07D] inline-flex items-center gap-1 shrink-0"
                >
                  <Gift className="w-3 h-3" />
                  <span>Gifts ({giftCollection.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('vip')}
                  className="px-3 py-1.5 rounded-xl vm-gloss-gold text-[10px] font-black inline-flex items-center gap-1 shrink-0"
                >
                  <Crown className="w-3 h-3" />
                  <span>VIP Access</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('accountInfo')}
                  className="px-3 py-1.5 rounded-xl vm-card text-[10px] font-semibold text-white inline-flex items-center gap-1 shrink-0"
                >
                  <UserCheck className="w-3 h-3 text-emerald-400" />
                  <span>Account</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('privacy')}
                  className="px-3 py-1.5 rounded-xl vm-card text-[10px] font-semibold text-purple-200 inline-flex items-center gap-1 shrink-0"
                >
                  <Shield className="w-3 h-3 text-purple-400" />
                  <span>Privacy</span>
                </button>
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
            )}
          </div>

          {/* 5 Profile Tabs */}
          <div className="mt-3 px-2 border-b vm-divider flex items-center justify-around">
            {(['Videos', 'Live', 'Liked', 'Saved', 'Watched'] as const).map((tab) => {
              const active = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`relative py-2.5 px-2 text-[11px] font-bold whitespace-nowrap transition-colors ${
                    active ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                  }`}
                >
                  {tab}
                  {active && (
                    <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-9 h-[2.5px] rounded-full bg-[var(--vm-primary-bright)] shadow-[0_0_8px_var(--vm-primary-bright)]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Video Grid or Clean Empty State */}
          {gridItems.length === 0 ? (
            <div className="flex-1 py-10 px-6 text-center space-y-2">
              <div className="text-xs font-semibold text-zinc-400">
                No {activeTab.toLowerCase()} yet.
              </div>
              {isOwnProfile && activeTab === 'Videos' && (
                <button
                  type="button"
                  onClick={() => onNavigate('create')}
                  className="px-4 py-1.5 rounded-full vm-gloss-red text-[11px] font-bold text-white"
                >
                  + Upload Your First Video
                </button>
              )}
            </div>
          ) : (
            <div className="p-2 grid grid-cols-3 gap-1.5 pb-4">
              {gridItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="relative aspect-[3/4] rounded-xl overflow-hidden border border-[#ff3a4a]/25 bg-[#120508] group"
                >
                  <img
                    src={item.poster || DEFAULT_AVATAR_SVG}
                    alt={item.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 text-[10px] font-bold text-white font-mono-num">
                    <Play className="w-2.5 h-2.5 fill-white" />
                    <span>{item.viewsDisplay}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* FIVE SELECTABLE PROFILE COVERS STUDIO (Own Profile Only) */}
      {isOwnProfile && coverStudioOpen && (
        <div className="absolute inset-0 z-50 bg-black/85 backdrop-blur-md flex flex-col justify-end">
          <div className="rounded-t-3xl bg-[#110409] border-t border-[#F5B82E]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-display font-bold text-[#FFE07D]">
                  Select Profile Cover (5 Themes)
                </h2>
                <p className="text-[10px] text-zinc-400">
                  Preview live above before applying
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

            <div className="flex items-center gap-2">
              <label className="px-3.5 h-10 rounded-full vm-gloss-dark-btn text-[11px] font-bold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5 text-[#FFE07D]" />
                <span>{uploadingAsset ? 'Uploading...' : 'Custom Photo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCoverImageUpload}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={async () => {
                  const res = await updateProfileApi(targetProfileId, {
                    coverId: previewCoverId,
                    customCoverUrl: '',
                  });
                  if (!res.ok && res.status !== 401) {
                    notify(res.error || 'Could not save profile cover');
                    return;
                  }
                  onUpdateProfile({ coverId: previewCoverId, customCoverUrl: undefined });
                  setCoverStudioOpen(false);
                  notify('Profile cover saved!');
                }}
                className="flex-1 h-10 rounded-full vm-gloss-gold font-extrabold text-xs"
              >
                Apply &amp; Save Theme
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT PROFILE MODAL (Own Profile Only — 14d Name & 30d Username Cooldowns + Uniqueness) */}
      {isOwnProfile && editing && (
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

            <div className="flex items-center gap-3">
              <img
                src={editAvatar || DEFAULT_AVATAR_SVG}
                alt="Avatar preview"
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-full object-cover border-2 border-[#F5B82E]"
              />
              <div className="flex-1 flex flex-wrap gap-1.5">
                <label className="px-3 py-1.5 rounded-full vm-gloss-red text-[10px] font-bold text-white cursor-pointer">
                  {uploadingAsset ? 'Uploading...' : 'Change Picture'}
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
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] text-zinc-400">Display Name (14-day limit)</label>
                {nameCooldownDays > 0 && (
                  <span className="text-[9px] text-amber-300 inline-flex items-center gap-0.5">
                    <Clock className="w-2.5 h-2.5" /> {nameCooldownDays}d left
                  </span>
                )}
              </div>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                disabled={nameCooldownDays > 0}
                className="w-full h-9 rounded-xl vm-input px-3 text-xs text-white disabled:opacity-60"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] text-zinc-400">Username / Handle (Unique · 30-day limit)</label>
                {handleCooldownDays > 0 && (
                  <span className="text-[9px] text-amber-300 inline-flex items-center gap-0.5">
                    <Clock className="w-2.5 h-2.5" /> {handleCooldownDays}d left
                  </span>
                )}
              </div>
              <input
                type="text"
                value={editHandle}
                onChange={(e) => setEditHandle(e.target.value)}
                disabled={handleCooldownDays > 0}
                placeholder="@your_handle"
                className="w-full h-9 rounded-xl vm-input px-3 text-xs text-white disabled:opacity-60"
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
                  <option value="Not set" className="bg-[#120508]">Not set</option>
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

            {editError && (
              <div className="p-2.5 rounded-xl bg-red-950/70 border border-red-500/50 text-[11px] text-red-200">
                {editError}
              </div>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full h-10 rounded-full vm-gloss-red font-bold text-xs text-white disabled:opacity-50"
            >
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>
      )}

      {/* SECONDARY ACTION MODALS */}
      {activeModal && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full vm-card-gold rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-[#FFE07D] capitalize">
                {activeModal === 'qr'
                  ? 'Profile QR Code'
                  : activeModal === 'giftCollection'
                  ? 'Gift Collection Showcase'
                  : activeModal === 'accountInfo'
                  ? 'Account Information'
                  : activeModal === 'privacy'
                  ? 'Quick Privacy Controls'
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

            {activeModal === 'qr' && profile && (
              <div className="flex flex-col items-center py-2 space-y-2">
                <div className="p-3 rounded-2xl bg-white">
                  <QrCode className="w-28 h-28 text-black" />
                </div>
                <span className="text-xs font-bold text-white">{profile.name}</span>
                <span className="text-[11px] text-zinc-400 font-mono-num">
                  ID : {profile.id}
                </span>
              </div>
            )}

            {activeModal === 'giftCollection' && (
              giftCollection.length === 0 ? (
                <div className="py-6 text-center text-xs text-zinc-400">
                  No gifts received yet.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {giftCollection.map((gc) => (
                    <div
                      key={gc.name}
                      className="vm-card rounded-2xl p-2.5 flex items-center gap-2.5"
                    >
                      <GiftArtwork id={gc.art} className="w-10 h-10 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{gc.name}</div>
                        <div className="text-[10px] font-bold text-[#FFE07D] font-mono-num">
                          Received x{gc.count}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}

            {activeModal === 'accountInfo' && profile && (
              <div className="space-y-2 text-xs">
                {[
                  { label: 'User ID', value: profile.id || 'Pending' },
                  { label: 'Handle', value: profile.handle },
                  { label: 'Region', value: `${profile.countryFlag} ${profile.countryName}` },
                  { label: 'VIP & Level', value: `VIP ${profile.vipLevel} · Lv.${profile.level}` },
                  {
                    label: 'Auth Status',
                    value: auth.currentUser
                      ? auth.currentUser.emailVerified
                        ? 'Firebase Verified'
                        : 'Firebase Signed In'
                      : 'Local Session',
                  },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="vm-card rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <span className="text-zinc-400">{row.label}</span>
                    <span className="font-bold text-white truncate">{row.value}</span>
                  </div>
                ))}
              </div>
            )}

            {activeModal === 'privacy' && isOwnProfile && (
              <div className="space-y-2.5">
                {[
                  {
                    key: 'messages' as const,
                    label: 'Allow Direct Messages',
                    value: privacyMessages,
                  },
                  {
                    key: 'online' as const,
                    label: 'Show Online Activity',
                    value: privacyOnline,
                  },
                  {
                    key: 'private' as const,
                    label: 'Private Account Mode',
                    value: privacyPrivate,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="vm-card rounded-xl px-3 py-2.5 flex items-center justify-between"
                  >
                    <span className="text-xs font-semibold text-white">{item.label}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextMessages =
                          item.key === 'messages' ? !privacyMessages : privacyMessages;
                        const nextOnline = item.key === 'online' ? !privacyOnline : privacyOnline;
                        const nextPrivate =
                          item.key === 'private' ? !privacyPrivate : privacyPrivate;
                        setPrivacyMessages(nextMessages);
                        setPrivacyOnline(nextOnline);
                        setPrivacyPrivate(nextPrivate);
                        void updatePrivacySettingsInFirestore({
                          privacyAllowMessages: nextMessages,
                          privacyShowOnline: nextOnline,
                          privacyPrivateAccount: nextPrivate,
                        }).catch(() => {});
                      }}
                      className={`w-10 h-5 rounded-full p-0.5 transition-colors ${
                        item.value ? 'bg-[#E50914]' : 'bg-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full bg-white transition-transform ${
                          item.value ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setActiveModal(null);
                    onNavigate('settings');
                  }}
                  className="w-full h-9 rounded-full vm-gloss-dark-btn text-[11px] font-bold text-[#FFE07D]"
                >
                  Open Full Settings &amp; Privacy
                </button>
              </div>
            )}

            {(activeModal === 'followers' || activeModal === 'following') && profile && (
              <div className="py-6 text-center text-xs text-zinc-400">
                {activeModal === 'followers'
                  ? profile.followersCount === 0
                    ? 'No followers yet.'
                    : `${profile.followersCount} verified follower(s).`
                  : profile.followingCount === 0
                  ? 'Not following anyone yet.'
                  : `Following ${profile.followingCount} creator(s).`}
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
  currentUser: UserProfile;
  threads: InboxThread[];
  initialThreadId?: string | null;
  onClearInitialThread?: () => void;
  notifications: NotificationItem[];
  callHistory: CallRecord[];
  profilePoints: number;
  coins: number;
  onCreateThread: (thread: InboxThread) => void;
  onSendMessage: (
    threadId: string,
    payload: {
      id?: string;
      text: string;
      kind?: 'text' | 'image' | 'video' | 'voice' | 'gift';
      mediaUrl?: string;
      durationSec?: number;
      giftName?: string;
      replyToId?: string;
      replyToText?: string;
      replyToSender?: string;
    }
  ) => void;
  onEditMessage: (threadId: string, msgId: string, text: string, updated?: DirectMessage) => void;
  onDeleteMessage: (threadId: string, msgId: string, updated?: DirectMessage) => void;
  onDeleteThread: (threadId: string) => void;
  onToggleBlockThread: (threadId: string) => void;
  onAcceptRequest: (threadId: string) => void;
  onMarkAllRead: () => void;
  onRecordCall: (record: CallRecord, deduct50AudioPoints: boolean) => void;
  onSpendGiftInChat: (gift: GiftItem) => boolean;
  giftsCatalog?: GiftItem[];
  onNavigate: (screen: ScreenId) => void;
}

export const InboxScreen: React.FC<InboxProps> = ({
  currentUser,
  threads,
  initialThreadId,
  onClearInitialThread,
  notifications,
  callHistory,
  profilePoints,
  onCreateThread,
  onSendMessage,
  onEditMessage,
  onDeleteMessage,
  onDeleteThread,
  onToggleBlockThread,
  onAcceptRequest,
  onMarkAllRead,
  onRecordCall,
  onSpendGiftInChat,
  giftsCatalog,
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
  const [replyingTo, setReplyingTo] = useState<DirectMessage | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [registeredUsers, setRegisteredUsers] = useState<ServerUserProfile[]>([]);

  // Real Voice Note Recording State (MediaRecorder)
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const voiceStartRef = useRef<number>(0);

  const [toast, setToast] = useState<string | null>(null);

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

  const deductedCallIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (initialThreadId) {
      setSelectedId(initialThreadId);
      onClearInitialThread?.();
    }
  }, [initialThreadId, onClearInitialThread]);

  useEffect(() => {
    if (!newChatOpen) return;
    void searchRegisteredUsersApi(userSearchQuery).then(setRegisteredUsers);
  }, [newChatOpen, userSearchQuery]);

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

  const startCall = (type: 'audio' | 'video', name: string, avatar: string) => {
    setCallState({
      callId: `call-${Date.now()}`,
      name,
      avatar: avatar || DEFAULT_AVATAR_SVG,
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
    if (callState.type === 'audio' && !deductedCallIdsRef.current.has(callState.callId)) {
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
        ? { ...prev, phase: 'active', pointsDeducted: shouldDeduct50 || prev.pointsDeducted }
        : null
    );
  };

  const handleRejectOrEndCall = () => {
    if (!callState) return;
    if (callState.phase === 'incoming') {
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
    (t) => !t.blocked && t.name.toLowerCase().includes(search.toLowerCase())
  );

  // Real Microphone Voice Note Recording
  const handleStartVoiceRecord = async () => {
    if (isRecordingVoice || !activeThread) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      notify('Microphone recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      voiceChunksRef.current = [];
      voiceStartRef.current = Date.now();
      setVoiceSeconds(0);
      setIsRecordingVoice(true);

      voiceTimerRef.current = setInterval(() => {
        setVoiceSeconds((s) => s + 1);
      }, 1000);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) voiceChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (voiceTimerRef.current) clearInterval(voiceTimerRef.current);
        const durationSec = Math.max(1, Math.round((Date.now() - voiceStartRef.current) / 1000));
        const blob = new Blob(voiceChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setIsRecordingVoice(false);
        if (blob.size === 0) return;

        let finalUrl = URL.createObjectURL(blob);
        try {
          if (auth.currentUser) {
            finalUrl = await uploadVoiceAsset(auth.currentUser.uid, blob);
          } else {
            const reader = new FileReader();
            const base64 = await new Promise<string>((resolve) => {
              reader.onloadend = () => resolve(String(reader.result || '').split(',')[1] || '');
              reader.readAsDataURL(blob);
            });
            if (base64) {
              const uploaded = await uploadVoiceRecordingApi(
                base64,
                blob.type || 'audio/webm',
                durationSec
              );
              if (uploaded?.mediaUrl) finalUrl = uploaded.mediaUrl;
            }
          }
        } catch {
          // keep local object URL playback if offline
        }

        const serverMsg = await sendInboxMessageApi(activeThread.id, {
          text: `Voice note (${durationSec}s)`,
          kind: 'voice',
          mediaUrl: finalUrl,
          durationSec,
          replyToId: replyingTo?.id,
          replyToText: replyingTo?.text,
          replyToSender: replyingTo?.fromMe ? currentUser.name : activeThread.name,
        });
        onSendMessage(activeThread.id, {
          id: serverMsg?.id,
          text: `Voice note (${durationSec}s)`,
          kind: 'voice',
          mediaUrl: serverMsg?.mediaUrl || finalUrl,
          durationSec,
          replyToId: replyingTo?.id,
          replyToText: replyingTo?.text,
          replyToSender: replyingTo?.fromMe ? currentUser.name : activeThread.name,
        });
        setReplyingTo(null);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
    } catch {
      notify('Microphone permission denied.');
    }
  };

  const handleStopVoiceRecord = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleSendTextOrMedia = async (payload: {
    text: string;
    kind?: DirectMessage['kind'];
    mediaUrl?: string;
    durationSec?: number;
    giftName?: string;
  }) => {
    if (!activeThread) return;
    const replyMeta = replyingTo
      ? {
          replyToId: replyingTo.id,
          replyToText: replyingTo.deleted ? 'Deleted message' : replyingTo.text,
          replyToSender: replyingTo.fromMe ? currentUser.name : activeThread.name,
        }
      : {};
    const serverMsg = await sendInboxMessageApi(activeThread.id, {
      ...payload,
      ...replyMeta,
    });
    onSendMessage(activeThread.id, {
      id: serverMsg?.id,
      ...payload,
      ...replyMeta,
    });
    setReplyingTo(null);
  };

  const handleSaveEditMessage = async (msg: DirectMessage) => {
    if (!activeThread || !editDraft.trim()) return;
    const res = await editInboxMessageApi(activeThread.id, msg.id, editDraft.trim());
    if (res.ok) {
      onEditMessage(activeThread.id, msg.id, editDraft.trim(), res.message);
    } else {
      onEditMessage(activeThread.id, msg.id, editDraft.trim());
    }
    setEditingMsgId(null);
    setEditDraft('');
  };

  const handleDeleteMessage = async (msg: DirectMessage) => {
    if (!activeThread) return;
    const res = await deleteInboxMessageApi(activeThread.id, msg.id);
    if (res.ok) {
      onDeleteMessage(activeThread.id, msg.id, res.message);
    } else {
      onDeleteMessage(activeThread.id, msg.id);
    }
  };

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

        {callState.type === 'video' && callState.phase === 'active' && (
          <div className="relative z-20 self-end m-4 w-20 h-28 rounded-2xl overflow-hidden border-2 border-[#F5B82E] bg-black shadow-xl">
            <img
              src={currentUser.avatar || DEFAULT_AVATAR_SVG}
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

  // ONE-TO-ONE PRIVATE CHAT VIEW (with Reply, Edit, Delete, Real Voice Recording)
  if (activeThread) {
    return (
      <div className="relative flex-1 flex flex-col vm-bg-app overflow-hidden">
        <header className="px-3 pt-3 pb-2.5 flex items-center justify-between border-b vm-divider">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setReplyingTo(null);
                setEditingMsgId(null);
              }}
              className="w-8 h-8 flex items-center justify-center text-slate-900 dark:text-white shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <img
              src={activeThread.avatar || DEFAULT_AVATAR_SVG}
              alt={activeThread.name}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-[#F5B82E] shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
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
              onClick={() => startCall('audio', activeThread.name, activeThread.avatar)}
              title="Audio Call (50 pts on accept)"
              className="w-8 h-8 rounded-full vm-gloss-dark-btn flex items-center justify-center text-[#FFE07D]"
            >
              <Phone className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => startCall('video', activeThread.name, activeThread.avatar)}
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
          {activeThread.messages.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-400">
              Start a conversation with {activeThread.name}
            </div>
          ) : (
            activeThread.messages.map((m) => {
              const isOwn = m.fromMe || m.senderId === currentUser.id;
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[82%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed ${
                      isOwn
                        ? 'vm-gloss-red text-white rounded-br-sm'
                        : 'vm-card text-zinc-100 rounded-bl-sm'
                    }`}
                  >
                    {m.replyToText && !m.deleted && (
                      <div className="mb-1.5 px-2 py-1 rounded-lg bg-black/35 border-l-2 border-[#F5B82E] text-[10px] text-zinc-200">
                        <div className="font-bold text-[#FFE07D]">{m.replyToSender || 'Reply'}</div>
                        <div className="truncate">{m.replyToText}</div>
                      </div>
                    )}

                    {m.deleted ? (
                      <span className="italic text-zinc-300/80">This message was deleted</span>
                    ) : editingMsgId === m.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          className="h-7 px-2 rounded bg-black/40 text-xs text-white border border-white/25"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveEditMessage(m)}
                          className="px-2 py-1 rounded bg-emerald-600 text-[10px] font-bold text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMsgId(null)}
                          className="px-2 py-1 rounded bg-zinc-700 text-[10px] text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : m.kind === 'image' && m.mediaUrl ? (
                      <img
                        src={m.mediaUrl}
                        alt="Shared"
                        referrerPolicy="no-referrer"
                        className="w-40 h-40 object-cover rounded-xl mb-1"
                      />
                    ) : m.kind === 'voice' ? (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Mic className="w-3.5 h-3.5 text-[#FFE07D]" />
                          <span>Voice Note · {m.durationSec || 1}s</span>
                        </div>
                        {m.mediaUrl && (
                          <audio
                            controls
                            src={m.mediaUrl}
                            className="h-8 max-w-[200px]"
                          />
                        )}
                      </div>
                    ) : m.kind === 'gift' ? (
                      <div className="flex items-center gap-1.5 font-bold text-[#FFE07D]">
                        <Gift className="w-3.5 h-3.5" />
                        <span>{m.text}</span>
                      </div>
                    ) : (
                      <span>{m.text}</span>
                    )}
                  </div>

                  {/* Message Meta & Actions: Reply, Own Edit, Own Delete */}
                  <div className="flex items-center gap-2 mt-1 px-1 text-[9px] text-zinc-500">
                    <span>{m.time}</span>
                    {m.edited && !m.deleted && <span className="text-[#FFE07D]">Edited</span>}
                    {!m.deleted && (
                      <button
                        type="button"
                        onClick={() => setReplyingTo(m)}
                        className="text-zinc-400 hover:text-white inline-flex items-center gap-0.5"
                      >
                        <Reply className="w-2.5 h-2.5" /> Reply
                      </button>
                    )}
                    {isOwn && !m.deleted && m.kind !== 'voice' && m.kind !== 'gift' && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMsgId(m.id);
                          setEditDraft(m.text);
                        }}
                        className="text-zinc-400 hover:text-[#FFE07D] inline-flex items-center gap-0.5"
                      >
                        <Pencil className="w-2.5 h-2.5" /> Edit
                      </button>
                    )}
                    {isOwn && !m.deleted && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteMessage(m)}
                        className="text-zinc-400 hover:text-red-400 inline-flex items-center gap-0.5"
                      >
                        <Trash2 className="w-2.5 h-2.5" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Replying To Banner */}
        {replyingTo && (
          <div className="px-3 py-1.5 bg-[#16050a] border-t border-[#F5B82E]/40 flex items-center justify-between gap-2">
            <div className="min-w-0 text-[10px]">
              <div className="font-bold text-[#FFE07D]">
                Replying to {replyingTo.fromMe ? currentUser.name : activeThread.name}
              </div>
              <div className="text-zinc-300 truncate">{replyingTo.text}</div>
            </div>
            <button
              type="button"
              onClick={() => setReplyingTo(null)}
              className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Emoji / Gift Trays */}
        {showEmojiTray && (
          <div className="px-4 py-2 border-t border-white/10 flex items-center justify-around bg-[#110408]">
            {['❤️', '🔥', '👑', '💜', '😍', '🎉', '🌹'].map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  void handleSendTextOrMedia({ text: em, kind: 'text' });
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
          <div className="px-4 py-2.5 border-t vm-divider grid grid-cols-4 gap-2 vm-modal-sheet">
            {(giftsCatalog && giftsCatalog.length > 0 ? giftsCatalog : STORE_GIFTS).slice(0, 8).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  if (!onSpendGiftInChat(g)) {
                    notify('Not enough coins');
                    return;
                  }
                  void handleSendTextOrMedia({
                    text: `Sent ${g.name} 🎁`,
                    kind: 'gift',
                    giftName: g.name,
                  });
                  setShowGiftTray(false);
                }}
                className="vm-card rounded-xl p-1.5 flex flex-col items-center"
              >
                <GiftArtwork id={g.art} className="w-7 h-7" />
                <span className="text-[9px] text-slate-900 dark:text-white mt-0.5 truncate w-full text-center">{g.name}</span>
              </button>
            ))}
          </div>
        )}

        {/* Chat Composer */}
        {isRecordingVoice ? (
          <div className="p-2.5 border-t border-[#ff3a4a]/40 bg-[#1a050c] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-white font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF2436] animate-pulse" />
              <span>Recording Voice · 0:{String(voiceSeconds).padStart(2, '0')}</span>
            </div>
            <button
              type="button"
              onClick={handleStopVoiceRecord}
              className="px-4 py-1.5 rounded-full vm-gloss-red text-xs font-bold text-white inline-flex items-center gap-1"
            >
              <Square className="w-3 h-3 fill-white" /> Stop &amp; Send
            </button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.trim()) return;
              const text = draft.trim();
              setDraft('');
              void handleSendTextOrMedia({ text, kind: 'text' });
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
                  void handleSendTextOrMedia({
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
              onClick={() => void handleStartVoiceRecord()}
              title="Record Real Voice Message"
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
        )}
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
    <div className="relative flex-1 flex flex-col vm-bg-app overflow-hidden">
      <header className="px-4 pt-3 pb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="w-8 h-8 flex items-center justify-center text-slate-900 dark:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-display font-bold text-slate-900 dark:text-white">Inbox</h1>
        <div className="flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-full vm-gloss-dark-btn text-[10px] font-bold text-amber-600 dark:text-[#FFE07D] font-mono-num">
            {profilePoints.toLocaleString()} pts
          </span>
          <button
            type="button"
            onClick={() => setNewChatOpen(true)}
            className="px-2.5 py-1 rounded-full vm-gloss-red text-[10px] font-bold text-white inline-flex items-center gap-1"
          >
            <UserPlus className="w-3 h-3" />
            <span>New</span>
          </button>
        </div>
      </header>

      <div className="px-4 pb-2 space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[#FF4657] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search messages, calls, alerts..."
            className="w-full h-9 rounded-full vm-input pl-9 pr-3 text-xs placeholder:text-slate-400 dark:placeholder:text-zinc-500"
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
                  : 'vm-gloss-dark-btn text-slate-700 dark:text-zinc-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-3 no-scrollbar">
        {showMessages && (
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#F5B82E]">
              Messages &amp; Requests ({filteredThreads.length})
            </div>
            {filteredThreads.length === 0 ? (
              <div className="vm-card rounded-2xl p-5 text-center space-y-2">
                <div className="text-xs text-zinc-400">
                  No conversations yet. Start a direct chat with a registered user.
                </div>
                <button
                  type="button"
                  onClick={() => setNewChatOpen(true)}
                  className="px-4 py-1.5 rounded-full vm-gloss-red text-[11px] font-bold text-white"
                >
                  + Start New Chat
                </button>
              </div>
            ) : (
              filteredThreads.map((thread) => (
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
                        src={thread.avatar || DEFAULT_AVATAR_SVG}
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
              ))
            )}
          </div>
        )}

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
            {visibleCalls.length === 0 ? (
              <div className="vm-card rounded-2xl p-4 text-center text-xs text-zinc-400">
                No call history yet.
              </div>
            ) : (
              visibleCalls.map((call) => (
                <div
                  key={call.id}
                  className="vm-card rounded-2xl p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={call.avatar || DEFAULT_AVATAR_SVG}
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
                  <button
                    type="button"
                    onClick={() => startCall(call.type, call.name, call.avatar)}
                    className="w-8 h-8 rounded-full vm-gloss-red flex items-center justify-center text-white"
                  >
                    {call.type === 'video' ? (
                      <VideoIcon className="w-3.5 h-3.5" />
                    ) : (
                      <Phone className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {showNotifications && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#F5B82E]">
                Notifications ({notifications.length})
              </span>
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="text-[10px] text-zinc-300 hover:text-white"
                >
                  Mark all read
                </button>
              )}
            </div>
            {notifications.length === 0 ? (
              <div className="vm-card rounded-2xl p-4 text-center text-xs text-zinc-400">
                No notifications yet.
              </div>
            ) : (
              notifications.slice(0, activeTab === 'All' ? 4 : 20).map((item) => (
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
                    <span className="text-[9px] text-zinc-500">{item.time}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* NEW CHAT USER PICKER MODAL */}
      {newChatOpen && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full vm-card-gold rounded-3xl p-4 space-y-3 max-h-[80%] flex flex-col">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-bold text-[#FFE07D]">
                Start Direct Conversation
              </h2>
              <button
                type="button"
                onClick={() => setNewChatOpen(false)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={userSearchQuery}
              onChange={(e) => setUserSearchQuery(e.target.value)}
              placeholder="Search registered users..."
              className="w-full h-9 rounded-xl vm-input px-3 text-xs text-white"
            />
            <div className="flex-1 overflow-y-auto space-y-2 no-scrollbar">
              {registeredUsers.filter((u) => u.id !== currentUser.id).length === 0 ? (
                <div className="py-6 text-center text-xs text-zinc-400">
                  No other registered users found yet.
                </div>
              ) : (
                registeredUsers
                  .filter((u) => u.id !== currentUser.id)
                  .map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={async () => {
                        const created = await startDmThreadApi(u.id, u.name, u.avatar);
                        const thread: InboxThread = created || {
                          id: `dm-${u.id}`,
                          targetUserId: u.id,
                          name: u.name,
                          handle: u.handle,
                          avatar: u.avatar || DEFAULT_AVATAR_SVG,
                          lastMessage: '',
                          time: 'now',
                          unread: 0,
                          online: true,
                          verified: u.verified,
                          messages: [],
                        };
                        onCreateThread(thread);
                        setNewChatOpen(false);
                        setSelectedId(thread.id);
                      }}
                      className="w-full vm-card rounded-xl p-2.5 flex items-center justify-between hover:brightness-110"
                    >
                      <div className="flex items-center gap-2.5">
                        <img
                          src={u.avatar || DEFAULT_AVATAR_SVG}
                          alt={u.name}
                          className="w-9 h-9 rounded-full object-cover"
                        />
                        <div className="text-left">
                          <div className="text-xs font-bold text-white">{u.name}</div>
                          <div className="text-[10px] text-zinc-400">{u.handle}</div>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full vm-gloss-red text-[10px] font-bold text-white">
                        Chat
                      </span>
                    </button>
                  ))
              )}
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
    <div className="flex-1 flex flex-col vm-bg-app overflow-hidden">
      <header className="px-4 pt-3 pb-2.5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('inbox')}
          className="w-8 h-8 flex items-center justify-center text-slate-900 dark:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-display font-bold text-slate-900 dark:text-white">Notifications</h1>
        <button
          type="button"
          onClick={onMarkAllRead}
          className="text-[11px] font-semibold text-amber-600 dark:text-[#F5B82E] hover:underline"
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
                : 'vm-gloss-dark-btn text-slate-700 dark:text-zinc-300'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2.5 no-scrollbar">
        {visible.length === 0 ? (
          <div className="vm-card rounded-2xl p-6 text-center text-xs text-slate-500 dark:text-zinc-400">
            No notifications yet.
          </div>
        ) : (
          visible.map((item) => {
            const badge = typeBadge(item.type);
            const Icon = badge.icon;
            return (
              <div
                key={item.id}
                className={`vm-card rounded-2xl p-3 flex items-center gap-3 ${
                  item.unread ? 'border-[var(--vm-primary-bright)]' : ''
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
                  <p className="text-xs text-slate-700 dark:text-zinc-200 leading-snug">
                    <span className="font-bold text-slate-900 dark:text-white">{item.actor} </span>
                    {item.text}
                  </p>
                  <span className="text-[10px] text-slate-500 dark:text-zinc-400">{item.time}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
