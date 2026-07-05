import {
	SteamAuthDetails,
	SteamFriend,
	SteamMessage,
	TypingIndicatorData,
} from '../types/steam.types'
import {FriendsManager} from './friends'
import {SteamAuthManager} from './auth'
import {SteamClient} from './client'
import {EventEmitter} from 'events'
import {ChatManager} from './chat'

export class SteamEventManager extends EventEmitter {
	private steamClient: SteamClient
	private friendsManager: FriendsManager
	private chatManager: ChatManager
	private authManager: SteamAuthManager

	constructor(steamClient: SteamClient) {
		super()
		this.steamClient = steamClient
		this.friendsManager = new FriendsManager(steamClient)
		this.chatManager = new ChatManager(steamClient)
		this.authManager = new SteamAuthManager(steamClient)
		this.setupGlobalHandlers()
	}

	private setupGlobalHandlers(): void {
		// Forward auth events
		this.authManager.on('authStarted', () => {
			this.emit('authStarted')
		})

		this.authManager.on('authSuccess', (details: SteamAuthDetails) => {
			this.emit('authSuccess', details)
		})

		this.authManager.on('authFailed', (error: number) => {
			this.emit('authFailed', error)
		})

		this.authManager.on('authError', (error: Error) => {
			this.emit('authError', error)
		})

		this.authManager.on('newRefreshToken', (token: string) => {
			this.emit('newRefreshToken', token)
		})

		this.authManager.on('loggedOut', () => {
			this.emit('loggedOut')
		})

		this.authManager.on('qrChallengeUrl', (url: string) => {
			this.emit('qrChallengeUrl', url)
		})

		// Forward friends events
		this.friendsManager.on('friendsUpdated', (friends: SteamFriend[]) => {
			this.emit('friendsUpdated', friends)
		})

		this.friendsManager.on('friendAdded', (friend: SteamFriend) => {
			this.emit('friendAdded', friend)
		})

		this.friendsManager.on('friendRemoved', (steamId: string) => {
			this.emit('friendRemoved', steamId)
		})

		this.friendsManager.on('friendUpdated', (friend: SteamFriend) => {
			this.emit('friendUpdated', friend)
		})

		this.friendsManager.on('friendRequestReceived', (friend: SteamFriend) => {
			this.emit('friendRequestReceived', friend)
		})

		this.friendsManager.on('friendRequestSent', (friend: SteamFriend) => {
			this.emit('friendRequestSent', friend)
		})

		// Forward chat events
		this.chatManager.on('messageReceived', (message: SteamMessage) => {
			this.emit('messageReceived', message)
		})

		this.chatManager.on('messageSent', (message: SteamMessage) => {
			this.emit('messageSent', message)
		})

		this.chatManager.on('typingIndicator', (data: TypingIndicatorData) => {
			this.emit('typingIndicator', data)
		})

		this.chatManager.on('conversationRead', (steamId: string) => {
			this.emit('conversationRead', steamId)
		})

		this.chatManager.on('conversationCleared', (steamId: string) => {
			this.emit('conversationCleared', steamId)
		})

		// Forward connection events
		this.steamClient.on('connected', () => {
			this.emit('connected')
		})

		this.steamClient.on('disconnected', (eresult: number) => {
			this.emit('disconnected', eresult)
		})

		this.steamClient.on('loggedOff', (eresult: number) => {
			this.emit('loggedOff', eresult)
		})

		this.steamClient.on('error', (error: Error) => {
			this.emit('error', error)
		})
	}

	getSteamClient(): SteamClient {
		return this.steamClient
	}

	getFriendsManager(): FriendsManager {
		return this.friendsManager
	}

	getChatManager(): ChatManager {
		return this.chatManager
	}

	getAuthManager(): SteamAuthManager {
		return this.authManager
	}
}
