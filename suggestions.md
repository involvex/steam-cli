# Feature Suggestions for Steam-Cli

A prioritized list of features, fixes, and improvements organized by area.

---

## Critical Fixes

- [ ] **Fix unread count bug** — `index.ts:175` has `|| 0 + 1` which always evaluates to `1`. Should be `(count || 0) + 1`.
- [ ] **Fix logger log level** — `logger.ts:60` hardcodes `'debug'`, ignoring the `LOG_LEVEL` env var.
- [ ] **Mark conversation as read** — `ChatManager.markAsRead()` exists but is never called when opening a conversation.

---

## High Priority — Core Experience

### Chat Improvements

- [ ] **Load chat history on open** — Use `steam-user`'s `chat` property (`SteamChatRoomClient`) to fetch message history when opening a conversation. Currently conversations start empty every session.
- [ ] **Show typing indicator** — Backend tracks typing state (`ChatManager.setTyping()`) but the chat screen never displays "Friend is typing..."
- [ ] **Persist conversations to disk** — Save chat history to `.steam-chat/` folder so conversations survive restarts.
- [ ] **Mark messages as read** — When viewing a conversation, automatically clear unread count.
- [ ] **Unread message badges** — Show `(3)` next to friend names in the friends list when they have unread messages.

### Friends List

- [ ] **Friend search** — Press `/` to filter friends by name. `FriendsManager.searchFriends()` exists but the UI doesn't use it.
- [ ] **Sort by status** — Online friends at top, offline at bottom. `FriendsManager.sortFriends()` exists but the UI doesn't use it.
- [ ] **Friend request management** — Accept/decline incoming friend requests. `EFriendRelationship.RequestRecipient` is defined but never handled.
- [ ] **Currently playing** — Show what game each friend is playing in the friends list (available via `user` events).

---

## Medium Priority — Feature Expansion

### Friend Actions

- [ ] **Block/unblock users** — `steam-user` has `blockUser()`/`unblockUser()`. Add to friend context menu.
- [ ] **Set friend nicknames** — `steam-user` has `setNickname()`/`getNicknames()`. Add rename option.
- [ ] **View friend profile** — Show Steam ID, persona state, currently playing, avatar URL, profile link.
- [ ] **Remove friend** — `FriendsManager.removeFriend()` exists but has no UI trigger.
- [ ] **Add friend by Steam ID** — `FriendsManager.addFriend()` exists but has no UI trigger.

### Settings

- [ ] **Theme switching** — Three themes exist (`default`, `light`, `dark`) but the settings UI is read-only. Make it interactive.
- [ ] **Refresh interval config** — Let users change the auto-refresh interval (currently hardcoded to 30s).
- [ ] **Log level config** — Change `LOG_LEVEL` from the settings UI without editing `.env`.

### Game Features

- [ ] **Game library** — `steam-user` has `getOwnedApps()`. Show a library screen with owned games.
- [ ] **Set "Playing" status** — `steam-user` has `gamesPlayed()`. Let users report what they're playing.
- [ ] **Player count** — `steam-user` has `getPlayerCount(appid)`. Show current players for a game.
- [ ] **Game news** — Fetch game news via Steam WebAPI (`ISteamNews`).

---

## Lower Priority — Polish & UX

### UI Improvements

- [ ] **Split-pane layout** — Conversation list on left, chat on right (like the official Steam client).
- [ ] **Toast notifications** — Pop-up notifications for friend online/offline, new messages, etc.
- [ ] **Connection status bar** — Persistent indicator showing connected/disconnected/reconnecting state.
- [ ] **Your own status** — Show your persona name and online status in the header.
- [ ] **Wallet balance** — `steam-user` exposes `wallet` property. Show balance in status bar.
- [ ] **Better timestamps** — Show date for messages not from today, relative time for recent messages.
- [ ] **Message context menu** — Copy, reply, react to messages.
- [ ] **Responsive layout** — Better handling of small terminals and window resizing.

### Keyboard Shortcuts

- [ ] `g` — Group chat screen
- [ ] `/` — Search friends list
- [ ] `n` — New message / add friend
- [ ] `b` — Block user (while viewing friend)
- [ ] `i` — View friend info/profile
- [ ] `r` — Refresh friends list manually
- [ ] Number keys `1-9` — Quick-switch to recent conversations

---

## Technical Improvements

### Code Quality

