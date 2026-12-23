# Sono Party Live — Security Specification & Dirty Dozen Payload Spec

## 1. Core Data Invariants
1. **Identity & Role Integrity**: No user may set `vipLevel > 1`, `verified: true`, or `role: 'HOST'` on another creator's stream or room. Document owner IDs (`uid`, `authorUid`, `hostUid`, `reporterUid`) are immutable after creation.
2. **PII Isolation**: Private user records (`users/{userId}/private/*`), wallets (`wallets/{userId}`), coin transactions (`coinTransactions/{txId}`), and notifications (`notifications/{notifId}`) are readable only by their owner or verified admin.
3. **Room vs Video Live Separation**: Party Rooms (`rooms/{roomId}`) and Video Live Sessions (`liveSessions/{sessionId}`) reside in separate collections with independent role subcollections (`rooms/{roomId}/roles` vs `liveSessions/{sessionId}/viewers`).
4. **Master Gate & Terminal State Lock**: Subcollection updates check parent document existence/ownership via `get()`. Once `liveSessions/{sessionId}.status == 'ended'` or `rooms/{roomId}.status == 'closed'`, non-admin updates are rejected.
5. **Temporal & Volumetric Integrity**: All `createdAt`/`updatedAt` timestamps must equal `request.time`, and every string field and document ID has strict length bounds and character regex validation.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Viewer Privilege Escalation (`rooms/{roomId}/roles/{uid}`)**: A normal listener writes `{ role: "HOST", canManageSeats: true }` into their own role doc -> **DENIED** (only Room Host may assign roles).
2. **Ghost Field Shadow Update (`users/{uid}`)**: User updates profile including `{ verified: true, vipLevel: 99 }` -> **DENIED** by `affectedKeys().hasOnly(...)` + `isValidUserPublic`.
3. **Email Spoofing (`users/{uid}/private/info`)**: Caller with unverified email matching admin (`email_verified: false`) attempts read/write -> **DENIED** by `isVerifiedUser()` and `email_verified == true`.
4. **Cross-Owner Stream Hijack (`liveSessions/{sessionId}`)**: Viewer attempts `end_live` (`status: "ended"`) on another host's stream -> **DENIED** (`existing().hostUid == request.auth.uid`).
5. **Reopening Ended Stream (`liveSessions/{sessionId}`)**: Host attempts to mutate a session whose `status` is already `'ended'` -> **DENIED** by Terminal State Lock.
6. **ID Poisoning (`rooms/{1500_char_id}`)**: Oversized or special-character document ID -> **DENIED** by `isValidId()`.
7. **Timestamp Forgery (`videos/{id}`)**: Payload passes backdated client timestamp `createdAt: "2020-01-01T00:00:00Z"` -> **DENIED** (`incoming().createdAt == request.time`).
8. **Orphaned Subcollection Write (`rooms/nonexistent/messages/{id}`)**: Chat write targeting non-existent room -> **DENIED** by Master Gate `get(/databases/.../rooms/$(roomId))`.
9. **PII Blanket Read (`users/{otherUid}/private/info`)**: Authenticated user reads another user's private info -> **DENIED** (`isOwner(userId)`).
10. **Wallet Self-Minting (`wallets/{uid}`)**: User writes `{ coins: 99999999 }` directly -> **DENIED** (clients cannot arbitrarily inflate balance beyond valid transitions or server ledger).
11. **Value Poisoning (`reports/{id}`)**: User submits oversized 10KB `reason` string -> **DENIED** by `.size() <= 300`.
12. **Unscoped Query Scraping (`coinTransactions`)**: Non-owner queries `coinTransactions` without scoping to `uid == request.auth.uid` -> **DENIED** by `allow list: if isOwner(resource.data.uid)`.
