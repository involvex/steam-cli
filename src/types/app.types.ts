// Application types
import {SteamFriend, SteamMessage} from './steam.types'

export interface AppState {
	auth: AuthState
	friends: FriendsState
	chat: ChatState
	ui: UIState
}

export interface AuthState {
	isAuthenticated: boolean
	isAuthenticating: boolean
	steamId?: string
	personaName?: string
	error?: string
	refreshToken?: string
}

export interface FriendsState {
	friends: Map<string, SteamFriend>
	onlineCount: number
	totalCount: number
	selectedFriend?: string
	filter: string
	sortBy: 'name' | 'status'
}

export interface ChatState {
	conversations: Map<string, SteamMessage[]>
	activeConversation?: string
	isTyping: Map<string, boolean>
	unreadCount: Map<string, number>
}

export interface UIState {
	currentScreen: string
	theme: string
	showHelp: boolean
	showSettings: boolean
}

export interface AppEvent {
	type: string
	payload?: unknown
	timestamp: Date
}
