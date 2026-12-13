# Griha CRM: Phase 2 changes

## Delete these old files (they moved to new paths)
- app/(store)/index.tsx           -> now app/(store)/dashboard.tsx
- app/(store)/inventory.tsx       -> now app/(store)/inventory/index.tsx
- app/(admin)/index.tsx           -> now app/(admin)/stores/index.tsx
- app/(admin)/stores/[id].tsx     -> now app/(admin)/stores/[id]/index.tsx
- app/(admin)/transfers/          -> now app/(admin)/approvals/

## Changed files (replace whole file)
- app/(store)/_layout.tsx         Tabs: dashboard, inventory, transfers
- app/(admin)/_layout.tsx         plain stack (sign-out moved to the stores screen)
- src/lib/routing.ts              signed-in users land on /stores (superadmin) or /dashboard (store)
- tests/routing.test.ts           updated to the new addresses

## New files
- src/lib/inventory.ts            types and helpers (quantities, filters, labels)
- tests/inventory.test.ts         unit tests for the helpers
- src/components/Chips.tsx
- src/components/StockList.tsx
- src/components/ItemStockScreen.tsx
- src/components/TransferList.tsx
- src/components/TransferDetail.tsx
- src/components/NewTransferForm.tsx
- app/(store)/dashboard.tsx
- app/(store)/inventory/_layout.tsx, index.tsx, [itemId].tsx
- app/(store)/transfers/_layout.tsx, index.tsx, new.tsx, [id].tsx
- app/(admin)/stores/index.tsx    (replaces the old admin home)
- app/(admin)/stores/[id]/index.tsx
- app/(admin)/stores/[id]/stock/index.tsx, [itemId].tsx
- app/(admin)/items/index.tsx, new.tsx, [id].tsx
- app/(admin)/categories.tsx
- app/(admin)/approvals/index.tsx, [id].tsx

## Unchanged from Phase 1
Login, change password, staff, profile, guards, API client, auth, UI components, theme.

## Also needed on the API (already included in griha-api)
GET /api/stores/directory  (any signed-in user: active store names and codes)
