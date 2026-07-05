import {existsSync, readFileSync, writeFileSync, unlinkSync} from 'fs'
import {SteamFriend, EPersonaState} from './types/steam.types'
import {SCREENS, ERROR_MESSAGES} from './config/constants'
import {FriendsScreen} from './ui/screens/friends-screen'
import {LoginScreen} from './ui/screens/login-screen'
import {ChatScreen} from './ui/screens/chat-screen'
import {SteamEventManager} from './steam/events'
import {AppStateManager} from './state/store'
import {SteamClient} from './steam/client'
import {logger} from './utils/logger'
import {UIManager} from './ui/layout'
import QRCode from 'qrcode-terminal'
import {join} from 'path'
import 'dotenv/config'

class SteamCli {
	private steamClient: SteamClient
	private eventManager: SteamEventManager
	private stateManager: AppStateManager
	private ui: UIManager
	private currentScreen: string = SCREENS.LOGIN
	private isShuttingDown: boolean = false
	private screens: Map<string, LoginScreen | FriendsScreen | ChatScreen> =
		new Map()
	private tokenPath = join(process.cwd(), '.steam-token')

	constructor() {
		logger.info('Initializing Steam-Cli...')

		// Initialize components
		this.steamClient = new SteamClient()
		this.eventManager = new SteamEventManager(this.steamClient)
		this.stateManager = new AppStateManager()
		this.ui = new UIManager()

		// Setup event handlers
		this.setupEventHandlers()

		// Initialize screens
		this.initializeScreens()

		logger.info('Steam-Cli initialized successfully')
	}

	private loadRefreshToken(): string | null {
		try {
			if (existsSync(this.tokenPath)) {
				const token = readFileSync(this.tokenPath, 'utf-8').trim()
				if (token) {
					logger.info('Loaded refresh token from file')
					return token
				}
			}
		} catch (error) {
			logger.warn(`Failed to load refresh token: ${(error as Error).message}`)
		}
		return null
	}

	private saveRefreshToken(token: string): void {
		try {
			writeFileSync(this.tokenPath, token, 'utf-8')
			logger.info('Refresh token saved to file')
		} catch (error) {
			logger.warn(`Failed to save refresh token: ${(error as Error).message}`)
		}
	}

	private clearRefreshToken(): void {
		try {
			if (existsSync(this.tokenPath)) {
				unlinkSync(this.tokenPath)
				logger.info('Refresh token cleared')
			}
		} catch (error) {
			logger.warn(`Failed to clear refresh token: ${(error as Error).message}`)
		}
	}

