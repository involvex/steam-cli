import {
	AppState,
	AuthState,
	FriendsState,
	ChatState,
	UIState,
} from '../types/app.types'
import {SteamFriend, SteamMessage} from '../types/steam.types'

export class AppStateManager {
	private state: AppState
	private listeners: Map<string, Set<(state: AppState) => void>> = new Map()

	constructor() {
		this.state = this.getInitialState()
	}

	private getInitialState(): AppState {
		return {
			auth: {
				isAuthenticated: false,
				isAuthenticating: false,
			},
			friends: {
				friends: new Map(),
				onlineCount: 0,
				totalCount: 0,
				filter: '',
				sortBy: 'status',
			},
			chat: {
				conversations: new Map(),
				isTyping: new Map(),
				unreadCount: new Map(),
			},
			ui: {
				currentScreen: 'login',
				theme: 'default',
				showHelp: false,
				showSettings: false,
			},
		}
	}

	getState(): AppState {
		return this.state
	}

	getAuthState(): AuthState {
		return this.state.auth
	}

	getFriendsState(): FriendsState {
		return this.state.friends
	}

	getChatState(): ChatState {
		return this.state.chat
	}

	getUIState(): UIState {
		return this.state.ui
	}

	// Auth actions
	setAuthState(authState: Partial<AuthState>): void {
		this.state.auth = {...this.state.auth, ...authState}
		this.notifyListeners()
	}

	setAuthenticating(isAuthenticating: boolean): void {
		this.state.auth.isAuthenticating = isAuthenticating
		this.notifyListeners()
	}

	setAuthenticated(isAuthenticated: boolean): void {
		this.state.auth.isAuthenticated = isAuthenticated
		this.notifyListeners()
	}

	setAuthError(error: string): void {
		this.state.auth.error = error
		this.notifyListeners()
	}

	setRefreshToken(token: string): void {
		this.state.auth.refreshToken = token
		this.notifyListeners()
	}

	// Friends actions
	setFriendsState(friendsState: Partial<FriendsState>): void {
		this.state.friends = {...this.state.friends, ...friendsState}
		this.notifyListeners()
	}

	setFriends(friends: Map<string, SteamFriend>): void {
		this.state.friends.friends = friends
		this.state.friends.totalCount = friends.size
		this.state.friends.onlineCount = Array.from(friends.values()).filter(
			(f: SteamFriend) => f.personaState !== 0,
		).length
		this.notifyListeners()
	}

	setSelectedFriend(steamId: string | undefined): void {
		this.state.friends.selectedFriend = steamId
		this.notifyListeners()
	}

	setFriendsFilter(filter: string): void {
		this.state.friends.filter = filter
		this.notifyListeners()
	}

	setFriendsSortBy(sortBy: 'name' | 'status'): void {
		this.state.friends.sortBy = sortBy
		this.notifyListeners()
	}

	// Chat actions
	setChatState(chatState: Partial<ChatState>): void {
		this.state.chat = {...this.state.chat, ...chatState}
		this.notifyListeners()
	}

	setConversations(conversations: Map<string, SteamMessage[]>): void {
		this.state.chat.conversations = conversations
		this.notifyListeners()
	}

	setActiveConversation(steamId: string | undefined): void {
		this.state.chat.activeConversation = steamId
		this.notifyListeners()
	}

	setTyping(steamId: string, isTyping: boolean): void {
		this.state.chat.isTyping.set(steamId, isTyping)
		this.notifyListeners()
	}

	setUnreadCount(steamId: string, count: number): void {
		this.state.chat.unreadCount.set(steamId, count)
		this.notifyListeners()
	}

	// UI actions
	setUIState(uiState: Partial<UIState>): void {
		this.state.ui = {...this.state.ui, ...uiState}
		this.notifyListeners()
	}

	setCurrentScreen(screen: string): void {
		this.state.ui.currentScreen = screen
		this.notifyListeners()
	}

	setTheme(theme: string): void {
		this.state.ui.theme = theme
		this.notifyListeners()
	}

	setShowHelp(show: boolean): void {
		this.state.ui.showHelp = show
		this.notifyListeners()
	}

	setShowSettings(show: boolean): void {
		this.state.ui.showSettings = show
		this.notifyListeners()
	}

	// State subscription
	subscribe(listener: (state: AppState) => void): () => void {
		const key = Date.now().toString()
		if (!this.listeners.has(key)) {
			this.listeners.set(key, new Set())
		}
		this.listeners.get(key)!.add(listener)

		// Call listener immediately with current state
		listener(this.state)

		// Return unsubscribe function
		return () => {
			const listeners = this.listeners.get(key)
			if (listeners) {
				listeners.delete(listener)
				if (listeners.size === 0) {
					this.listeners.delete(key)
				}
			}
		}
	}

	private notifyListeners(): void {
		for (const listeners of this.listeners.values()) {
			for (const listener of listeners) {
				listener(this.state)
			}
		}
	}

	reset(): void {
		this.state = this.getInitialState()
		this.notifyListeners()
	}
}
