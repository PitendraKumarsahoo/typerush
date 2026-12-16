# TYPE RUSH — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. A `users/{userId}` profile document may only be created, read, or updated by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. PII (`email`) and private settings live strictly in `users/{userId}/private/account`, isolated from public profiles and leaderboard records.
3. Every `users/{userId}/races/{raceId}` document belongs strictly to `userId == request.auth.uid`, requires server-verified `createdAt == request.time`, bounded `netWpm <= 320` and `accuracy <= 100`, and is immutable once created (`allow update, delete: if false` except cleanup on account deletion).
4. `users/{userId}/dailyChallenges/{dateKey}` enforces `dateKey` pattern `^[0-9]{4}-[0-9]{2}-[0-9]{2}$`, `userId == request.auth.uid`, and `updatedAt == request.time`.
5. `leaderboard/{userId}` stores zero PII, requires `isPublic == true`, `uid == request.auth.uid`, `bestWpm >= 0 && bestWpm <= 320`, `avgAccuracy >= 0 && avgAccuracy <= 100`, and `updatedAt == request.time`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Profile Read**: `GET /users/userA` with `auth == null`.
2. **Cross-User Profile Write**: `WRITE /users/userB` while signed in as `userA`.
3. **Ghost Field Shadow Create on Profile**: `CREATE /users/userA` including undeclared `"isAdmin": true`.
4. **UID Spoofing on Profile**: `CREATE /users/userA` with `uid: "userB"`.
5. **Unbounded Array Injection**: `CREATE /users/userA` with `ownedVehicleIds` length 50 (> 24).
6. **Client Timestamp Forgery**: `CREATE /users/userA/races/r1` with `createdAt` not equal to `request.time`.
7. **Unverified Email Write**: `CREATE /users/userA` with `email_verified: false`.
8. **Invalid Document ID Poisoning**: `CREATE /users/userA/races/invalid$$id!!` failing `^[a-zA-Z0-9_\-]+$`.
9. **Race Result Tampering (Update)**: `UPDATE /users/userA/races/r1` changing `netWpm` after creation.
10. **Impossible Speed Injection**: `CREATE /users/userA/races/r1` with `netWpm: 9999`.
11. **PII Leak Attempt**: `GET /users/userB/private/account` signed in as `userA`.
12. **Leaderboard Hijack**: `UPDATE /leaderboard/userB` signed in as `userA`.
