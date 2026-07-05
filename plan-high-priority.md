# High Priority Features — Implementation Plan

## Overview

| #   | Feature                   | Effort | Files to Change                                                  |
| --- | ------------------------- | ------ | ---------------------------------------------------------------- |
| 1   | Chat history loading      | Medium | `chat.ts`, `chat-screen.ts`, `index.ts`, new persistence         |
| 2   | Typing indicator display  | Low    | `chat-screen.ts`, `index.ts`                                     |
| 3   | Unread badges             | Low    | `index.ts`, `friends-screen.ts`                                  |
| 4   | Friend search/sort        | Medium | `friends.ts`, `friends-screen.ts`, `index.ts`, `store.ts`        |
| 5   | Friend request management | Medium | `friends.ts`, `friends-screen.ts`, `index.ts`, new request state |

---

## Feature 1: Chat History Loading

### Problem

- Conversations start empty every session — no message history from Steam
- `ChatManager` only holds messages from current session in memory
- No persistence — all messages lost on restart

### Approach

1. **Load history on conversation open** — Fetch recent messages from steam-user when switching to chat screen
2. **Persist to disk** — Save conversations to `~/.steam-cli/conversations/` as JSON files
3. **Merge loaded + live** — On conversation open, load from disk first, then request recent from Steam, merge deduping by timestamp

### API Investigation

- `steam-user` exposes a `chat` property (SteamChatRoomClient) with `getChatHistory()` or similar method for fetching historical messages
- Need to verify exact API — likely `chat.getMessageHistory(steamId)` or `chat.getFriendChatHistory(steamId)`
- If steam-user doesn't expose history API directly, fall back to Steam WebAPI (`ISteamUserMessage/GetMessages/`)

### Files to Change

**`src/steam/chat.ts`**

- Add `loadHistory(steamId: string): Promise<SteamMessage[]>` method
- Check if steam-user's `chat` property has a history method
- If not available, make HTTP call to Steam WebAPI for chat history
- Add `conversationsDir` path for file persistence
- Add `saveConversation(steamId)` / `loadConversation(steamId)` methods for disk I/O
- Modify `getConversation()` to first try in-memory, then disk
- Modify `handleIncomingMessage()` to save to disk after adding message

**`src/steam/client.ts`**

- Add `chatHistory()` or similar method to `SteamUserClient` interface to expose steam-user's chat history API
- Wrap `steam-user`'s chat history method if available

**`src/ui/screens/chat-screen.ts`**

- Add `showLoadingHistory()` / `hideLoadingHistory()` methods
- Show loading indicator while history fetches
- Optionally show "Loading history..." in chat window

**`src/index.ts`**

- In `setupChatScreenHandlers()` after `friendSelected`, trigger history load
- Call `chatManager.loadHistory(selectedFriend)` before showing chat
- Show loading state in ChatScreen while loading

### New Files

- `src/steam/chat-persistence.ts` (optional) — Dedicated module for file I/O if chat.ts gets too large

### Notes

- Steam rate-limits chat history requests — add debounce/throttle
- Only persist last N conversations (e.g., 20) to avoid unbounded disk growth
- Max 100 messages per conversation in memory — older loaded from disk on demand

---

## Feature 2: Typing Indicator Display

### Problem

- Backend fully tracks typing state via `typingIndicators` Map
- `index.ts` handles `typingIndicator` event and updates `stateManager`
- ChatScreen has **no** typing display

### Files to Change

**`src/ui/screens/chat-screen.ts`**

- Add `setTypingIndicator(isTyping: boolean): void` method
- Update `statusBox` content to show `"{friendName} is typing..."` when true
- Reset to normal "Chatting with: {name}" when false
- Add a timeout (3-5 seconds) — if no new typing event, clear the indicator

**`src/index.ts`**

- In `setupChatScreenHandlers()`, subscribe to `typingIndicator` event when chat screen is active
- When `isTyping: true`, call `chatScreen.setTypingIndicator(true)`
- When `isTyping: false` OR after timeout, call `chatScreen.setTypingIndicator(false)`

### Notes

- Steam sends typing events periodically while friend is actively typing — don't stack timeouts
- Use a single debounced timeout per conversation rather than per keystroke

---

## Feature 3: Unread Badges

### Problem

- `unreadCount` Map tracked but never displayed
- Operator precedence bug at `index.ts:175` — `|| 0 + 1` always returns 1

### Files to Change

**`src/index.ts` (BUG FIX)**

```typescript
// Line ~175 — Fix operator precedence:
;(this.stateManager.getChatState().unreadCount.get(message.steamId) || 0) + 1
```

**`src/index.ts` (mark as read)**

- In `setupChatScreenHandlers()` at `friendSelected` handler (line ~241), call `chatManager.markAsRead(friendData)` when switching to chat screen

**`src/ui/screens/friends-screen.ts`**

- Add unread count to status bar display:
  - Change from `Online: X | Total: Y` to `Online: X | Total: Y {red-fg}[N unread]{/red-fg}` when any friend has unread
- In `updateFriends()`, also pass unread count to `updateStatus()` or render unread badges next to friend names
- Better approach: Append ` (3)` to friend names with unread messages in the list

### New State Needed

- `FriendsScreen` needs access to `unreadCount` from state
- Either pass it through `updateFriends()` or have it access `stateManager` directly
- Add `unreadCount: Map<string, number>` to `FriendsScreen` constructor and subscribe to changes

### Notes

- The duplicate `unreadCounts` Map in `ChatManager` and `AppStateManager.chat.unreadCount` are out of sync — they should be unified
- Consider using `AppStateManager`'s `unreadCount` as the single source of truth

