import assert from 'node:assert/strict';
import http from 'node:http';
import { AddressInfo } from 'node:net';
import { createApp } from './server';

async function jsonFetch(
  baseUrl: string,
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, headers: res.headers, body: json };
}

async function runTests() {
  const app = createApp();
  const server = http.createServer(app);

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Clean Initial State (Zero seeded rooms, streams, videos)
    const initialStreams = await jsonFetch(baseUrl, '/api/live/streams');
    assert.equal(initialStreams.status, 200);
    assert.equal(initialStreams.body.streams.length, 0, 'Zero fake live streams');

    const initialRooms = await jsonFetch(baseUrl, '/api/rooms');
    assert.equal(initialRooms.status, 200);
    assert.equal(initialRooms.body.rooms.length, 0, 'Zero fake party rooms');

    const initialVideos = await jsonFetch(baseUrl, '/api/videos');
    assert.equal(initialVideos.status, 200);
    assert.equal(initialVideos.body.videos.length, 0, 'Zero fake videos');

    // Create two isolated user sessions
    const sessA = await jsonFetch(baseUrl, '/api/auth/session', {
      method: 'POST',
      body: { userId: 'user-a-001', username: 'HostAlpha', role: 'HOST', guestApproved: true },
    });
    assert.equal(sessA.status, 200);
    const tokenA = sessA.body.token as string;

    const sessB = await jsonFetch(baseUrl, '/api/auth/session', {
      method: 'POST',
      body: { userId: 'user-b-002', username: 'ViewerBeta', role: 'VIEWER', guestApproved: false },
    });
    assert.equal(sessB.status, 200);
    const tokenB = sessB.body.token as string;

    // 2. Zero Coins & Zero Stats on New Accounts
    const walletA = await jsonFetch(baseUrl, '/api/wallet', { token: tokenA });
    assert.equal(walletA.status, 200);
    assert.equal(walletA.body.coins, 0, 'New user wallet starts at 0 coins');

    const profA = await jsonFetch(baseUrl, '/api/profile', { token: tokenA });
    assert.equal(profA.status, 200);
    assert.equal(profA.body.profile.followersCount, 0);
    assert.equal(profA.body.profile.followingCount, 0);
    assert.equal(profA.body.profile.videosCount, 0);
    assert.equal(profA.body.profile.level, 0);
    assert.equal(profA.body.profile.vipLevel, 0);

    // 3. Profile Ownership, 14d Name Cooldown, 30d Username Cooldown & Uniqueness
    const crossEdit = await jsonFetch(baseUrl, '/api/profile/user-a-001', {
      method: 'PUT',
      token: tokenB,
      body: { name: 'Hijacked' },
    });
    assert.equal(crossEdit.status, 403, 'User B cannot edit User A profile');

    const nameUpdate1 = await jsonFetch(baseUrl, '/api/profile/user-a-001', {
      method: 'PUT',
      token: tokenA,
      body: { name: 'Alpha Prime', handle: '@alpha_prime' },
    });
    assert.equal(nameUpdate1.status, 200);
    assert.equal(nameUpdate1.body.profile.name, 'Alpha Prime');
    assert.equal(nameUpdate1.body.profile.handle, '@alpha_prime');

    const nameUpdateCooldown = await jsonFetch(baseUrl, '/api/profile/user-a-001', {
      method: 'PUT',
      token: tokenA,
      body: { name: 'Alpha Second' },
    });
    assert.equal(nameUpdateCooldown.status, 429, '14-day display name cooldown enforced');

    const handleUpdateCooldown = await jsonFetch(baseUrl, '/api/profile/user-a-001', {
      method: 'PUT',
      token: tokenA,
      body: { handle: '@alpha_second' },
    });
    assert.equal(handleUpdateCooldown.status, 429, '30-day username handle cooldown enforced');

    const duplicateHandle = await jsonFetch(baseUrl, '/api/profile/user-b-002', {
      method: 'PUT',
      token: tokenB,
      body: { handle: '@ALPHA_PRIME' },
    });
    assert.equal(duplicateHandle.status, 409, 'Case-insensitive handle uniqueness enforced');

    // 4. Anti-self-follow + Real Follow/Unfollow
    const selfFollow = await jsonFetch(baseUrl, '/api/follow/user-b-002', {
      method: 'POST',
      token: tokenB,
      body: { targetName: 'ViewerBeta' },
    });
    assert.equal(selfFollow.status, 400, 'Self-follow rejected');

    const followAB = await jsonFetch(baseUrl, '/api/follow/user-a-001', {
      method: 'POST',
      token: tokenB,
      body: { targetName: 'Alpha Prime' },
    });
    assert.equal(followAB.status, 200);
    assert.equal(followAB.body.targetFollowersCount, 1);

    const unfollowAB = await jsonFetch(baseUrl, '/api/follow/user-a-001', {
      method: 'DELETE',
      token: tokenB,
    });
    assert.equal(unfollowAB.status, 200);
    assert.equal(unfollowAB.body.targetFollowersCount, 0);

    // 5. Party Room Lifecycle + Ludo + Strict Roles
    const createdRoom = await jsonFetch(baseUrl, '/api/rooms', {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Royal Voice Lounge',
        roomType: 'Party Room',
        category: 'Party',
        privacy: 'Public',
        backgroundTheme: 'Galaxy',
      },
    });
    assert.equal(createdRoom.status, 201);
    const roomId = createdRoom.body.room.id as string;

    const joinRoomB = await jsonFetch(baseUrl, `/api/rooms/${roomId}/join`, {
      method: 'POST',
      token: tokenB,
    });
    assert.equal(joinRoomB.status, 200);
    assert.ok(
      joinRoomB.body.room.messages.some((m: any) => m.text === 'ViewerBeta joined this room.'),
      'Join system message recorded'
    );

    const joinRoomBDup = await jsonFetch(baseUrl, `/api/rooms/${roomId}/join`, {
      method: 'POST',
      token: tokenB,
    });
    assert.equal(joinRoomBDup.status, 200);
    const joinCount = joinRoomBDup.body.room.messages.filter(
      (m: any) => m.text === 'ViewerBeta joined this room.'
    ).length;
    assert.equal(joinCount, 1, 'Join notice deduplicated');

    const viewerBgBlocked = await jsonFetch(baseUrl, `/api/rooms/${roomId}/control`, {
      method: 'POST',
      token: tokenB,
      body: { action: 'update_background', backgroundTheme: 'Neon' },
    });
    assert.equal(viewerBgBlocked.status, 403, 'Viewer blocked from changing room background');

    const viewerEndBlocked = await jsonFetch(baseUrl, `/api/rooms/${roomId}/end`, {
      method: 'POST',
      token: tokenB,
    });
    assert.equal(viewerEndBlocked.status, 403, 'Non-host blocked from ending room');

    // Ludo match start/roll/move
    const ludoStart = await jsonFetch(baseUrl, `/api/rooms/${roomId}/control`, {
      method: 'POST',
      token: tokenA,
      body: { action: 'ludo_action', command: 'start' },
    });
    assert.equal(ludoStart.status, 200);
    assert.equal(ludoStart.body.room.ludoState.status, 'playing');

    const ludoRoll = await jsonFetch(baseUrl, `/api/rooms/${roomId}/control`, {
      method: 'POST',
      token: tokenA,
      body: { action: 'ludo_action', command: 'roll' },
    });
    assert.equal(ludoRoll.status, 200);
    assert.ok(ludoRoll.body.room.ludoState.diceValue >= 1 && ludoRoll.body.room.ludoState.diceValue <= 6);

    const leaveRoomB = await jsonFetch(baseUrl, `/api/rooms/${roomId}/leave`, {
      method: 'POST',
      token: tokenB,
    });
    assert.equal(leaveRoomB.status, 200);
    assert.equal(leaveRoomB.body.status, 'active', 'Viewer leaving keeps room active');

    const hostEndRoom = await jsonFetch(baseUrl, `/api/rooms/${roomId}/end`, {
      method: 'POST',
      token: tokenA,
    });
    assert.equal(hostEndRoom.status, 200);
    assert.equal(hostEndRoom.body.room.status, 'closed');

    const activeRoomsAfterEnd = await jsonFetch(baseUrl, '/api/rooms');
    assert.equal(activeRoomsAfterEnd.body.rooms.length, 0, 'Ended room removed from list');

    // 6. Video Live Lifecycle + Strict Roles
    const createdLive = await jsonFetch(baseUrl, '/api/live/streams', {
      method: 'POST',
      token: tokenA,
      body: { title: 'Evening Showcase', category: 'Popular' },
    });
    assert.equal(createdLive.status, 201);
    const streamId = createdLive.body.stream.id as string;

    const joinLiveB = await jsonFetch(baseUrl, `/api/live/streams/${streamId}/join`, {
      method: 'POST',
      token: tokenB,
    });
    assert.equal(joinLiveB.status, 200);

    const viewerCamBlocked = await jsonFetch(baseUrl, `/api/live/streams/${streamId}/action`, {
      method: 'POST',
      token: tokenB,
      body: { action: 'toggle_camera' },
    });
    assert.equal(viewerCamBlocked.status, 403, 'Viewer blocked from host camera');

    const reqGuest = await jsonFetch(baseUrl, `/api/live/streams/${streamId}/action`, {
      method: 'POST',
      token: tokenB,
      body: { action: 'request_guest' },
    });
    assert.equal(reqGuest.status, 200);

    const acceptGuest = await jsonFetch(baseUrl, `/api/live/streams/${streamId}/action`, {
      method: 'POST',
      token: tokenA,
      body: { action: 'accept_guest', targetUserId: 'user-b-002', targetUsername: 'ViewerBeta' },
    });
    assert.equal(acceptGuest.status, 200);
    assert.equal(acceptGuest.body.stream.approvedGuests.length, 1);

    const viewerEndLiveBlocked = await jsonFetch(baseUrl, `/api/live/streams/${streamId}/end`, {
      method: 'POST',
      token: tokenB,
    });
    assert.equal(viewerEndLiveBlocked.status, 403, 'Viewer blocked from ending broadcast');

    const leaveLiveB = await jsonFetch(baseUrl, `/api/live/streams/${streamId}/leave`, {
      method: 'POST',
      token: tokenB,
    });
    assert.equal(leaveLiveB.status, 200);

    const hostEndLive = await jsonFetch(baseUrl, `/api/live/streams/${streamId}/end`, {
      method: 'POST',
      token: tokenA,
    });
    assert.equal(hostEndLive.status, 200);
    assert.equal(hostEndLive.body.stream.isLive, false);

    const liveAfterEnd = await jsonFetch(baseUrl, '/api/live/streams');
    assert.equal(liveAfterEnd.body.streams.length, 0, 'Ended broadcast removed from list');

    // 7. Inbox DM + Reply + Edit/Delete Ownership + Real Voice Upload/Playback
    const threadRes = await jsonFetch(baseUrl, '/api/inbox/threads', {
      method: 'POST',
      token: tokenA,
      body: { targetUserId: 'user-b-002', targetName: 'ViewerBeta' },
    });
    assert.equal(threadRes.status, 201);
    const threadId = threadRes.body.thread.id as string;

    const msgRes = await jsonFetch(baseUrl, `/api/inbox/${threadId}/messages`, {
      method: 'POST',
      token: tokenA,
      body: { text: 'Hello ViewerBeta!', kind: 'text' },
    });
    assert.equal(msgRes.status, 201);
    const msgId = msgRes.body.message.id as string;

    const nonSenderEdit = await jsonFetch(baseUrl, `/api/inbox/${threadId}/messages/${msgId}`, {
      method: 'PUT',
      token: tokenB,
      body: { text: 'Tampered' },
    });
    assert.equal(nonSenderEdit.status, 403, 'Non-sender cannot edit message');

    const senderEdit = await jsonFetch(baseUrl, `/api/inbox/${threadId}/messages/${msgId}`, {
      method: 'PUT',
      token: tokenA,
      body: { text: 'Hello ViewerBeta (edited)!' },
    });
    assert.equal(senderEdit.status, 200);
    assert.equal(senderEdit.body.message.edited, true);

    const nonSenderDelete = await jsonFetch(baseUrl, `/api/inbox/${threadId}/messages/${msgId}`, {
      method: 'DELETE',
      token: tokenB,
    });
    assert.equal(nonSenderDelete.status, 403, 'Non-sender cannot delete message');

    const senderDelete = await jsonFetch(baseUrl, `/api/inbox/${threadId}/messages/${msgId}`, {
      method: 'DELETE',
      token: tokenA,
    });
    assert.equal(senderDelete.status, 200);
    assert.equal(senderDelete.body.message.deleted, true);

    const voiceUpload = await jsonFetch(baseUrl, '/api/inbox/voice', {
      method: 'POST',
      token: tokenA,
      body: {
        audioBase64: Buffer.from('WEBM_AUDIO_BYTES').toString('base64'),
        mimeType: 'audio/webm',
        durationSec: 4,
      },
    });
    assert.equal(voiceUpload.status, 201);
    const voiceMedia = await fetch(`${baseUrl}${voiceUpload.body.mediaUrl}`);
    assert.equal(voiceMedia.status, 200, 'Uploaded voice note is playable');

    // 8. Agora Token Endpoint Security & Missing Env Check
    const unauthAgora = await jsonFetch(baseUrl, '/api/agora/token', {
      method: 'POST',
      body: { channelName: 'room_123456', channelType: 'room' },
    });
    assert.equal(unauthAgora.status, 401);

    const viewerPubAgora = await jsonFetch(baseUrl, '/api/agora/token', {
      method: 'POST',
      token: tokenB,
      body: { channelName: 'room_123456', channelType: 'room', requestedRole: 'publisher' },
    });
    assert.equal(viewerPubAgora.status, 403, 'Viewer denied publisher RTC token');

    const hostAgora = await jsonFetch(baseUrl, '/api/agora/token', {
      method: 'POST',
      token: tokenA,
      body: { channelName: 'room_123456', channelType: 'room', requestedRole: 'publisher' },
    });
    assert.equal(hostAgora.status, 503, 'Structured 503 returned when AGORA env keys are unconfigured');

    // 9. Videos Upload & Like
    const postVid = await jsonFetch(baseUrl, '/api/videos', {
      method: 'POST',
      token: tokenA,
      body: { caption: 'First real clip', hashtags: '#VidMateLive', poster: 'https://example.com/p.png' },
    });
    assert.equal(postVid.status, 201);
    const vidId = postVid.body.video.id as string;

    const likeVid = await jsonFetch(baseUrl, `/api/videos/${vidId}/like`, {
      method: 'POST',
      token: tokenB,
    });
    assert.equal(likeVid.status, 200);
    assert.equal(likeVid.body.likes, 1);

    // 10. Live Camera On/Off, Mic Toggle & Front/Rear Flip Controls
    const live2 = await jsonFetch(baseUrl, '/api/live/streams', {
      method: 'POST',
      token: tokenA,
      body: { title: 'Camera Control Stream', category: 'Popular' },
    });
    assert.equal(live2.status, 201);
    const live2Id = live2.body.stream.id as string;
    assert.equal(live2.body.stream.hostCamOn, true);
    assert.equal(live2.body.stream.hostMicOn, true);
    assert.equal(live2.body.stream.cameraFacing, 'user');

    const camOff = await jsonFetch(baseUrl, `/api/live/streams/${live2Id}/action`, {
      method: 'POST',
      token: tokenA,
      body: { action: 'toggle_camera', enabled: false },
    });
    assert.equal(camOff.status, 200);
    assert.equal(camOff.body.stream.hostCamOn, false);

    const camOn = await jsonFetch(baseUrl, `/api/live/streams/${live2Id}/action`, {
      method: 'POST',
      token: tokenA,
      body: { action: 'toggle_camera', enabled: true },
    });
    assert.equal(camOn.status, 200);
    assert.equal(camOn.body.stream.hostCamOn, true);

    const micOff = await jsonFetch(baseUrl, `/api/live/streams/${live2Id}/action`, {
      method: 'POST',
      token: tokenA,
      body: { action: 'toggle_mic', enabled: false },
    });
    assert.equal(micOff.status, 200);
    assert.equal(micOff.body.stream.hostMicOn, false);

    const flipRear = await jsonFetch(baseUrl, `/api/live/streams/${live2Id}/action`, {
      method: 'POST',
      token: tokenA,
      body: { action: 'flip_camera', facing: 'environment' },
    });
    assert.equal(flipRear.status, 200);
    assert.equal(flipRear.body.stream.cameraFacing, 'environment');

    const flipFront = await jsonFetch(baseUrl, `/api/live/streams/${live2Id}/action`, {
      method: 'POST',
      token: tokenA,
      body: { action: 'flip_camera', facing: 'user' },
    });
    assert.equal(flipFront.status, 200);
    assert.equal(flipFront.body.stream.cameraFacing, 'user');

    const viewerFlipBlocked = await jsonFetch(baseUrl, `/api/live/streams/${live2Id}/action`, {
      method: 'POST',
      token: tokenB,
      body: { action: 'flip_camera', facing: 'environment' },
    });
    assert.equal(viewerFlipBlocked.status, 403, 'Viewer blocked from flipping host camera');

    // Guest approved flow for camera, mic & flip
    const sessGuest = await jsonFetch(baseUrl, '/api/auth/session', {
      method: 'POST',
      body: { userId: 'guest-g-003', username: 'GuestGamma', role: 'GUEST', guestApproved: false },
    });
    assert.equal(sessGuest.status, 200);
    const tokenGuest = sessGuest.body.token as string;

    const unapprovedGuestFlip = await jsonFetch(baseUrl, `/api/live/streams/${live2Id}/action`, {
      method: 'POST',
      token: tokenGuest,
      body: { action: 'guest_flip_camera' },
    });
    assert.equal(unapprovedGuestFlip.status, 403, 'Unapproved guest cannot flip camera');

    const approveGuest = await jsonFetch(baseUrl, `/api/live/streams/${live2Id}/action`, {
      method: 'POST',
      token: tokenA,
      body: { action: 'accept_guest', targetUserId: 'guest-g-003', targetUsername: 'GuestGamma' },
    });
    assert.equal(approveGuest.status, 200);

    const guestCamToggle = await jsonFetch(baseUrl, `/api/live/streams/${live2Id}/action`, {
      method: 'POST',
      token: tokenGuest,
      body: { action: 'guest_camera' },
    });
    assert.equal(guestCamToggle.status, 200);
    assert.equal(
      guestCamToggle.body.stream.approvedGuests.find((g: any) => g.userId === 'guest-g-003').camOn,
      false
    );

    const guestFlipAllowed = await jsonFetch(baseUrl, `/api/live/streams/${live2Id}/action`, {
      method: 'POST',
      token: tokenGuest,
      body: { action: 'guest_flip_camera' },
    });
    assert.equal(guestFlipAllowed.status, 200);

    await jsonFetch(baseUrl, `/api/live/streams/${live2Id}/end`, { method: 'POST', token: tokenA });

    // 11. Coin-Based Games & Exclusive 5,000,000 Test Account Balance
    const appWithAuth = createApp({
      verifyFirebaseToken: async (idToken: string) => {
        if (idToken === 'hdr.test-dev.sig') {
          return {
            uid: 'uid-test-dev',
            email: 'appdeveloper2211@gmail.com',
            name: 'App Developer',
          };
        }
        if (idToken === 'hdr.normal-user.sig') {
          return {
            uid: 'uid-normal-user',
            email: 'normaluser@example.com',
            name: 'Normal Player',
          };
        }
        throw new Error('Invalid token');
      },
    });
    const authServer = http.createServer(appWithAuth);
    await new Promise<void>((resolve) => authServer.listen(0, '127.0.0.1', resolve));
    const authBaseUrl = `http://127.0.0.1:${(authServer.address() as AddressInfo).port}`;

    try {
      // Normal account starts at 0 coins and cannot bet without coins
      const normalSess = await jsonFetch(authBaseUrl, '/api/auth/session', {
        method: 'POST',
        body: { firebaseIdToken: 'hdr.normal-user.sig', role: 'VIEWER' },
      });
      assert.equal(normalSess.status, 200);
      assert.equal(normalSess.body.coins, 0, 'Normal account starts with 0 coins');
      assert.equal(normalSess.body.isTestAccount, false);

      const noBalancePlay = await jsonFetch(authBaseUrl, '/api/games/play', {
        method: 'POST',
        token: normalSess.body.token,
        body: { gameId: 'dice', bet: 50, choice: 'high' },
      });
      assert.equal(noBalancePlay.status, 400, 'Betting with 0 coins fails cleanly');

      // Normal account tops up coins and plays all 3 coin-based games
      const topupNormal = await jsonFetch(authBaseUrl, '/api/wallet/topup', {
        method: 'POST',
        token: normalSess.body.token,
        body: { coins: 500, title: 'Starter Package' },
      });
      assert.equal(topupNormal.status, 200);
      assert.equal(topupNormal.body.coins, 500);

      let expectedNormalCoins = 500;
      for (const payload of [
        { gameId: 'dice', bet: 50, choice: 'high' },
        { gameId: 'wheel', bet: 50 },
        { gameId: 'treasure', bet: 50, pickedIndex: 1 },
      ]) {
        const playRes = await jsonFetch(authBaseUrl, '/api/games/play', {
          method: 'POST',
          token: normalSess.body.token,
          body: payload,
        });
        assert.equal(playRes.status, 200);
        expectedNormalCoins = expectedNormalCoins - 50 + playRes.body.round.payout;
        assert.equal(playRes.body.coins, expectedNormalCoins, 'Game payout math updates coins accurately');
      }

      const normalHistory = await jsonFetch(authBaseUrl, '/api/games/history', {
        token: normalSess.body.token,
      });
      assert.equal(normalHistory.status, 200);
      assert.equal(normalHistory.body.rounds.length, 3, 'All 3 game rounds saved to user history');

      // Test developer account ONLY receives 5,000,000 coins
      const testDevSess = await jsonFetch(authBaseUrl, '/api/auth/session', {
        method: 'POST',
        body: { firebaseIdToken: 'hdr.test-dev.sig', role: 'VIEWER' },
      });
      assert.equal(testDevSess.status, 200);
      assert.equal(testDevSess.body.coins, 5_000_000, 'Test account receives 5,000,000 coins');
      assert.equal(testDevSess.body.isTestAccount, true);

      const testDevWallet = await jsonFetch(authBaseUrl, '/api/wallet', {
        token: testDevSess.body.token,
      });
      assert.equal(testDevWallet.status, 200);
      assert.equal(testDevWallet.body.coins, 5_000_000);
      assert.equal(testDevWallet.body.isTestAccount, true);

      const testDevPlay = await jsonFetch(authBaseUrl, '/api/games/play', {
        method: 'POST',
        token: testDevSess.body.token,
        body: { gameId: 'wheel', bet: 1000 },
      });
      assert.equal(testDevPlay.status, 200);
      assert.equal(testDevPlay.body.coins, 5_000_000 - 1000 + testDevPlay.body.round.payout);

      // Re-checking normal user wallet confirms strict account isolation
      const normalWalletCheck = await jsonFetch(authBaseUrl, '/api/wallet', {
        token: normalSess.body.token,
      });
      assert.equal(normalWalletCheck.status, 200);
      assert.equal(normalWalletCheck.body.coins, expectedNormalCoins);
      assert.notEqual(normalWalletCheck.body.coins, 5_000_000);

      // 12. Firebase UID Profile Edit, Media Upload, Persistence on Reload & Sync to Rooms
      const devMediaUpload = await jsonFetch(authBaseUrl, '/api/profile/media', {
        method: 'POST',
        token: testDevSess.body.token,
        body: {
          kind: 'avatar',
          imageBase64: Buffer.from('FAKE_PNG_IMAGE_BYTES').toString('base64'),
          mimeType: 'image/png',
        },
      });
      assert.equal(devMediaUpload.status, 201);
      assert.ok(devMediaUpload.body.url.startsWith('/api/media/profile/'));

      const uploadedImgRes = await fetch(`${authBaseUrl}${devMediaUpload.body.url}`);
      assert.equal(uploadedImgRes.status, 200, 'Uploaded avatar image is served persistently');

      const devProfileUpdate = await jsonFetch(authBaseUrl, '/api/profile/uid-test-dev', {
        method: 'PUT',
        token: testDevSess.body.token,
        body: {
          bio: 'Updated Firebase Creator Bio',
          city: 'Dubai',
          countryCode: 'AE',
          avatar: devMediaUpload.body.url,
          coverId: 'black-golden-luxury',
          customCoverUrl: '',
        },
      });
      assert.equal(devProfileUpdate.status, 200);
      assert.equal(devProfileUpdate.body.profile.bio, 'Updated Firebase Creator Bio');
      assert.equal(devProfileUpdate.body.profile.city, 'Dubai');
      assert.equal(devProfileUpdate.body.profile.avatar, devMediaUpload.body.url);

      // Simulate page reload -> new session with same Firebase UID must NOT overwrite edited bio/avatar
      const devReloadSess = await jsonFetch(authBaseUrl, '/api/auth/session', {
        method: 'POST',
        body: { firebaseIdToken: 'hdr.test-dev.sig', role: 'VIEWER' },
      });
      assert.equal(devReloadSess.status, 200);
      assert.equal(devReloadSess.body.profile.bio, 'Updated Firebase Creator Bio');
      assert.equal(devReloadSess.body.profile.city, 'Dubai');
      assert.equal(devReloadSess.body.profile.avatar, devMediaUpload.body.url);
      assert.equal(devReloadSess.body.coins, testDevPlay.body.coins, 'Test account coins preserved after reload');
    } finally {
      await new Promise<void>((resolve) => authServer.close(() => resolve()));
    }

    // 13. Party Room Audio Permission Promotion, Mute Sync & Seat Demotion
    const audioRoomCreate = await jsonFetch(baseUrl, '/api/rooms', {
      method: 'POST',
      token: tokenA,
      body: { title: 'Audio Seat Verification Room', roomType: 'Party Room', category: 'Party' },
    });
    assert.equal(audioRoomCreate.status, 201);
    const audioRoomId = audioRoomCreate.body.room.id as string;
    const audioChannel = audioRoomCreate.body.room.channelName as string;

    await jsonFetch(baseUrl, `/api/rooms/${audioRoomId}/join`, {
      method: 'POST',
      token: tokenB,
    });

    // Viewer initially blocked from publisher RTC token
    const viewerAudioTokenBlocked = await jsonFetch(baseUrl, '/api/agora/token', {
      method: 'POST',
      token: tokenB,
      body: { channelName: audioChannel, channelType: 'room', resourceId: audioRoomId, requestedRole: 'publisher' },
    });
    assert.equal(viewerAudioTokenBlocked.status, 403, 'Viewer cannot publish room audio before taking a seat');

    // Viewer requests seat -> Host accepts -> Viewer promoted to participant -> publisher auth passes (503 unconfigured, not 403)
    const reqSeat = await jsonFetch(baseUrl, `/api/rooms/${audioRoomId}/control`, {
      method: 'POST',
      token: tokenB,
      body: { action: 'request_seat', seatNumber: 2 },
    });
    assert.equal(reqSeat.status, 200);

    const acceptSeat = await jsonFetch(baseUrl, `/api/rooms/${audioRoomId}/control`, {
      method: 'POST',
      token: tokenA,
      body: { action: 'accept_seat', targetUserId: 'user-b-002', seatNumber: 2 },
    });
    assert.equal(acceptSeat.status, 200);
    assert.equal(acceptSeat.body.room.seats[1].occupantId, 'user-b-002');
    assert.equal(acceptSeat.body.room.seats[1].muted, false);

    const seatedAudioToken = await jsonFetch(baseUrl, '/api/agora/token', {
      method: 'POST',
      token: tokenB,
      body: { channelName: audioChannel, channelType: 'room', resourceId: audioRoomId, requestedRole: 'publisher' },
    });
    assert.equal(seatedAudioToken.status, 503, 'Seated participant authorized for publisher token (only missing AGORA env)');

    // Host mutes seated participant -> muted state propagates
    const hostMute = await jsonFetch(baseUrl, `/api/rooms/${audioRoomId}/control`, {
      method: 'POST',
      token: tokenA,
      body: { action: 'mute_participant', targetUserId: 'user-b-002', muted: true },
    });
    assert.equal(hostMute.status, 200);
    assert.equal(hostMute.body.room.seats[1].muted, true);

    // Speaker unmutes self -> muted becomes false
    const selfUnmute = await jsonFetch(baseUrl, `/api/rooms/${audioRoomId}/control`, {
      method: 'POST',
      token: tokenB,
      body: { action: 'own_mic', muted: false },
    });
    assert.equal(selfUnmute.status, 200);
    assert.equal(selfUnmute.body.room.seats[1].muted, false);

    // Host removes speaker from seat -> speaker demoted back to viewer & publisher token blocked
    const removeSeat = await jsonFetch(baseUrl, `/api/rooms/${audioRoomId}/control`, {
      method: 'POST',
      token: tokenA,
      body: { action: 'remove_from_seat', targetUserId: 'user-b-002' },
    });
    assert.equal(removeSeat.status, 200);
    assert.equal(removeSeat.body.room.seats[1].occupantId, undefined);

    const demotedToken = await jsonFetch(baseUrl, '/api/agora/token', {
      method: 'POST',
      token: tokenB,
      body: { channelName: audioChannel, channelType: 'room', resourceId: audioRoomId, requestedRole: 'publisher' },
    });
    assert.equal(demotedToken.status, 403, 'Removed speaker loses publisher permission');
    await jsonFetch(baseUrl, `/api/rooms/${audioRoomId}/end`, { method: 'POST', token: tokenA });

    // 14. Dedicated Dev/Test Sandbox Isolation Verification
    const sandboxList = await jsonFetch(baseUrl, '/api/dev/sandbox');
    assert.equal(sandboxList.status, 200);
    assert.equal(sandboxList.body.accounts.length, 4, 'Four isolated sandbox test IDs registered');

    const spoofSandbox = await jsonFetch(baseUrl, '/api/auth/session', {
      method: 'POST',
      body: { userId: 'test_host_01', role: 'HOST' },
    });
    assert.equal(spoofSandbox.status, 403, 'Spoofing reserved sandbox ID via normal session is rejected');

    const realUsersList = await jsonFetch(baseUrl, '/api/users', { token: tokenA });
    assert.equal(realUsersList.status, 200);
    assert.ok(
      !realUsersList.body.users.some((u: any) => u.id === 'test_host_01'),
      'Sandbox test IDs excluded from real user search by default'
    );

    const sbSeed = await jsonFetch(baseUrl, '/api/dev/sandbox/seed', { method: 'POST' });
    assert.equal(sbSeed.status, 200);
    assert.equal(sbSeed.body.room.id, 'room_sandbox_party');
    assert.equal(sbSeed.body.stream.id, 'live_sandbox_01');

    const sbHostSess = await jsonFetch(baseUrl, '/api/auth/session', {
      method: 'POST',
      body: { sandboxTestId: 'test_host_01', role: 'HOST' },
    });
    assert.equal(sbHostSess.status, 200);
    assert.equal(sbHostSess.body.isTestSandbox, true);
    assert.equal(sbHostSess.body.userId, 'test_host_01');

    // 15. Security Headers & Negative Input Validation Verification
    const healthRes = await jsonFetch(baseUrl, '/api/health');
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.ok(healthRes.headers.get('permissions-policy')?.includes('camera=(self)'));

    const negTopup = await jsonFetch(baseUrl, '/api/wallet/topup', {
      method: 'POST',
      token: tokenA,
      body: { coins: -500 },
    });
    assert.equal(negTopup.status, 400, 'Negative wallet top-up rejected');

    const badGameBetLow = await jsonFetch(baseUrl, '/api/games/play', {
      method: 'POST',
      token: tokenA,
      body: { gameId: 'dice', bet: 5, choice: 'high' },
    });
    assert.equal(badGameBetLow.status, 400, 'Sub-minimum game bet rejected');

    const badGameBetHigh = await jsonFetch(baseUrl, '/api/games/play', {
      method: 'POST',
      token: tokenA,
      body: { gameId: 'dice', bet: 999999, choice: 'high' },
    });
    assert.equal(badGameBetHigh.status, 400, 'Over-limit game bet rejected');

    const invalidGift = await jsonFetch(baseUrl, '/api/gifts/send', {
      method: 'POST',
      token: tokenA,
      body: { giftId: 'nonexistent-gift', qty: 1 },
    });
    assert.equal(invalidGift.status, 404, 'Unknown gift ID rejected');

    console.log('ALL BACKEND & SECURITY INTEGRATION TESTS PASSED (100%).');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
