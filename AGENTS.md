# Steam-Cli Agent Instructions

## Essential Commands

- **bun start** - Run application
- **bun run dev** - Development mode
- **bun run build** - Build to dist/
- **bun run typecheck** - TypeScript check
- **bun run lint** - ESLint check
- **bun run lint:fix** - ESLint auto-fix
- **bun run format** - Prettier format
- **bun test** - Test runner

## Key Notes

- **Requires Bun** (not npm/yarn)
- Copy `.env.example` to `.env` for config
- TypeScript strict mode enabled
- Built with Blessed TUI + steam-user
- `src/index.ts` is entrypoint

## Verification Order

1. `bun run format`
2. `bun run lint:fix`
3. `bun run typecheck`
4. `bun test`

## Critical Files

- `.env` - Environment variables
- `package.json` - Scripts/deps
- `tsconfig.json` - TypeScript config
- `src/index.ts` - Main entry

## Architecture

- Terminal Steam client (Blessed TUI)
- QR code or credential auth
- Real-time friends/chat
- Modular: steam/ui/state/config/types/utils