	private setupEventHandlers(): void {
		// Steam connection events
		this.eventManager.on('connected', () => {
			logger.info('Connected to Steam')
			this.ui.setConnectionStatus('connected')
			this.ui.showMessage('Connected to Steam')
		})

		this.eventManager.on('disconnected', eresult => {
			logger.warn(`Disconnected from Steam: ${eresult}`)
			this.ui.setConnectionStatus('disconnected', String(eresult))
			this.ui.showError(`Disconnected: ${eresult}`)
			this.handleLogout()
		})

		this.eventManager.on('loggedOff', eresult => {
			logger.warn(`Logged off from Steam: ${eresult}`)
			this.ui.setConnectionStatus('disconnected', `Logged off: ${eresult}`)
		})

		this.eventManager.on('error', error => {
			logger.error(`Steam error: ${error.message}`)
			this.ui.showError(error.message)
		})

		// Authentication events
		this.eventManager.on('authStarted', () => {
			logger.info('Authentication started')
			this.stateManager.setAuthenticating(true)
			this.getLoginScreen().showLoading()
		})

		this.eventManager.on('authSuccess', () => {
			logger.info('Authentication successful')
			this.stateManager.setAuthenticated(true)
			this.stateManager.setAuthenticating(false)
			this.getLoginScreen().showSuccess()

			// Start auto-refresh friends list
			this.eventManager.getFriendsManager().startAutoRefresh(30000)

			setTimeout(() => {
				this.switchToScreen(SCREENS.FRIENDS)
			}, 2000)
		})

		this.eventManager.on('authFailed', error => {
			logger.error(`Authentication failed: ${error}`)
			this.stateManager.setAuthenticated(false)
			this.stateManager.setAuthenticating(false)
			this.getLoginScreen().showError(ERROR_MESSAGES.AUTH_FAILED)
		})

		this.eventManager.on('authError', (error: Error) => {
			logger.error(`Authentication error: ${error.message}`)
			this.stateManager.setAuthenticating(false)
			this.getLoginScreen().showError(error.message)
		})

		this.eventManager.on('newRefreshToken', token => {
			logger.info('New refresh token received')
			this.stateManager.setRefreshToken(token)
			this.saveRefreshToken(token)
		})

		this.eventManager.on('loggedOut', () => {
			logger.info('Logged out')
			this.handleLogout()
		})

		// Friends events
		this.eventManager.on('friendsUpdated', (friends: SteamFriend[]) => {
			logger.debug(`Friends updated: ${friends.length} friends`)
			this.stateManager.setFriends(
				new Map(friends.map((f: SteamFriend) => [f.steamId, f])),
			)
			const friendsScreen = this.screens.get(SCREENS.FRIENDS) as
				FriendsScreen | undefined
			if (friendsScreen) {
				const nicknames = this.getNicknamesMap()
				friendsScreen.updateFriends(
					friends,
					this.stateManager.getChatState().unreadCount,
					nicknames,
				)
				friendsScreen.updateStatus()
			}
		})

		this.eventManager.on('friendAdded', friend => {
			logger.info(`Friend added: ${friend.personaName}`)
			this.ui.showMessage(`Friend added: ${friend.personaName}`)
		})

		this.eventManager.on('friendRemoved', steamId => {
			logger.info(`Friend removed: ${steamId}`)
			this.ui.showMessage('Friend removed')
		})

		this.eventManager.on('friendRequestReceived', friend => {
			logger.info(`Friend request received from: ${friend.personaName}`)
			this.ui.showMessage(`Friend request from: ${friend.personaName}`)
			this.updatePendingRequests()
		})

		this.eventManager.on('friendRequestSent', friend => {
			logger.info(`Friend request sent to: ${friend.personaName}`)
			this.ui.showMessage(`Friend request sent to: ${friend.personaName}`)
			this.updatePendingRequests()
		})

		// Chat events
		this.eventManager.on('messageReceived', message => {
			logger.debug(`Message received from ${message.steamId}`)
			this.stateManager.setUnreadCount(
				message.steamId,
				(this.stateManager.getChatState().unreadCount.get(message.steamId) ||
					0) + 1,
			)

			if (this.currentScreen === SCREENS.CHAT) {
				this.getChatScreen().addMessage(message)
			} else if (this.currentScreen === SCREENS.FRIENDS) {
				const friendsScreen = this.screens.get(SCREENS.FRIENDS) as
					FriendsScreen | undefined
				if (friendsScreen) {
					const friendsMap = this.stateManager.getFriendsState().friends
					const nicknames = this.getNicknamesMap()
					friendsScreen.updateFriends(
						friendsMap ? Array.from(friendsMap.values()) : [],
						this.stateManager.getChatState().unreadCount,
						nicknames,
					)
				}
			}
		})

		this.eventManager.on('messageSent', message => {
			logger.debug(`Message sent to ${message.steamId}`)
			if (this.currentScreen === SCREENS.CHAT) {
				this.getChatScreen().addMessage(message)
			}
		})

		this.eventManager.on('typingIndicator', ({steamId, isTyping}) => {
			logger.debug(`Typing indicator: ${steamId} - ${isTyping}`)
			this.stateManager.setTyping(steamId, isTyping)
			if (this.currentScreen === SCREENS.CHAT) {
				const selectedFriend =
					this.stateManager.getFriendsState().selectedFriend
				if (selectedFriend === steamId) {
					const friend = this.stateManager
						.getFriendsState()
						.friends.get(steamId)
					if (friend) {
						this.getChatScreen().setTypingIndicator(isTyping)
					}
				}
			}
		})

		// UI events
		this.ui.on('quit', () => {
			this.quit()
		})

		this.ui.on('help', () => {
			this.toggleHelp()
		})

		this.ui.on('settings', () => {
			this.toggleSettings()
		})

		this.ui.on('resize', () => {
			this.handleResize()
		})

		this.ui.on('themeChanged', (theme: unknown) => {
			logger.info(`Theme changed`)
			this.stateManager.setTheme(theme as string)
		})

		// QR code login event
		this.eventManager.on('qrChallengeUrl', (url: string) => {
			logger.info(`Received QR challenge URL: ${url}`)
			QRCode.generate(url, {small: true}, qr => {
				logger.info('QR code generated, length: ' + qr.length)
				this.getLoginScreen().showQRCode(qr)
				this.getLoginScreen().updateStatus(
					'Scan QR code with Steam mobile app',
					false,
				)
			})
		})
	}

	private initializeScreens(): void {
		// Don't create screens upfront - create them on-demand
		// Show initial screen
		this.switchToScreen(SCREENS.LOGIN)
	}

