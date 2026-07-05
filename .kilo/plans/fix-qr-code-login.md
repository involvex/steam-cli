# Fix QR Code Login

## Problem
QR code never generates — the login screen is stuck showing "QR Code will appear here" / "Connecting to Steam..." forever.

## Root Cause
`SteamClient.loginWithQR()` performs anonymous login instead of actual QR code authentication. The `steam-session` library (already a transitive dependency via `steam-user`) provides `LoginSession.startWithQR()` which returns a `qrChallengeUrl`, but it's never used. `qrcode-terminal` is installed but never imported.

## Plan

### Step 1: Rewrite `src/steam/client.ts` — `loginWithQR()`
- Import `LoginSession` and `EAuthTokenPlatformType` from `steam-session`
- Replace the anonymous login stub with:
  1. Create `new LoginSession(EAuthTokenPlatformType.SteamClient)`
  2. Call `session.startWithQR()` to get `qrChallengeUrl`
  3. Emit a new `qrChallengeUrl` event with the URL
  4. Listen for `session.on('authenticated', ...)` to get `session.refreshToken`
  5. Emit `refreshToken` event, then call `this.client.logOn({ refreshToken })` to connect steam-user
  6. Listen for `session.on('error', ...)` and `session.on('timeout', ...)` to handle failures
- Store the `LoginSession` instance as a private property for cleanup
- Add a `destroy()` method to cancel pending login sessions

### Step 2: Update event chain to forward `qrChallengeUrl`

**`src/steam/auth.ts`** — `SteamAuthManager`:
- Add handler for `steamClient.on('qrChallengeUrl', ...)` in `setupAuthHandlers()`
- Forward it: `this.emit('qrChallengeUrl', url)`

**`src/steam/events.ts`** — `SteamEventManager`:
- Forward `authManager.on('qrChallengeUrl', ...)` → `this.emit('qrChallengeUrl', url)`

### Step 3: Handle `qrChallengeUrl` in `src/index.ts`
- In `setupEventHandlers()`, add:
  ```
  this.eventManager.on('qrChallengeUrl', (url: string) => { ... })
  ```
- Inside the handler:
  1. Import `qrcode-terminal` (using `import * as QRCode from 'qrcode-terminal'`)
  2. Generate QR string via callback: `QRCode.generate(url, { small: true }, (qr) => { ... })`
  3. Call `this.getLoginScreen().showQRCode(qr)` to display it in the UI

### Step 4: Adjust `src/ui/screens/login-screen.ts` — QR box size
- Increase `qrCodeBox` dimensions from `width: 30, height: 10` to `width: 40, height: 15` to accommodate terminal QR code output
- Use `tags: true` and `wrap: true` on the QR box so the block-character QR renders properly

### Step 5: Add `steam-session` as a direct dependency
- Run `bun add steam-session` to make it a direct dependency (currently only transitive via `steam-user`)

## Files Modified
1. `src/steam/client.ts` — Core QR login implementation using `steam-session`
2. `src/steam/auth.ts` — Forward `qrChallengeUrl` event
3. `src/steam/events.ts` — Forward `qrChallengeUrl` event
4. `src/index.ts` — Handle `qrChallengeUrl`, generate QR with `qrcode-terminal`, display in UI
5. `src/ui/screens/login-screen.ts` — Adjust QR box dimensions
6. `package.json` — `steam-session` added as direct dependency

## Verification
1. `bun run typecheck` — No TypeScript errors
2. `bun run lint:fix` — No lint errors
3. `bun run start` — QR code appears in login screen and is scannable by Steam mobile app
