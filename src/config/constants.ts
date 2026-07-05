// Application constants
export const APP_NAME = 'Steam-Cli'
export const APP_VERSION = '1.0.0'
export const APP_DESCRIPTION =
	'A terminal-based Steam client with TUI interface'

// Steam constants
export const STEAM_DEFAULT_AVATAR =
	'https://avatars.steamstatic.com/fef49e7fa7e997b3e94440a604b5b054a576527a_full.jpg'

// UI constants
export const DEFAULT_REFRESH_RATE = 1000 // 1 second
export const MAX_MESSAGE_LENGTH = 2000
export const MESSAGE_HISTORY_LIMIT = 100
export const FRIENDS_REFRESH_INTERVAL = 30000 // 30 seconds

// Key bindings
export const KEY_BINDINGS = {
	QUIT: ['q', 'C-c'],
	HELP: ['?', 'F1'],
	SETTINGS: ['s', 'F2'],
	SEND_MESSAGE: ['enter'],
	NAVIGATE_UP: ['up', 'k'],
	NAVIGATE_DOWN: ['down', 'j'],
	NAVIGATE_LEFT: ['left', 'h'],
	NAVIGATE_RIGHT: ['right', 'l'],
	ESCAPE: ['escape'],
	TAB: ['tab'],
	BACKSPACE: ['backspace'],
	DELETE: ['delete'],
	SEARCH: ['/'],
	SORT_TOGGLE: ['o'],
	CLEAR_FILTER: ['C-u'],
} as const

// Screen names
export const SCREENS = {
	LOGIN: 'login',
	FRIENDS: 'friends',
	CHAT: 'chat',
	SETTINGS: 'settings',
	HELP: 'help',
} as const

// Error messages
export const ERROR_MESSAGES = {
	AUTH_FAILED: 'Authentication failed. Please try again.',
	CONNECTION_ERROR: 'Connection error. Please check your internet connection.',
	INVALID_CREDENTIALS:
		'Invalid credentials. Please check your username and password.',
	STEAM_GUARD_REQUIRED: 'Steam Guard code required.',
	TWO_FACTOR_REQUIRED: 'Two-factor authentication code required.',
	NETWORK_ERROR: 'Network error. Please try again later.',
	UNKNOWN_ERROR: 'An unknown error occurred.',
} as const

// Success messages
export const SUCCESS_MESSAGES = {
	LOGIN_SUCCESS: 'Successfully logged in!',
	LOGOUT_SUCCESS: 'Successfully logged out!',
	MESSAGE_SENT: 'Message sent successfully!',
	FRIEND_ADDED: 'Friend added successfully!',
	FRIEND_REMOVED: 'Friend removed successfully!',
	SETTINGS_SAVED: 'Settings saved successfully!',
} as const