	private setupFriendsScreenHandlers(): void {
		const friendsScreen = this.getFriendsScreen()

		friendsScreen.on('friendSelected', friendData => {
			logger.info(`Friend selected: ${friendData}`)
			this.stateManager.setSelectedFriend(friendData)
			this.eventManager.getChatManager().markAsRead(friendData)
			this.stateManager.setUnreadCount(friendData, 0)
			this.switchToScreen(SCREENS.CHAT)
		})

		friendsScreen.on('friendRequestaccept', (steamId: string) => {
			logger.info(`Accepting friend request from: ${steamId}`)
			this.eventManager.getFriendsManager().acceptFriendRequest(steamId)
		})

		friendsScreen.on('friendRequestdecline', (steamId: string) => {
			logger.info(`Declining friend request from: ${steamId}`)
			this.eventManager.getFriendsManager().declineFriendRequest(steamId)
			this.updatePendingRequests()
		})

		friendsScreen.on('friendRequestcancel', (steamId: string) => {
			logger.info(`Cancelling friend request to: ${steamId}`)
			this.eventManager.getFriendsManager().cancelFriendRequest(steamId)
			this.updatePendingRequests()
		})

		friendsScreen.on('blockUser', (steamId: string) => {
			logger.info(`Blocking user: ${steamId}`)
			this.eventManager.getFriendsManager().blockUser(steamId)
		})

		friendsScreen.on('viewProfile', (friend: SteamFriend) => {
			const friendsScreen = this.getFriendsScreen()
			const statusName = friendsScreen.getStatusName(
				friend.personaState as EPersonaState,
			)
			this.ui.showProfile(
				friend.personaName,
				friend.steamId,
				statusName,
				friend.gamePlayed,
			)
		})

		friendsScreen.on('setNickname', (steamId: string) => {
			const currentNickname =
				this.eventManager.getFriendsManager().getNickname(steamId) || ''
			this.ui.showNicknameInput(currentNickname, (nickname: string) => {
				this.eventManager.getFriendsManager().setNickname(steamId, nickname)
				this.updateFriendsList()
			})
		})
	}

	private getNicknamesMap(): Map<string, string> {
		const nicknames = new Map<string, string>()
		const friendsMap = this.stateManager.getFriendsState().friends
		const friendsManager = this.eventManager.getFriendsManager()
		for (const [steamId] of friendsMap || []) {
			const nickname = friendsManager.getNickname(steamId)
			if (nickname) {
				nicknames.set(steamId, nickname)
			}
		}
		return nicknames
	}

	private updateFriendsList(): void {
		const friendsScreen = this.screens.get(SCREENS.FRIENDS) as
			FriendsScreen | undefined
		if (friendsScreen) {
			const friendsMap = this.stateManager.getFriendsState().friends
			const friendsManager = this.eventManager.getFriendsManager()
			const nicknames = new Map<string, string>()
			for (const [steamId] of friendsMap || []) {
				const nickname = friendsManager.getNickname(steamId)
				if (nickname) {
					nicknames.set(steamId, nickname)
				}
			}
			friendsScreen.updateFriends(
				friendsMap ? Array.from(friendsMap.values()) : [],
				this.stateManager.getChatState().unreadCount,
				nicknames,
			)
			friendsScreen.updateStatus()
		}
	}

	private updatePendingRequests(): void {
		const friendsScreen = this.screens.get(SCREENS.FRIENDS) as
			FriendsScreen | undefined
		if (friendsScreen) {
			const friendsManager = this.eventManager.getFriendsManager()
			friendsScreen.updatePendingRequests(
				friendsManager.getPendingIncoming(),
				friendsManager.getPendingOutgoing(),
			)
		}
	}

	private setupChatScreenHandlers(): void {
		const chatScreen = this.getChatScreen()

		chatScreen.on('sendMessage', message => {
			const selectedFriend = this.stateManager.getFriendsState().selectedFriend
			if (selectedFriend) {
				this.eventManager.getChatManager().sendMessage(selectedFriend, message)
			}
		})

		chatScreen.on('back', () => {
			this.switchToScreen(SCREENS.FRIENDS)
		})
	}