- [ ] **Add tests** — `bun test` currently echoes "Tests not configured yet". Add unit tests for managers, validators, and state.
- [ ] **Remove dead code** — `validators.ts` functions, unused type interfaces (`ScreenConfig`, `WidgetStyle`, `LayoutConfig`, `BlessedWidget`, `AppEvent`), unused constants (`ERROR_MESSAGES.AUTH_FAILED`, `SUCCESS_MESSAGES.LOGIN_SUCCESS`, etc.).
- [ ] **Fix state sync** — `ChatManager.conversations` and `AppStateManager.chat.conversations` are two separate stores that aren't synced.
- [ ] **Replace custom EventEmitter** — `UIManager` re-implements EventEmitter poorly. Use Node.js `EventEmitter` or a typed event system.
- [ ] **Type safety** — Remove the `SteamUserClient` manual interface in `client.ts`, use `SteamUser` directly with proper types.

### Architecture

- [ ] **Token expiration check** — Decode the JWT refresh token to check expiration before attempting login, instead of relying on failure.
- [ ] **Reconnection logic** — Add explicit reconnection with backoff beyond steam-user's built-in `autoRelogin`.
- [ ] **Log rotation** — Rotate `steam-cli.log` to prevent unbounded growth.
- [ ] **Screen lifecycle fix** — The create-destroy-recreate pattern in `switchToScreen()` causes flickering. Cache and reuse screens.
- [ ] **Migrate to modern chat API** — Replace deprecated `friendMessage`/`friendTyping` events with `SteamChatRoomClient`.
- [ ] **Config file** — Support a `config.toml` or `config.json` instead of just `.env`.

---

## Steam API Features Available But Unused

These are methods and events exposed by `steam-user` that we're not using:

| Feature             | Method/Event                                 | What It Does               |
| ------------------- | -------------------------------------------- | -------------------------- |
| Game library        | `getOwnedApps()`                             | Get your full game list    |
| Playing status      | `gamesPlayed(apps)`                          | Report what you're playing |
| Player count        | `getPlayerCount(appid)`                      | Current players for a game |
| Server browser      | `serverQuery()` / `getServerList()`          | Find game servers          |
| Privacy settings    | `getPrivacySettings()`                       | Read profile privacy       |
| Steam Guard         | `getSteamGuardDetails()`                     | Check 2FA status           |
| Block users         | `blockUser()` / `unblockUser()`              | Block/unblock players      |
| Friend groups       | `createFriendsGroup()`                       | Create friend tags         |
| Nicknames           | `setNickname()` / `getNicknames()`           | Nickname friends           |
| Trade URL           | `getTradeURL()` / `changeTradeURL()`         | Trade URL management       |
| Emoticons           | `getEmoticonList()`                          | Your owned emoticons       |
| Profile items       | `getOwnedProfileItems()`                     | Backgrounds, avatar frames |
| Group invites       | `inviteToGroup()` / `respondToGroupInvite()` | Group management           |
| Friend invites      | `createQuickInviteLink()`                    | Generate invite links      |
| Rich presence       | `uploadRichPresence()`                       | Set game rich presence     |
| Badge level         | `getGameBadgeLevel()`                        | Your Steam level           |
| Friends that play   | `getFriendsThatPlay(appid)`                  | Who owns a game            |
| Product info        | `getProductInfo()`                           | App/package metadata       |
| Wallet              | `wallet` property                            | Balance and currency       |
| Vac bans            | `vacBans` event                              | VAC ban information        |
| Account limitations | `accountLimitations` event                   | Limited account status     |
| Licenses            | `licenses` event                             | Owned packages             |
| Gifts               | `gifts` event                                | Unredeemed gifts           |
| Web session         | `webLogOn()` / `webSession` event            | Community cookies          |
| Modern chat         | `chat` property (`SteamChatRoomClient`)      | Rooms, history, reactions  |

---

## Roadmap Suggestion

**Phase 1 — Polish** (current features working perfectly)

1. Fix the 3 critical bugs
2. Load chat history on open
3. Show typing indicator
4. Unread message badges in friends list

**Phase 2 — Friends** (become a usable friends client)

1. Friend search and sort
2. Friend request management
3. Block/unblock users
4. Currently playing display
5. View friend profile

**Phase 3 — Chat** (become a usable chat client)

1. Persist conversations to disk
2. Modern chat API migration
3. Message context menu (copy, reply)
4. Emoji/emoticon support

**Phase 4 — Features** (become a real Steam client)

1. Game library screen
2. Set "Playing" status
3. Group chat support
4. Settings screen (theme switching, config)
5. Trade URL management

**Phase 5 — Polish** (production quality)

1. Split-pane layout
2. Toast notifications
3. Tests
4. Log rotation
5. Responsive layout
