/**
 * Security Rules Test Suite Specification — Crumb Ledger
 *
 * Documents the 12 "Dirty Dozen" adversarial payloads and expected denials
 * against DRAFT_firestore.rules / firestore.rules.
 *
 * Run with @firebase/rules-unit-testing against the Firestore emulator.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Cross-tenant read',
    operation: 'get',
    path: '/bakeries/userA/transactions/tx1',
    auth: { uid: 'userB', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-tenant list',
    operation: 'list',
    path: '/bakeries/userA/transactions',
    auth: { uid: 'userB', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unauthenticated write',
    operation: 'create',
    path: '/bakeries/userA/transactions/tx1',
    auth: null,
    payload: { ownerId: 'userA', type: 'income', amountCents: 1200 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified email write',
    operation: 'create',
    path: '/bakeries/userA',
    auth: { uid: 'userA', emailVerified: false },
    payload: { ownerId: 'userA', name: 'Test Bakery', currency: 'USD', monthlyGoalCents: 500000, hasSeeded: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Identity spoofing',
    operation: 'create',
    path: '/bakeries/userA/transactions/tx1',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userB', type: 'income', amountCents: 1500 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Shadow field injection',
    operation: 'create',
    path: '/bakeries/userA/transactions/tx1',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userA', type: 'income', amountCents: 1500, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'ID poisoning',
    operation: 'create',
    path: `/bakeries/userA/transactions/${'x'.repeat(150)}$!`,
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userA', type: 'expense', amountCents: 500 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Negative amount poisoning',
    operation: 'create',
    path: '/bakeries/userA/transactions/tx1',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userA', type: 'expense', amountCents: -500 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client timestamp forgery',
    operation: 'create',
    path: '/bakeries/userA/transactions/tx1',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userA', type: 'income', amountCents: 500, createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable field mutation',
    operation: 'update',
    path: '/bakeries/userA/transactions/tx1',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Type poisoning on update',
    operation: 'update',
    path: '/bakeries/userA/transactions/tx1',
    auth: { uid: 'userA', emailVerified: true },
    payload: { amountCents: 'lots' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Orphan category reference',
    operation: 'create',
    path: '/bakeries/userA/transactions/tx1',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userA', type: 'expense', categoryId: 'ghost_cat', amountCents: 500 },
    expected: 'PERMISSION_DENIED',
  },
];
