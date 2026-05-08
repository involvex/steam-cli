import {
	SteamCredentials,
	EPersonaState,
	EFriendRelationship,
	SteamFriend,
	SteamAuthDetails,
} from '../types/steam.types'
import {EventEmitter} from 'events'
import SteamUser from 'steam-user'

interface SteamUserClient {
	logOn(options?: unknown): void
	logOff(): void
	myFriends?: Record<string, number>
	users?: Record<string, unknown>
	accountInfo?: {name: string}
	steamID?: {getSteamID64(): string}
	setPersona(state: unknown, name?: string): void
	addFriend(steamId: string): void
	removeFriend(steamId: string): void
	chat: {
		sendFriendMessage(steamId: string, message: string): void
	}
	on(event: string, listener: (...args: unknown[]) => void): void
	removeListener(event: string, listener: (...args: unknown[]) => void): void
}

export class SteamClient extends EventEmitter {
	private client: SteamUserClient
	private isConnected: boolean = false
	private isLoggedOn: boolean = false

	constructor() {
		super()
		this.client = new SteamUser() as SteamUserClient
		this.setupEventHandlers()
	}

	private setupEventHandlers(): void {
		// Connection events
		this.client.on('connected', () => {
			this.isConnected = true
			this.emit('connected')
		})

		this.client.on('disconnected', (...args: unknown[]) => {
			const eresult = args[0] as number
			this.isConnected = false
			this.isLoggedOn = false
			this.emit('disconnected', eresult)
		})

		// Authentication events
		this.client.on('loggedOn', (...args: unknown[]) => {
			const details = args[0] as SteamAuthDetails
			this.isLoggedOn = true
			this.emit('loggedOn', details)
		})

		this.client.on('loggedOff', (...args: unknown[]) => {
			const eresult = args[0] as number
			this.isLoggedOn = false
			this.emit('loggedOff', eresult)
		})

		this.client.on('error', (...args: unknown[]) => {
			const error = args[0] as Error
			this.emit('error', error)
		})

		// Auth code required (for 2FA or QR code)
		this.client.on('authCodeRequired', (...args: unknown[]) => {
			const code = args[0] as string
			this.emit('authCodeRequired', code)
		})

		// Friends events
		this.client.on('friendsList', () => {
			this.emit('friendsList')
		})

		this.client.on('friend', (...args: unknown[]) => {
			const steamId = args[0] as string
			const relationship = args[1] as number
			this.emit('friend', {steamId, relationship})
		})

		this.client.on('user', (...args: unknown[]) => {
			const steamId = args[0] as string
			const data = args[1] as unknown
			this.emit('user', {steamId, data})
		})

		// Chat events
		this.client.on('friendMessage', (...args: unknown[]) => {
			const steamId = args[0] as string
			const message = args[1] as string
			this.emit('friendMessage', {steamId, message})
		})

		this.client.on('friendTyping', (...args: unknown[]) => {
			const steamId = args[0] as string
			const isTyping = args[1] as boolean
			this.emit('friendTyping', {steamId, isTyping})
		})

		// Account info
		this.client.on('accountInfo', (...args: unknown[]) => {
			const info = args[0] as unknown
			this.emit('accountInfo', info)
		})

		// Refresh token
		this.client.on('refreshToken', (...args: unknown[]) => {
			const token = args[0] as string
			this.emit('refreshToken', token)
		})
	}

	// Authentication methods
	async loginWithQR(): Promise<void> {
		try {
			return new Promise<void>((resolve, reject) => {
				const handleQRCode = (...args: unknown[]) => {
					const qrCode = args[0] as string
					this.client.removeListener('qrCode', handleQRCode)
					this.client.removeListener('error', handleError)
					this.emit('qrCode', qrCode)
					resolve()
				}

				const handleError = (...args: unknown[]) => {
					const error = args[0] as Error
					this.client.removeListener('qrCode', handleQRCode)
					this.client.removeListener('error', handleError)
					reject(error)
				}

				this.client.on('qrCode', handleQRCode)
				this.client.on('error', handleError)

				// Start anonymous login to trigger QR code generation
				this.client.logOn({
					anonymous: true,
				})
			})
		} catch (error) {
			this.emit('error', error)
			throw error
		}
	}

	async loginWithCredentials(credentials: SteamCredentials): Promise<void> {
		try {
			this.client.logOn({
				accountName: credentials.accountName,
				password: credentials.password,
				authCode: credentials.authCode,
				twoFactorCode: credentials.twoFactorCode,
			})
		} catch (error) {
			this.emit('error', error)
			throw error
		}
	}

	async loginWithRefreshToken(refreshToken: string): Promise<void> {
		try {
			this.client.logOn({
				refreshToken,
			})
		} catch (error) {
			this.emit('error', error)
			throw error
		}
	}

	logout(): void {
		this.client.logOff()
	}

	// Friends methods
	getFriends(): Map<string, SteamFriend> {
		const friends = new Map<string, SteamFriend>()
		const myFriends = this.client.myFriends || {}

		for (const [steamId, relationship] of Object.entries(myFriends)) {
			if (relationship === EFriendRelationship.Friend) {
				const friendData = this.client.users?.[steamId] as
					| {
							player_name?: string
							persona_state?: number
							avatar_url_full?: string
					  }
					| undefined
				friends.set(steamId, {
					steamId,
					personaName: friendData?.player_name || 'Unknown',
					personaState: friendData?.persona_state || EPersonaState.Offline,
					avatarUrl: friendData?.avatar_url_full,
					relationship,
				})
			}
		}

		return friends
	}

	getFriendCount(): number {
		return this.getFriends().size
	}

	getOnlineFriends(): Map<string, SteamFriend> {
		const friends = this.getFriends()
		const onlineFriends = new Map<string, SteamFriend>()

		for (const [steamId, friend] of friends.entries()) {
			if (friend.personaState !== EPersonaState.Offline) {
				onlineFriends.set(steamId, friend)
			}
		}

		return onlineFriends
	}

	addFriend(steamId: string): void {
		this.client.addFriend(steamId)
	}

	removeFriend(steamId: string): void {
		this.client.removeFriend(steamId)
	}

	// Chat methods
	sendMessage(steamId: string, message: string): void {
		this.client.chat.sendFriendMessage(steamId, message)
	}

	// Profile methods
	getPersonaName(): string {
		return this.client.accountInfo?.name || 'Unknown'
	}

	getSteamId(): string {
		return this.client.steamID?.getSteamID64() || ''
	}

	setPersonaState(state: EPersonaState): void {
		this.client.setPersona(state)
	}

	setPersonaName(name: string): void {
		this.client.setPersona(name)
	}

	// Utility methods
	isConnectedToSteam(): boolean {
		return this.isConnected
	}

	isLoggedIn(): boolean {
		return this.isLoggedOn
	}

	getSteamClient(): SteamUserClient {
		return this.client
	}
}
