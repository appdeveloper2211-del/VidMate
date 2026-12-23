import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, db, handleFirestoreError, OperationType, storage } from './firebaseClient';
import { AppThemeId, PublicAppSettings, UserProfile, VideoPost } from '../types';
import { isThemeId } from '../theme/themes';

export interface FirestoreUserPrivacy {
  privacyAllowMessages: boolean;
  privacyShowOnline: boolean;
  privacyPrivateAccount: boolean;
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_MEDIA_BYTES = 50 * 1024 * 1024;
const MAX_AUDIO_BYTES = 15 * 1024 * 1024;

export async function uploadProfileAsset(
  uid: string,
  kind: 'avatar' | 'cover',
  file: File
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files are allowed for profile photos and covers.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Image size must be 10 MB or smaller.');
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
  const folder = kind === 'avatar' ? 'avatars' : 'covers';
  const storagePath = `users/${uid}/${folder}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

export async function uploadVideoAsset(uid: string, file: File): Promise<string> {
  if (!file.type.startsWith('video/') && !file.type.startsWith('image/')) {
    throw new Error('Only video or thumbnail image files are supported.');
  }
  if (file.size > MAX_MEDIA_BYTES) {
    throw new Error('Media upload exceeds the 50 MB limit.');
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
  const storageRef = ref(storage, `users/${uid}/videos/${Date.now()}_${safeName}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

export async function uploadVoiceAsset(uid: string, blob: Blob): Promise<string> {
  if (!blob.type.startsWith('audio/') && !blob.type.startsWith('video/webm')) {
    throw new Error('Only audio files are supported for voice messages.');
  }
  if (blob.size > MAX_AUDIO_BYTES) {
    throw new Error('Voice note exceeds the 15 MB limit.');
  }
  const ext = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
  const storageRef = ref(storage, `users/${uid}/voice/${Date.now()}_voice.${ext}`);
  await uploadBytes(storageRef, blob, { contentType: blob.type || 'audio/webm' });
  return getDownloadURL(storageRef);
}

export async function uploadRoomBackgroundAsset(roomId: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files are allowed for room backgrounds.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Room background image must be 10 MB or smaller.');
  }
  const safeRoomId = roomId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeName = file.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
  const storageRef = ref(storage, `rooms/${safeRoomId}/background/${Date.now()}_${safeName}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

function safeFirestoreImageUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('blob:') || trimmed.length > 500) {
    return undefined;
  }
  return trimmed;
}

export async function fetchUserProfileFromFirestore(uid: string): Promise<{
  name?: string;
  handle?: string;
  bio?: string;
  avatar?: string;
  coverId?: string;
  customCoverUrl?: string;
  countryCode?: string;
  city?: string;
  gender?: string;
  birthday?: string;
  vipLevel?: number;
  level?: number;
  followersCount?: number;
  followingCount?: number;
  videosCount?: number;
  likesCount?: number;
  verified?: boolean;
  personalTheme?: AppThemeId;
  nameUpdatedAt?: number;
  handleUpdatedAt?: number;
} | null> {
  if (!uid || !auth.currentUser) return null;
  try {
    const [pubSnap, privSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid)),
      getDoc(doc(db, 'users', uid, 'private', 'settings')).catch(() => null),
    ]);
    if (!pubSnap.exists()) return null;
    const pub = pubSnap.data();
    const priv = privSnap && privSnap.exists() ? privSnap.data() : {};
    const toMillis = (v: unknown): number | undefined => {
      if (typeof v === 'number') return v;
      if (v && typeof v === 'object' && 'toMillis' in v && typeof (v as { toMillis: () => number }).toMillis === 'function') {
        return (v as { toMillis: () => number }).toMillis();
      }
      return undefined;
    };
    return {
      name: typeof pub.displayName === 'string' ? pub.displayName : undefined,
      handle: typeof pub.handle === 'string' ? pub.handle : undefined,
      bio: typeof pub.bio === 'string' ? pub.bio : undefined,
      avatar: typeof pub.avatarUrl === 'string' ? pub.avatarUrl : undefined,
      coverId: typeof pub.coverId === 'string' ? pub.coverId : undefined,
      customCoverUrl: typeof pub.coverImageUrl === 'string' ? pub.coverImageUrl : undefined,
      countryCode: typeof pub.countryCode === 'string' ? pub.countryCode : undefined,
      city: typeof priv.city === 'string' ? priv.city : undefined,
      gender: typeof priv.gender === 'string' ? priv.gender : undefined,
      birthday: typeof priv.birthday === 'string' ? priv.birthday : undefined,
      vipLevel: typeof pub.vipLevel === 'number' ? pub.vipLevel : undefined,
      level: typeof pub.level === 'number' ? pub.level : undefined,
      followersCount: typeof pub.followersCount === 'number' ? pub.followersCount : undefined,
      followingCount: typeof pub.followingCount === 'number' ? pub.followingCount : undefined,
      videosCount: typeof pub.videosCount === 'number' ? pub.videosCount : undefined,
      likesCount: typeof pub.likesCount === 'number' ? pub.likesCount : undefined,
      verified: typeof pub.verified === 'boolean' ? pub.verified : undefined,
      personalTheme: isThemeId(priv.personalTheme) ? priv.personalTheme : undefined,
      nameUpdatedAt: toMillis(pub.nameUpdatedAt),
      handleUpdatedAt: toMillis(pub.handleUpdatedAt),
    };
  } catch {
    return null;
  }
}

export async function syncUserProfileToFirestore(
  profile: UserProfile,
  uidOverride?: string
): Promise<{ ok: boolean; error?: string }> {
  const uid = uidOverride || auth.currentUser?.uid;
  if (!uid) return { ok: false, error: 'No authenticated Firebase UID' };
  const userPath = `users/${uid}`;
  const safeAvatar = safeFirestoreImageUrl(profile.avatar);
  const safeCoverUrl = safeFirestoreImageUrl(profile.customCoverUrl);

  try {
    const refDoc = doc(db, 'users', uid);
    const snap = await getDoc(refDoc);
    if (!snap.exists()) {
      await setDoc(refDoc, {
        uid,
        displayName: profile.name.slice(0, 50),
        handle: profile.handle.slice(0, 40),
        uniqueUserId: (profile.id || uid).slice(0, 20),
        bio: profile.bio.slice(0, 240),
        ...(safeAvatar ? { avatarUrl: safeAvatar } : {}),
        coverId: profile.coverId,
        ...(safeCoverUrl ? { coverImageUrl: safeCoverUrl } : {}),
        countryCode: profile.countryCode.slice(0, 8),
        vipLevel: profile.vipLevel || 0,
        vipFrame: profile.equippedFrame.slice(0, 40),
        level: profile.level || 0,
        followersCount: profile.followersCount || 0,
        followingCount: profile.followingCount || 0,
        likesCount: 0,
        verified: Boolean(profile.verified),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = snap.data();
      const patch: Record<string, unknown> = {
        bio: profile.bio.slice(0, 240),
        coverId: profile.coverId,
        countryCode: profile.countryCode.slice(0, 8),
        vipFrame: profile.equippedFrame.slice(0, 40),
        updatedAt: serverTimestamp(),
      };
      if (safeAvatar) {
        patch.avatarUrl = safeAvatar;
      }
      if (profile.customCoverUrl === undefined || profile.customCoverUrl === '') {
        patch.coverImageUrl = '';
      } else if (safeCoverUrl) {
        patch.coverImageUrl = safeCoverUrl;
      }
      if (profile.name.slice(0, 50) !== existingData.displayName) {
        patch.displayName = profile.name.slice(0, 50);
        patch.nameUpdatedAt = serverTimestamp();
      }
      if (profile.handle.slice(0, 40) !== existingData.handle) {
        patch.handle = profile.handle.slice(0, 40);
        patch.handleUpdatedAt = serverTimestamp();
      }
      await updateDoc(refDoc, patch);
    }

    await setDoc(
      doc(db, 'users', uid, 'private', 'settings'),
      {
        uid,
        gender: profile.gender.slice(0, 20),
        birthday: profile.birthday.slice(0, 30),
        city: profile.city.slice(0, 60),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return { ok: true };
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, userPath);
    } catch (wrapped) {
      return {
        ok: false,
        error: wrapped instanceof Error ? wrapped.message : 'Firestore profile sync failed',
      };
    }
    return { ok: false, error: 'Firestore profile sync failed' };
  }
}

export async function updatePrivacySettingsInFirestore(
  settings: FirestoreUserPrivacy
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = `users/${uid}/private/settings`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'private', 'settings'),
      {
        uid,
        privacyAllowMessages: settings.privacyAllowMessages,
        privacyShowOnline: settings.privacyShowOnline,
        privacyPrivateAccount: settings.privacyPrivateAccount,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveFcmTokenToFirestore(token: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !token) return;
  try {
    await setDoc(
      doc(db, 'users', uid, 'private', 'settings'),
      {
        uid,
        fcmToken: token.slice(0, 512),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // non-fatal push token save
  }
}

export async function updatePersonalThemeInFirestore(theme: AppThemeId): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !isThemeId(theme)) return;
  try {
    await setDoc(
      doc(db, 'users', uid, 'private', 'settings'),
      {
        uid,
        personalTheme: theme,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // non-fatal theme preference mirror
  }
}

export async function fetchAppConfigFromFirestore(): Promise<Partial<PublicAppSettings> | null> {
  if (!auth.currentUser) return null;
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'global'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      globalTheme: isThemeId(data.globalTheme) ? data.globalTheme : undefined,
      allowPersonalThemes:
        typeof data.allowPersonalThemes === 'boolean' ? data.allowPersonalThemes : undefined,
      storeEnabled: typeof data.storeEnabled === 'boolean' ? data.storeEnabled : undefined,
      giftsEnabled: typeof data.giftsEnabled === 'boolean' ? data.giftsEnabled : undefined,
      gamesEnabled: typeof data.gamesEnabled === 'boolean' ? data.gamesEnabled : undefined,
      liveEnabled: typeof data.liveEnabled === 'boolean' ? data.liveEnabled : undefined,
      roomsEnabled: typeof data.roomsEnabled === 'boolean' ? data.roomsEnabled : undefined,
      maintenanceMode: typeof data.maintenanceMode === 'boolean' ? data.maintenanceMode : undefined,
    };
  } catch {
    return null;
  }
}

export async function saveAppConfigToFirestore(settings: PublicAppSettings): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await setDoc(
      doc(db, 'appConfig', 'global'),
      {
        globalTheme: settings.globalTheme,
        allowPersonalThemes: settings.allowPersonalThemes,
        storeEnabled: settings.storeEnabled,
        giftsEnabled: settings.giftsEnabled,
        gamesEnabled: settings.gamesEnabled,
        liveEnabled: settings.liveEnabled,
        roomsEnabled: settings.roomsEnabled,
        maintenanceMode: settings.maintenanceMode,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // non-fatal mirror
  }
}

export async function publishVideoToFirestore(post: VideoPost): Promise<string | null> {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  const path = 'videos';
  try {
    const refCol = collection(db, 'videos');
    const created = await addDoc(refCol, {
      authorUid: uid,
      displayName: post.displayName.slice(0, 50),
      caption: post.caption.slice(0, 300),
      hashtags: post.hashtags.slice(0, 140),
      thumbnailUrl: post.poster.slice(0, 500),
      ...(post.videoUrl ? { videoUrl: post.videoUrl.slice(0, 500) } : {}),
      category: post.category,
      likesCount: post.likes,
      createdAt: serverTimestamp(),
    });
    return created.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchRecentVideosFromFirestore(): Promise<VideoPost[]> {
  if (!auth.currentUser) return [];
  try {
    const q = query(collection(db, 'videos'), orderBy('createdAt', 'desc'), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        authorId: String(data.authorUid || ''),
        handle: `@${String(data.displayName || 'Creator').replace(/\s+/g, '')}`,
        displayName: String(data.displayName || 'Creator'),
        verified: false,
        avatar: String(data.thumbnailUrl || ''),
        poster: String(data.thumbnailUrl || ''),
        videoUrl: data.videoUrl ? String(data.videoUrl) : undefined,
        caption: String(data.caption || ''),
        hashtags: String(data.hashtags || '#AlphaPartyLive'),
        likes: Number(data.likesCount || 0),
        likesDisplay: String(data.likesCount || 0),
        commentsDisplay: '0',
        sharesDisplay: '0',
        viewsDisplay: '1',
        category: (data.category as VideoPost['category']) || 'For You',
        soundName: 'Original Sound',
      };
    });
  } catch {
    return [];
  }
}

export async function toggleFollowInFirestore(
  targetUid: string,
  targetDisplayName: string,
  follow: boolean
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !targetUid || uid === targetUid) return;
  const path = `users/${uid}/following/${targetUid}`;
  try {
    const followingRef = doc(db, 'users', uid, 'following', targetUid);
    if (follow) {
      await setDoc(followingRef, {
        actorUid: uid,
        targetUid,
        displayName: targetDisplayName.slice(0, 50),
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(followingRef);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function submitReportToFirestore(
  targetType: 'room' | 'live' | 'user' | 'video',
  targetId: string,
  reason: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    await addDoc(collection(db, 'reports'), {
      reporterUid: uid,
      targetType,
      targetId: targetId.replace(/[^a-zA-Z0-9_-]/g, '_'),
      reason: reason.slice(0, 300),
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'reports');
  }
}

export interface FirestoreLiveSessionRecord {
  id: string;
  hostUid: string;
  hostName: string;
  channelName: string;
  title: string;
  coverUrl?: string;
  category: 'Following' | 'Popular';
  status: 'live' | 'ended';
  viewersCount: number;
  likesCount: number;
}

export interface FirestoreRoomRecord {
  id: string;
  roomCode: string;
  hostUid: string;
  hostName: string;
  hostAvatar?: string;
  channelName: string;
  title: string;
  category: string;
  privacy: 'Public' | 'Private' | 'Friends Only';
  backgroundTheme?: 'Royal' | 'Luxury' | 'Neon' | 'Nature' | 'Galaxy';
  backgroundUrl?: string;
  status: 'active' | 'closed';
}

// Clear all legacy zombie cards created prior to the instant-end / staleness fix
const LEGACY_CARD_ID_EPOCH_MS = 1797091600000;

export function isLegacyStaleSessionId(id: string): boolean {
  const match = /^(?:stream|r)-(\d{10,16})-/.exec(id);
  if (!match) return false;
  const createdMs = Number(match[1]);
  return Number.isFinite(createdMs) && createdMs < LEGACY_CARD_ID_EPOCH_MS;
}

export async function createLiveSessionFirestore(params: {
  sessionId: string;
  hostName: string;
  channelName: string;
  title: string;
  category: 'Following' | 'Popular';
  coverUrl?: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = params.sessionId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeCover = safeFirestoreImageUrl(params.coverUrl);
  try {
    await setDoc(doc(db, 'liveSessions', safeId), {
      hostUid: uid,
      hostName: params.hostName.slice(0, 50),
      channelName: params.channelName.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
      title: params.title.slice(0, 100),
      ...(safeCover ? { coverUrl: safeCover } : {}),
      category: params.category,
      status: 'live',
      viewersCount: 1,
      likesCount: 0,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal
  }
}

export async function touchLiveSessionFirestore(sessionId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !sessionId) return;
  const safeId = sessionId.replace(/[^a-zA-Z0-9_-]/g, '_');
  try {
    await updateDoc(doc(db, 'liveSessions', safeId), {
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal
  }
}

export async function updateLiveSessionFirestore(
  sessionId: string,
  patch: { title?: string; coverUrl?: string; status?: 'live' | 'ended'; viewersCount?: number; likesCount?: number }
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !sessionId) return;
  const safeId = sessionId.replace(/[^a-zA-Z0-9_-]/g, '_');
  try {
    const hostPatch: Record<string, unknown> = {};
    if (patch.title !== undefined) hostPatch.title = patch.title.slice(0, 100);
    if (patch.coverUrl !== undefined) {
      const safeCover = safeFirestoreImageUrl(patch.coverUrl);
      if (safeCover) hostPatch.coverUrl = safeCover;
    }
    if (patch.status !== undefined) hostPatch.status = patch.status;
    if (Object.keys(hostPatch).length > 0) {
      hostPatch.updatedAt = serverTimestamp();
      await updateDoc(doc(db, 'liveSessions', safeId), hostPatch);
    }

    const statsPatch: Record<string, unknown> = {};
    if (typeof patch.viewersCount === 'number' && patch.viewersCount >= 0) {
      statsPatch.viewersCount = Math.floor(patch.viewersCount);
    }
    if (typeof patch.likesCount === 'number' && patch.likesCount >= 0) {
      statsPatch.likesCount = Math.floor(patch.likesCount);
    }
    if (Object.keys(statsPatch).length > 0) {
      statsPatch.updatedAt = serverTimestamp();
      await updateDoc(doc(db, 'liveSessions', safeId), statsPatch);
    }
  } catch {
    // non-fatal if doc doesn't exist or user lacks host/verified rule
  }
}

export async function cleanupOwnStaleSessionsFirestore(
  uidOverride?: string,
  options?: { exceptLiveId?: string; exceptRoomId?: string; cleanLive?: boolean; cleanRooms?: boolean }
): Promise<void> {
  const uid = uidOverride || auth.currentUser?.uid;
  if (!uid) return;
  const cleanLive = options?.cleanLive !== false;
  const cleanRooms = options?.cleanRooms !== false;
  const exceptLiveSafe = options?.exceptLiveId?.replace(/[^a-zA-Z0-9_-]/g, '_');
  const exceptRoomSafe = options?.exceptRoomId?.replace(/[^a-zA-Z0-9_-]/g, '_');

  if (cleanLive) {
    try {
      const qLive = query(
        collection(db, 'liveSessions'),
        where('hostUid', '==', uid),
        where('status', '==', 'live'),
        limit(20)
      );
      const snap = await getDocs(qLive);
      await Promise.all(
        snap.docs
          .filter((d) => !exceptLiveSafe || d.id !== exceptLiveSafe)
          .map((d) =>
            updateDoc(doc(db, 'liveSessions', d.id), {
              status: 'ended',
              updatedAt: serverTimestamp(),
            }).catch(() => {})
          )
      );
    } catch {
      // non-fatal
    }
  }

  if (cleanRooms) {
    try {
      const qRooms = query(
        collection(db, 'rooms'),
        where('hostUid', '==', uid),
        where('status', '==', 'active'),
        limit(20)
      );
      const snap = await getDocs(qRooms);
      await Promise.all(
        snap.docs
          .filter((d) => !exceptRoomSafe || d.id !== exceptRoomSafe)
          .map((d) =>
            updateDoc(doc(db, 'rooms', d.id), {
              status: 'closed',
              updatedAt: serverTimestamp(),
            }).catch(() => {})
          )
      );
    } catch {
      // non-fatal
    }
  }
}

export function subscribeActiveLiveSessionsFirestore(
  cb: (sessions: FirestoreLiveSessionRecord[]) => void
): () => void {
  if (!auth.currentUser) return () => {};
  try {
    const q = query(collection(db, 'liveSessions'), where('status', '==', 'live'), limit(50));
    return onSnapshot(
      q,
      (snap) => {
        const list: FirestoreLiveSessionRecord[] = snap.docs
          .filter((d) => !isLegacyStaleSessionId(d.id))
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              hostUid: String(data.hostUid || ''),
              hostName: String(data.hostName || 'Creator'),
              channelName: String(data.channelName || `live_${d.id}`),
              title: String(data.title || 'Live'),
              coverUrl: typeof data.coverUrl === 'string' ? data.coverUrl : undefined,
              category: data.category === 'Following' ? 'Following' : 'Popular',
              status: data.status === 'ended' ? 'ended' : 'live',
              viewersCount: Math.max(1, Number(data.viewersCount || 1)),
              likesCount: Math.max(0, Number(data.likesCount || 0)),
            };
          });
        cb(list);
      },
      () => {
        // non-fatal listener error
      }
    );
  } catch {
    return () => {};
  }
}

export async function createRoomFirestore(params: {
  roomId: string;
  roomCode: string;
  hostName: string;
  hostAvatar?: string;
  channelName: string;
  title: string;
  category: 'Audio' | 'Party' | 'Music' | 'Chat' | 'Gaming' | 'Public' | 'Private' | 'Friends';
  privacy: 'Public' | 'Private' | 'Friends Only';
  backgroundTheme?: 'Royal' | 'Luxury' | 'Neon' | 'Nature' | 'Galaxy';
  backgroundUrl?: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = params.roomId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeCover = safeFirestoreImageUrl(params.hostAvatar);
  try {
    await setDoc(doc(db, 'rooms', safeId), {
      roomCode: params.roomCode.slice(0, 16),
      hostUid: uid,
      hostName: params.hostName.slice(0, 50),
      channelName: params.channelName.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
      title: params.title.slice(0, 80),
      category: params.category,
      privacy: params.privacy,
      ...(safeCover ? { coverUrl: safeCover } : {}),
      ...(params.backgroundTheme ? { backgroundTheme: params.backgroundTheme } : {}),
      ...(params.backgroundUrl ? { backgroundUrl: params.backgroundUrl.slice(0, 500) } : {}),
      chatEnabled: true,
      giftsEnabled: true,
      status: 'active',
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal
  }
}

export async function touchRoomFirestore(roomId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !roomId) return;
  const safeId = roomId.replace(/[^a-zA-Z0-9_-]/g, '_');
  try {
    await updateDoc(doc(db, 'rooms', safeId), {
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal
  }
}

export async function updateRoomFirestore(
  roomId: string,
  patch: {
    title?: string;
    announcement?: string;
    chatEnabled?: boolean;
    giftsEnabled?: boolean;
    backgroundTheme?: 'Royal' | 'Luxury' | 'Neon' | 'Nature' | 'Galaxy';
    backgroundUrl?: string;
    status?: 'active' | 'closed';
  }
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !roomId) return;
  const safeId = roomId.replace(/[^a-zA-Z0-9_-]/g, '_');
  try {
    const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.title !== undefined) cleanPatch.title = patch.title.slice(0, 80);
    if (patch.announcement !== undefined) cleanPatch.announcement = patch.announcement.slice(0, 240);
    if (typeof patch.chatEnabled === 'boolean') cleanPatch.chatEnabled = patch.chatEnabled;
    if (typeof patch.giftsEnabled === 'boolean') cleanPatch.giftsEnabled = patch.giftsEnabled;
    if (patch.backgroundTheme !== undefined) cleanPatch.backgroundTheme = patch.backgroundTheme;
    if (patch.backgroundUrl !== undefined) {
      const safeBg = safeFirestoreImageUrl(patch.backgroundUrl);
      if (safeBg) cleanPatch.backgroundUrl = safeBg;
    }
    if (patch.status !== undefined) cleanPatch.status = patch.status;
    await updateDoc(doc(db, 'rooms', safeId), cleanPatch);
  } catch {
    // non-fatal
  }
}

export function subscribeActiveRoomsFirestore(
  cb: (rooms: FirestoreRoomRecord[]) => void
): () => void {
  if (!auth.currentUser) return () => {};
  try {
    const q = query(collection(db, 'rooms'), where('status', '==', 'active'), limit(50));
    return onSnapshot(
      q,
      (snap) => {
        const list: FirestoreRoomRecord[] = snap.docs
          .filter((d) => !isLegacyStaleSessionId(d.id))
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              roomCode: String(data.roomCode || ''),
              hostUid: String(data.hostUid || ''),
              hostName: String(data.hostName || 'Host'),
              hostAvatar: typeof data.coverUrl === 'string' ? data.coverUrl : undefined,
              channelName: String(data.channelName || `room_${d.id}`),
              title: String(data.title || 'Party Room'),
              category: String(data.category || 'Party'),
              privacy:
                data.privacy === 'Private' || data.privacy === 'Friends Only'
                  ? data.privacy
                  : 'Public',
              backgroundTheme: data.backgroundTheme,
              backgroundUrl: typeof data.backgroundUrl === 'string' ? data.backgroundUrl : undefined,
              status: data.status === 'closed' ? 'closed' : 'active',
            };
          });
        cb(list);
      },
      () => {
        // non-fatal listener error
      }
    );
  } catch {
    return () => {};
  }
}

export interface FirestoreRegisteredUserRecord {
  uid: string;
  name: string;
  handle: string;
  avatar: string;
  coverId: string;
  countryCode: string;
  vipLevel: number;
  level: number;
  followersCount: number;
  followingCount: number;
  verified: boolean;
  email?: string;
  city?: string;
  coins?: number;
  updatedAt: string;
}

export async function fetchRegisteredUsersFromFirestore(
  maxUsers = 200
): Promise<{ ok: boolean; users: FirestoreRegisteredUserRecord[]; error?: string }> {
  if (!auth.currentUser) {
    return { ok: false, users: [], error: 'Not signed in to Firebase.' };
  }
  try {
    const safeLimit = Math.max(1, Math.min(200, Math.floor(maxUsers)));
    const q = query(collection(db, 'users'), limit(safeLimit));
    const snap = await getDocs(q);
    const toIso = (v: unknown): string => {
      if (typeof v === 'string' && v) return v;
      if (
        v &&
        typeof v === 'object' &&
        'toDate' in v &&
        typeof (v as { toDate: () => Date }).toDate === 'function'
      ) {
        return (v as { toDate: () => Date }).toDate().toISOString();
      }
      return '';
    };
    const users: FirestoreRegisteredUserRecord[] = snap.docs.map((d) => {
      const data = d.data();
      const uid = String(data.uid || d.id);
      const name = String(data.displayName || 'Alpha Party User');
      const handle = String(data.handle || `@${uid.slice(0, 8)}`);
      return {
        uid,
        name,
        handle,
        avatar: typeof data.avatarUrl === 'string' ? data.avatarUrl : '',
        coverId: typeof data.coverId === 'string' ? data.coverId : 'royal-red-gold',
        countryCode: typeof data.countryCode === 'string' ? data.countryCode : 'US',
        vipLevel: typeof data.vipLevel === 'number' ? data.vipLevel : 0,
        level: typeof data.level === 'number' ? data.level : 0,
        followersCount: typeof data.followersCount === 'number' ? data.followersCount : 0,
        followingCount: typeof data.followingCount === 'number' ? data.followingCount : 0,
        verified: Boolean(data.verified),
        updatedAt: toIso(data.updatedAt),
      };
    });
    return { ok: true, users };
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.LIST, 'users');
    } catch (wrapped) {
      return {
        ok: false,
        users: [],
        error: wrapped instanceof Error ? wrapped.message : 'Firestore users read failed',
      };
    }
    return { ok: false, users: [], error: 'Firestore users read failed' };
  }
}

export async function fetchAdminUserDetailFromFirestore(
  uid: string
): Promise<{ email?: string; city?: string; coins?: number }> {
  if (!uid || !auth.currentUser) return {};
  const [privSnap, walletSnap] = await Promise.all([
    getDoc(doc(db, 'users', uid, 'private', 'settings')).catch(() => null),
    getDoc(doc(db, 'wallets', uid)).catch(() => null),
  ]);
  const priv = privSnap && privSnap.exists() ? privSnap.data() : {};
  const wal = walletSnap && walletSnap.exists() ? walletSnap.data() : {};
  return {
    email: typeof priv.email === 'string' && priv.email.trim() ? priv.email.trim() : undefined,
    city: typeof priv.city === 'string' && priv.city.trim() ? priv.city.trim() : undefined,
    coins: typeof wal.coins === 'number' ? Math.max(0, Math.floor(wal.coins)) : undefined,
  };
}

