# Griha Pravesh CRM (Expo app)

One Expo codebase for the web (`admin.grihapravesh.site`), Android and iOS. It talks to the Griha Pravesh API (`griha-api`).

## Who sees what

| Role | Lands on | Can do |
|---|---|---|
| Superadmin | All stores | Create stores, turn GST on or off per store, activate or deactivate stores, add store managers and associates to any store |
| Store manager | Their store | See store details, add associates, activate or deactivate associates, reset their passwords |
| Associate | Their store | See store details and the store tabs |

Staff with a temporary password are sent to "Set a new password" before anything else.

## Screens

Store staff (manager and associate):
- `/dashboard`: store details, GST status, low-stock count
- `/inventory`: stock for the store, search and "low stock only" filter. Tap an item for its history
- `/inventory/[itemId]`: quantity, sale price, adjustments (managers), low-stock alert level (managers), history
- `/transfers`: transfers involving the store. Managers see "Request a transfer"
- `/transfers/new`: pick a destination store and quantities
- `/transfers/[id]`: transfer detail. The requesting manager can cancel while pending
- `/sales`: today's sales, invoices (active and cancelled), New sale, Customers, Approval requests
- `/sales/new`: point of sale. Pick items, quantities and discounts, choose a customer or walk-in, choose payment mode. Short of stock? Send to admin for approval
- `/sales/[id]`: invoice detail. Managers can cancel an invoice, which returns stock and reverses any amount due
- `/sales/requests`: sales sent for approval, with their decisions. Withdraw while pending
- `/customers`, `/customers/new`, `/customers/[id]`: customer list, add a customer, cash and credit purchases, balance history, receive payments
- `/purchases`: purchases received. Managers record new ones at `/purchases/new`
- `/purchases/requests`: managers ask for stock and mark requests as received
- `/staff` (managers only), `/profile`

Superadmin:
- `/stores`: all stores, with links to items, categories and approvals
- `/stores/new`, `/stores/[id]`: store details, GST, staff
- `/stores/[id]/stock` and `/stores/[id]/stock/[itemId]`: a store's stock, adjustments and history
- `/items`, `/items/new`, `/items/[id]`: item catalogue. New items include opening stock per store
- `/categories`: add and show or hide categories
- `/approvals` and `/approvals/[id]`: approve or reject transfers. Approving moves stock
- `/sale-approvals` and `/sale-approvals/[id]`: approve or reject sales that need more stock than the store has
- `/overview`: sales and low-stock figures for every store
- Each store page also has Sales settings: price basis (GST included or added), maximum discount, and invoice prefix

Route addresses are kept distinct on purpose. Expo Router ignores folder groups in URLs, so two screens with the same address would clash.

## Setup

```bash
npm install
cp .env.example .env          # set EXPO_PUBLIC_API_URL to your API address
npx expo start                # press w for web, or scan the QR code with Expo Go
```

The API must be running (see the `griha-api` project). It must list this app's address in `CORS_ORIGINS` for the web build.

## Checks

```bash
npm run typecheck             # TypeScript
npm test                      # routing, quantity and stock rules
npm run export:web            # builds the web app into dist/ and confirms it bundles
npx expo-doctor              # dependency and config health (needs internet)
```

## Building for release

Use EAS (Expo's cloud build service):

```bash
npx eas-cli@latest build --platform android --profile production
npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest deploy   # web hosting
```

`eas.json` and app store credentials are set up when you first run `eas build:configure`.

## Notes

- Tokens are kept in the device keychain (Android and iOS) and in `localStorage` on the web.
- Signing out clears the device session only. Staff accounts are ended by an admin deactivating them, which takes effect on their next request.
- The navbar button on the public website links to `https://admin.grihapravesh.site/login`.
