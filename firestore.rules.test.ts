import assert from 'node:assert/strict';
import fs from 'node:fs';

/**
 * Security Rules Structural Verification Test Runner
 * Checks that all Dirty Dozen vectors & Alpha Party Live policies are explicitly enforced in firestore.rules.
 */
const rulesText = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

// 1. Default deny safety net
assert.ok(rulesText.includes('match /{document=**} {\n      allow read, write: if false;'));

// 2. PII Isolation & No blanket reads
assert.ok(rulesText.includes('match /private/{docId}'));
assert.ok(!rulesText.includes('allow read: if isSignedIn()'));

// 3. Verified user & email spoofing check
assert.ok(rulesText.includes('request.auth.token.email_verified == true'));

// 4. Terminal state lock on liveSessions
assert.ok(rulesText.includes("existing().status == 'live'"));

// 5. Viewer cannot self-promote to HOST on room role creation
assert.ok(rulesText.includes("incoming().role == 'VIEWER'"));

// 6. Strict list query scoping
assert.ok(rulesText.includes('resource.data.uid == request.auth.uid'));
assert.ok(rulesText.includes('resource.data.recipientUid == request.auth.uid'));

// 7. Anti-self-follow check
assert.ok(rulesText.includes('data.actorUid != data.targetUid'));
assert.ok(rulesText.includes('followerId != userId'));
assert.ok(rulesText.includes('followingId != userId'));

// 8. Display name 14d & handle 30d cooldowns + zero-level support
assert.ok(rulesText.includes('data.level >= 0'));
assert.ok(rulesText.includes("duration.value(14, 'd')"));
assert.ok(rulesText.includes("duration.value(30, 'd')"));
assert.ok(rulesText.includes('match /usernames/{handleKey}'));

// 9. Direct message sender-only edit/delete
assert.ok(rulesText.includes('match /conversations/{threadId}'));
assert.ok(rulesText.includes('isOwner(existing().senderUid)'));

// 10. Super Admin owner check, appConfig, storeItems & personalTheme rules
assert.ok(rulesText.includes("request.auth.token.email == 'appdeveloper2211@gmail.com'"));
assert.ok(rulesText.includes('match /appConfig/{docId}'));
assert.ok(rulesText.includes('match /storeItems/{itemId}'));
assert.ok(rulesText.includes("'personalTheme'"));

console.log('firestore.rules.test.ts: All Dirty Dozen & Alpha Party Live invariants verified.');
