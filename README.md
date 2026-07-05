# Steam-Cli

A terminal-based Steam client with a TUI (Terminal User Interface) built with Bun and Blessed.

## Features

- **QR Code Authentication** - Login via Steam Mobile App QR scan
- **Session Persistence** - Refresh token saved to `.steam-token`, auto-login on restart
- **Friends List** - Real-time friends with online status indicators
- **Real-time Chat** - Send and receive messages
- **Steam-inspired UI** - Dark theme with keyboard-driven navigation
- **Help Overlay** - Press `?` or `F1` for keybinding reference

## Prerequisites

- [Bun](https://bun.sh/) runtime
- Steam account with Steam Mobile App installed (for QR code login)

## Installation

```bash
git clone <repository-url>
cd Steam-Cli
bun install
```

## Configuration

Copy the example env file and edit if needed:

```bash
cp .env.example .env
```

Available options in `.env`:

| Variable    | Default | Description                              |
|-------------|---------|------------------------------------------|
| `LOG_LEVEL` | `info`  | Log level: `error`, `warn`, `info`, `debug` |

No Steam credentials are needed in `.env`. Login is done via QR code scan only.

## Usage

```bash
bun start
```

### First Login

1. Launch the app
2. A QR code appears in the terminal
3. Open Steam Mobile App
4. Go to **Settings > QR Code Login**
5. Scan the QR code
6. Confirm login on your phone
7. Friends list loads after authentication

### Subsequent Logins

The refresh token is saved to `.steam-token`. On restart, the app auto-logs in using the saved token. If the token expires or is invalid, QR code login is triggered again.

### Keybindings

| Key              | Action                          |
|------------------|---------------------------------|
| `?` or `F1`      | Toggle help overlay             |
| `s` or `F2`      | Toggle settings                 |
| `q` or `Ctrl+C`  | Quit                            |
| `Tab`            | Focus next element              |
| `Shift+Tab`      | Focus previous element          |
| `Enter`          | Select friend / send message    |
| `Escape`         | Back to friends / close overlay |
| `↑/↓` or `k/j`  | Navigate lists                  |

## Project Structure

```
Steam-Cli/
  src/
    config/
      constants.ts      # App constants, keybindings, screen names
      themes.ts         # Steam-inspired theme definitions
    steam/
      auth.ts           # QR login + refresh token auth via steam-session
      chat.ts           # Message send/receive/typing indicators
      client.ts         # steam-user wrapper + WebApiTransport for HTTP
      events.ts         # Central event hub (auth, friends, chat)
      friends.ts        # Friends list management + auto-refresh
    ui/
      screens/
        chat-screen.ts    # Chat TUI screen
        friends-screen.ts # Friends list TUI screen
        login-screen.ts   # QR code display + status
      layout.ts           # UIManager: screens, overlays, keybindings
    state/
      store.ts          # AppStateManager (auth, friends, chat state)
    types/
      steam.types.ts    # Steam-related types
      ui.types.ts       # UI widget/theme types
    utils/
      logger.ts         # File-only logger (steam-cli.log)
    index.ts            # Main entry point + SteamCli class
  .env.example          # Environment template
  .steam-token          # Persisted refresh token (auto-created)
  steam-cli.log         # Log file (auto-created)
```

## Architecture

- **steam-user** - Node.js Steam client library (TCP protocol, not WebSocket)
- **steam-session** - QR code authentication via Steam Web API
- **Blessed** - Terminal UI framework
- **bun** - JavaScript runtime

The app uses `steam-session` for QR code authentication, then passes the refresh token to `steam-user` for the persistent Steam connection. TCP protocol is used because WebSocket connections to Steam CM servers timeout on some networks.

## Troubleshooting

**QR code not displaying** - Ensure your terminal supports Unicode. Try increasing terminal font size.

**Friends not loading** - Wait a few seconds after login. Check your internet connection.

**Session expired** - Delete `.steam-token` and restart to trigger QR code login again.

## License

MIT