---

## Feature 4: Friend Search/Sort

### Problem

- `FriendsManager.searchFriends(query)` and `sortFriends(by)` exist but are never called
- State has `filter: string` and `sortBy: 'name' | 'status'` but UI ignores them
- No UI for activating search or toggling sort

### Files to Change

**`src/config/constants.ts`**

- Add to `KEY_BINDINGS`:
  - `SEARCH: ['/']`
  - `SORT_TOGGLE: ['o']` (toggle sort mode)
  - `CLEAR_FILTER: ['escape', 'C-u']`

**`src/state/store.ts`**

- `setFriendsFilter()` and `setFriendsSortBy()` already exist — they're wired but never called
- These are correctly implemented

**`src/steam/friends.ts`**

- `searchFriends(query)` and `sortFriends(by)` already exist
- `updateFriends()` currently just stores the array — no filtering/sorting applied
- Modify `updateFriends()` to apply current filter and sortBy before storing/rendering
- Or: Keep `updateFriends()` as-is, add a separate `getFilteredFriends()` method called by UI

**`src/ui/screens/friends-screen.ts`**

- Add a search input box at the top of the screen (hidden until activated)
- When `/` is pressed, show search input and focus it
- When `o` is pressed, toggle `sortBy` between `'name'` and `'status'` — update status bar
- When `Escape` or `Ctrl+U` is pressed, clear filter
- Update status bar to show: `Filter: "{query}" | Sort: {status/name} | Online: X | Total: Y`
- Update help text to: `[↑/↓] Navigate | [Enter] Chat | [/] Search | [o] Sort | [?] Help | [q] Quit`

**`src/ui/layout.ts`**

- Add `SEARCH` and `SORT_TOGGLE` key bindings that emit events
- Or: Let friends-screen handle its own key bindings directly (it already has `setupKeyBindings()`)

**`src/index.ts`**

- Wire `SEARCH` key to show search input in friends screen
- Wire `SORT_TOGGLE` to call `friendsManager.sortFriends()` and re-render
- Wire `CLEAR_FILTER` to clear filter and re-render

### Approach

- Search is case-insensitive substring match on `personaName`
- Sort by status: Online first, then Away, then Busy, then Offline — alphabetically within each group
- Sort by name: Alphabetical `localeCompare()`

### Notes

- `FriendsScreen` already has `this.friends: SteamFriend[]` array stored — use that for filtering
- Don't mutate the original `friends` array — create filtered/sorted view for display

---

## Feature 5: Friend Request Management

### Problem

- `EFriendRelationship.RequestRecipient` (2) and `RequestInitiator` (4) exist but `handleFriendUpdate()` ignores them
- No UI for pending requests (accept/decline)

### Files to Change

**`src/types/steam.types.ts`**

- `EFriendRelationship` enum already has all values — no changes needed

**`src/steam/friends.ts`**

- Add `pendingIncoming: Map<string, SteamFriend>` and `pendingOutgoing: Map<string, SteamFriend>` to track requests
- Modify `handleFriendUpdate()` to also handle `EFriendRelationship.RequestRecipient` and `RequestInitiator`
- When `RequestRecipient`: Store in `pendingIncoming`, emit `friendRequestReceived` event
- When `RequestInitiator`: Store in `pendingOutgoing`, emit `friendRequestSent` event
- When relationship becomes `Friend` (from either request state): Remove from pending, emit `friendRequestAccepted`
- When relationship becomes `None` from request: Remove from pending (declined/cancelled)
- Add `acceptFriendRequest(steamId)` and `declineFriendRequest(steamId)` methods
- Add `getPendingRequests()` method to retrieve both maps

**`src/steam/client.ts`**

- `addFriend(steamId)` is used to accept a request (sends the confirmation)
- `removeFriend(steamId)` is used to decline/cancel

**`src/steam/events.ts`**

- Add forwarding for new events: `friendRequestReceived`, `friendRequestSent`, `friendRequestAccepted`

**`src/ui/screens/friends-screen.ts`**

- Add a `pendingRequestsBadge` indicator in the header (show count if > 0)
- When user presses a key (e.g., `p` for pending requests), switch to a "Pending Requests" view
- In this view, show incoming requests with `[Enter] Accept` and `[d] Decline` hints
- Show outgoing requests with `[c] Cancel` hint
- Update help text when in requests view

**`src/ui/screens/login-screen.ts`**

- No changes needed

**`src/index.ts`**

- Handle `friendRequestReceived` event — could show a notification or update badge count
- When pending requests > 0, show a badge or message

### UI Flow

1. User presses `p` on friends screen → switches to pending requests view
2. Shows incoming requests: `John wants to be your friend [Enter] Accept [d] Decline`
3. Shows outgoing requests: `Alice (pending) [c] Cancel`
4. Press `Escape` to return to friends list

### Notes

- Steam may rate-limit friend accept/decline — add debounce
- Pending requests should be tracked in state so they survive screen switches

---

## Implementation Order

### Phase 1: Quick Wins (Low Effort)

1. **Typing indicator** — Just needs ChatScreen method + event subscription (~30 min)
2. **Unread badges** — Fix 1-line bug + add to status bar (~20 min)
3. **Friend search/sort UI** — Wire existing state + add key bindings + update screen (~1-2 hrs)

### Phase 2: Medium Effort

4. **Friend requests** — Modify handleFriendUpdate, add new event types, add UI (~2-3 hrs)
5. **Chat history** — Investigate steam-user API, add loading, add persistence (~3-4 hrs)

### Notes

- All features require updates to `index.ts` to wire events — consistent pattern
- Test each feature independently before combining