	private switchToScreen(screenName: string): void {
		logger.info(`Switching to screen: ${screenName}`)

		// Destroy current screen
		if (this.currentScreen && this.screens.has(this.currentScreen)) {
			const currentScreen = this.screens.get(this.currentScreen)
			if (currentScreen && typeof currentScreen.destroy === 'function') {
				currentScreen.destroy()
				this.screens.delete(this.currentScreen)
			}
		}

		// Create and show new screen
		this.currentScreen = screenName
		this.stateManager.setCurrentScreen(screenName)

		// Create screen on-demand
		if (!this.screens.has(screenName)) {
			switch (screenName) {
				case SCREENS.LOGIN:
					this.screens.set(screenName, new LoginScreen(this.ui))
					break
				case SCREENS.FRIENDS: {
					const friendsScreen = new FriendsScreen(this.ui)
					this.screens.set(screenName, friendsScreen)
					this.setupFriendsScreenHandlers()
					// Focus friends list after render
					this.ui.render()
					this.ui.focusComponent('friends-list')
					break
				}
				case SCREENS.CHAT: {
					const chatScreen = new ChatScreen(this.ui)
					this.screens.set(screenName, chatScreen)
					this.setupChatScreenHandlers()
					// Focus input after render
					this.ui.render()
					this.ui.focusComponent('chat-input')
					// Load chat history
					const selectedFriend =
						this.stateManager.getFriendsState().selectedFriend
					if (selectedFriend) {
						const friend = this.stateManager
							.getFriendsState()
							.friends.get(selectedFriend)
						if (friend) {
							chatScreen.setConversationTitle(friend.personaName)
						}
						chatScreen.showLoadingHistory()
						this.eventManager
							.getChatManager()
							.loadHistory(selectedFriend)
							.then(messages => {
								chatScreen.hideLoadingHistory()
								for (const msg of messages) {
									chatScreen.addMessage(msg)
								}
							})
							.catch(() => {
								chatScreen.hideLoadingHistory()
							})
					}
					break
				}
			}
		}

		this.ui.render()
	}

	private getLoginScreen(): LoginScreen {
		return this.screens.get(SCREENS.LOGIN) as LoginScreen
	}

	private getFriendsScreen(): FriendsScreen {
		return this.screens.get(SCREENS.FRIENDS) as FriendsScreen
	}

	private getChatScreen(): ChatScreen {
		return this.screens.get(SCREENS.CHAT) as ChatScreen
	}

	private handleLogout(): void {
		logger.info('Handling logout')
		this.stateManager.reset()
		if (!this.isShuttingDown) {
			this.clearRefreshToken()
		}
		this.switchToScreen(SCREENS.LOGIN)
	}

	private handleResize(): void {
		logger.debug('Handling resize')
		this.ui.render()
	}

	private toggleHelp(): void {
		const showHelp = !this.stateManager.getUIState().showHelp
		this.stateManager.setShowHelp(showHelp)
		if (showHelp) {
			this.ui.showHelp()
		} else {
			this.ui.hideHelp()
		}
		logger.info(`Help ${showHelp ? 'shown' : 'hidden'}`)
	}

	private toggleSettings(): void {
		const showSettings = !this.stateManager.getUIState().showSettings
		this.stateManager.setShowSettings(showSettings)
		if (showSettings) {
			this.ui.showSettings()
		} else {
			this.ui.hideSettings()
		}
		logger.info(`Settings ${showSettings ? 'shown' : 'hidden'}`)
	}

	private async startQRLogin(): Promise<void> {
		try {
			logger.info('Starting QR code login')
			await this.eventManager.getAuthManager().loginWithQR()
		} catch (error) {
			logger.error(`QR login failed: ${error}`)
			this.getLoginScreen().showError((error as Error).message)
		}
	}

	public async start(): Promise<void> {
		try {
			logger.info('Starting Steam-Cli...')
			this.ui.setConnectionStatus('connecting')

			// Check for existing refresh token from file
			const refreshToken = this.loadRefreshToken()

			if (refreshToken) {
				logger.info('Found refresh token, attempting login...')
				await this.eventManager
					.getAuthManager()
					.loginWithRefreshToken(refreshToken)
			} else {
				logger.info('No refresh token found, starting QR login...')
				await this.startQRLogin()
			}

			this.ui.render()
			logger.info('Steam-Cli started successfully')
		} catch (error) {
			logger.error(`Failed to start Steam-Cli: ${error}`)
			this.ui.showError(`Failed to start: ${(error as Error).message}`)
			throw error
		}
	}

	public quit(): void {
		logger.info('Quitting Steam-Cli...')
		this.isShuttingDown = true

		// Cleanup
		this.eventManager.getFriendsManager().stopAutoRefresh()
		this.steamClient.logout()
		this.ui.destroy()

		logger.info('Steam-Cli quit successfully')
		process.exit(0)
	}
}

// Main entry point
async function main(): Promise<void> {
	try {
		const app = new SteamCli()
		await app.start()
	} catch (error) {
		console.error('Fatal error:', error)
		process.exit(1)
	}
}

// Handle uncaught errors
process.on('uncaughtException', error => {
	logger.error(`Uncaught exception: ${error.message}`)
	logger.error(error.stack || '')
	process.exit(1)
})

process.on('unhandledRejection', reason => {
	logger.error(`Unhandled rejection: ${reason}`)
	process.exit(1)
})

// Start the application
main()
