/**
 * Security Rules Specification Verification (Dirty Dozen Test Matrix)
 * Targets rules defined in firestore.rules against firebase-blueprint.json.
 * Every payload below violates identity, integrity, bounds, or immutability invariants
 * and must evaluate to PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01-unauthenticated-profile-read',
    operation: 'get',
    path: '/users/userA',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02-cross-user-profile-write',
    operation: 'update',
    path: '/users/userB',
    auth: { uid: 'userA', email_verified: true },
    payload: { coins: 99999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03-ghost-field-shadow-create',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { uid: 'userA', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04-uid-spoofing',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { uid: 'userB', displayName: 'Spoofer' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05-unbounded-vehicle-array',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownedVehicleIds: Array.from({ length: 40 }, (_, i) => `v_${i}`) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06-client-timestamp-forgery',
    operation: 'create',
    path: '/users/userA/races/race_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { id: 'race_1', userId: 'userA', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07-unverified-email-write',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: false },
    payload: { uid: 'userA', displayName: 'Unverified' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08-invalid-document-id-poisoning',
    operation: 'create',
    path: '/users/userA/races/bad$$id!!',
    auth: { uid: 'userA', email_verified: true },
    payload: { id: 'bad$$id!!', userId: 'userA' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09-immutable-race-tamper',
    operation: 'update',
    path: '/users/userA/races/race_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { netWpm: 250, outcome: 'win' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10-impossible-wpm-injection',
    operation: 'create',
    path: '/users/userA/races/race_2',
    auth: { uid: 'userA', email_verified: true },
    payload: { id: 'race_2', userId: 'userA', netWpm: 9999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11-pii-cross-user-read',
    operation: 'get',
    path: '/users/userB/private/account',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12-leaderboard-hijack',
    operation: 'update',
    path: '/leaderboard/userB',
    auth: { uid: 'userA', email_verified: true },
    payload: { bestWpm: 300 },
    expected: 'PERMISSION_DENIED',
  },
];
