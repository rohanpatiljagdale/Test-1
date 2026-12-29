# Security Specification — Crumb Ledger

## Data Invariants
1. Every document under `/bakeries/{ownerId}` and its subcollections (`categories`, `transactions`, `recurring`) belongs strictly to the authenticated, email-verified user whose `request.auth.uid == ownerId`.
2. `ownerId` inside every document must equal both `request.auth.uid` and the `{ownerId}` path variable, and is immutable on update.
3. All document IDs (`ownerId`, `categoryId`, `transactionId`, `recurringId`) must match `^[a-zA-Z0-9_\-]+$` with length 1..128.
4. `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` must equal `request.time` on both create and update.
5. `amountCents` on transactions and recurring items must be an integer between `1` and `1000000000`. `monthlyBudgetCents` and `monthlyGoalCents` must be integers between `0` and `1000000000`.
6. Every transaction and recurring item created must reference a category document that exists (or is created in the same atomic batch via `existsAfter`) under `/bakeries/{ownerId}/categories/{categoryId}`.
7. Shadow fields (extra keys outside the blueprint schema) are rejected on both create and update.
8. List queries are restricted to `isOwner(ownerId) && resource.data.ownerId == request.auth.uid`.

## Relationship Mapping (Master Source of Truth)
- Master entity: `/bakeries/{ownerId}` (keyed by Firebase Auth UID).
- Subcollections:
  - `/bakeries/{ownerId}/categories/{categoryId}` — owned by parent `{ownerId}`.
  - `/bakeries/{ownerId}/transactions/{transactionId}` — owned by parent `{ownerId}`, references a category in the same bakery.
  - `/bakeries/{ownerId}/recurring/{recurringId}` — owned by parent `{ownerId}`, references a category in the same bakery.

## The "Dirty Dozen" Payloads (All Must Return `PERMISSION_DENIED`)
1. **Cross-tenant read**: User B attempts `get /bakeries/userA/transactions/tx1`.
2. **Cross-tenant list**: User B attempts `list /bakeries/userA/transactions`.
3. **Unauthenticated write**: Signed-out request attempts `create /bakeries/userA/transactions/tx1`.
4. **Unverified email write**: Signed-in user with `email_verified: false` attempts `create /bakeries/userA`.
5. **Identity spoofing**: User A attempts `create /bakeries/userA/transactions/tx1` with `ownerId: "userB"`.
6. **Shadow field injection**: User A attempts `create /bakeries/userA/transactions/tx1` with extra field `isAdmin: true`.
7. **ID poisoning**: User A attempts `create /bakeries/userA/transactions/<150-char-invalid-id$!>`.
8. **Negative amount poisoning**: User A attempts `create /bakeries/userA/transactions/tx1` with `amountCents: -500`.
9. **Client timestamp forgery**: User A attempts `create /bakeries/userA/transactions/tx1` with client `createdAt` instead of `request.time`.
10. **Immutable field mutation**: User A attempts `update /bakeries/userA/transactions/tx1` modifying `ownerId` or `createdAt`.
11. **Type poisoning on update**: User A attempts `update /bakeries/userA/transactions/tx1` setting `amountCents: "lots"`.
12. **Orphan category reference**: User A attempts `create /bakeries/userA/transactions/tx1` referencing non-existent `categoryId: "ghost_cat"`.
