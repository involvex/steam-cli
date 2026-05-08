# 🎮 Steam-Cli

A terminal-based Steam client with a beautiful TUI (Terminal User Interface) built with Node.js, Bun, and Blessed.

## ✨ Features

- 🔐 **QR Code Authentication** - Secure login using Steam's QR code system
- 👥 **Friends Management** - View, add, and remove friends with real-time status updates
- 💬 **Real-time Chat** - Send and receive messages with friends
- 📜 **Message History** - Access your conversation history
- 🎨 **Beautiful UI** - Steam-inspired theme with multiple color schemes
- ⌨️ **Keyboard Shortcuts** - Efficient navigation with intuitive key bindings
- 🔔 **Notifications** - Real-time updates for messages and friend activity

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ or Bun runtime
- Steam account with mobile app installed (for QR code authentication)

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd Steam-Cli

# Install dependencies
bun install

# Copy environment file
cp .env.example .env

# Run the application
bun start
```

### Environment Configuration

Create a `.env` file in the root directory:

```env
# Steam credentials (optional - can use QR code login)
STEAM_USER=
STEAM_PASS=
STEAM_REFRESH_TOKEN=

# Application settings
APP_NAME=Steam-Cli
APP_VERSION=1.0.0
LOG_LEVEL=info

# UI settings
THEME=default
AUTO_REFRESH_TOKEN=true

# Chat settings
MESSAGE_HISTORY_LIMIT=100
MAX_MESSAGE_LENGTH=2000
```

## 📖 Usage

### Authentication

1. **QR Code Login (Recommended)**
   - Launch the application
   - A QR code will be displayed in the terminal
   - Open Steam Mobile App
   - Go to Settings → QR Code Login
   - Scan the QR code
   - Confirm login on your phone

2. **Credential Login**
   - Set `STEAM_USER` and `STEAM_PASS` in `.env`
   - The app will automatically use these credentials

3. **Refresh Token Login**
   - Set `STEAM_REFRESH_TOKEN` in `.env`
   - The app will use the token for seamless login

### Navigation

#### Friends List Screen

- `↑/↓` or `k/j` - Navigate friends list
- `Enter` - Open chat with selected friend
- `?` - Show help
- `q` - Quit application

#### Chat Screen

- `Enter` - Send message
- `Esc` - Return to friends list
- `↑/↓` - Scroll chat history
- `?` - Show help
- `q` - Quit application

#### Global Shortcuts

- `Ctrl+C` or `q` - Quit application
- `?` or `F1` - Show help
- `s` or `F2` - Open settings
- `Tab` - Cycle through UI elements

## 🎨 Themes

Available themes:

- `default` - Steam-inspired dark theme
- `light` - Light theme for bright environments
- `dark` - High contrast dark theme

Change theme in `.env`:

```env
THEME=dark
```

## 🏗️ Project Structure

```
Steam-Cli/
├── src/
│   ├── config/          # Configuration files
│   │   ├── constants.ts # App constants
│   │   └── themes.ts    # UI themes
│   ├── steam/           # Steam client integration
│   │   ├── auth.ts      # Authentication management
│   │   ├── chat.ts      # Chat functionality
│   │   ├── client.ts    # Steam client wrapper
│   │   ├── events.ts    # Event management
│   │   └── friends.ts   # Friends management
│   ├── ui/              # UI components
│   │   ├── screens/     # Screen implementations
│   │   │   ├── chat-screen.ts
│   │   │   ├── friends-screen.ts
│   │   │   └── login-screen.ts
│   │   └── layout.ts    # Main UI layout
│   ├── state/           # State management
│   │   └── store.ts     # Global state store
│   ├── types/           # TypeScript type definitions
│   │   ├── app.types.ts
│   │   ├── steam.types.ts
│   │   └── ui.types.ts
│   ├── utils/           # Utility functions
│   │   ├── helpers.ts
│   │   ├── logger.ts
│   │   └── validators.ts
│   └── index.ts         # Main entry point
├── assets/              # Static assets
├── tests/               # Test files
├── .env.example         # Environment template
├── package.json         # Project metadata
├── tsconfig.json        # TypeScript configuration
└── README.md            # This file
```

## 🔧 Development

### Available Scripts

```bash
# Start the application
bun start

# Development mode with hot reload
bun run dev

# Build for production
bun run build

# Type checking
bun run typecheck

# Run tests
bun test
```

### Building

```bash
# Build the project
bun run build

# The output will be in the dist/ directory
```

## 🐛 Troubleshooting

### Common Issues

**QR Code not displaying**

- Ensure your terminal supports Unicode characters
- Try increasing terminal font size
- Check terminal color settings

**Authentication fails**

- Verify Steam Mobile App is installed
- Ensure you have a stable internet connection
- Check Steam server status

**Friends not loading**

- Wait a few seconds after login
- Check your internet connection
- Try refreshing with `Ctrl+R`

**Messages not sending**

- Ensure you're friends with the recipient
- Check if recipient is online
- Verify message length (max 2000 characters)

## 📝 Features in Development

- [ ] Group chat support
- [ ] Voice chat integration
- [ ] File sharing
- [ ] Game invitations
- [ ] Profile customization
- [ ] Notification sounds
- [ ] Message search
- [ ] Export chat history

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🙏 Acknowledgments

- [SteamKit](https://github.com/SteamRE/SteamKit) - Steam protocol implementation
- [steam-user](https://github.com/DoctorMcKay/node-steam-user) - Node.js Steam client library
- [Blessed](https://github.com/chjj/blessed) - Terminal UI framework
- [Bun](https://bun.sh/) - Fast JavaScript runtime

## 📞 Support

If you encounter any issues or have questions:

- Open an issue on GitHub
- Check the documentation
- Join our community discussions

---

**Made with ❤️ for the Steam community**
