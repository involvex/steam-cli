import {
	SteamCredentials,
	EPersonaState,
	EFriendRelationship,
	SteamFriend,
} from '../types/steam.types'
import {LoginSession, EAuthTokenPlatformType} from 'steam-session'
import {HttpClient} from '@doctormckay/stdlib/http'
import {logger} from '../utils/logger'
import {EventEmitter} from 'events'
import SteamUser from 'steam-user'

const WEBAPI_BASE = 'https://api.steampowered.com'
const GET_REQUESTS = ['IAuthenticationService/GetPasswordRSAPublicKey/v1']
const API_HEADERS = {
	accept: 'application/json, text/plain, */*',
	'sec-fetch-site': 'cross-site',
	'sec-fetch-mode': 'cors',
	'sec-fetch-dest': 'empty',
}

class WebApiTransport {
	private _client: HttpClient

	constructor(client: HttpClient) {
		this._client = client
	}

	async sendRequest(request: {
		apiInterface: string
		apiMethod: string
		apiVersion: number
		accessToken?: string
		requestData?: Buffer
		headers?: Record<string, string>
	}): Promise<{
		result?: number
		errorMessage?: string
		responseData?: unknown
	}> {
		const urlPath = `I${request.apiInterface}Service/${request.apiMethod}/v${request.apiVersion}`
		const url = `${WEBAPI_BASE}/${urlPath}/`
		const method = GET_REQUESTS.includes(urlPath) ? 'GET' : 'POST'
		const headers = {...API_HEADERS, ...(request.headers || {})}
		const queryString: Record<string, string> = {}
		const form: Record<string, string> = {}

		if (request.accessToken) {
			queryString.access_token = request.accessToken
		}
		if (request.requestData && request.requestData.length > 0) {
			;(method === 'GET' ? queryString : form).input_protobuf_encoded =
				request.requestData.toString('base64')
		}

		const requestOptions: Record<string, unknown> = {
			method,
			url,
			headers,
			queryString,
		}
		if (method === 'POST' && Object.keys(form).length > 0) {
			requestOptions.multipartForm =
				HttpClient.simpleObjectToMultipartForm(form)
		}

		const result = await this._client.request(requestOptions as never)
		if (result.statusCode < 200 || result.statusCode >= 300) {
			const err = new Error(`WebAPI error ${result.statusCode}`)
			;(err as unknown as {code: number}).code = result.statusCode
			throw err
		}

		const apiResponse: {
			result?: number
			errorMessage?: string
			responseData?: unknown
		} = {}
		const eresultHeader = result.headers['x-eresult']
		const errorMessageHeader = result.headers['x-error_message']

		if (typeof eresultHeader === 'string') {
			apiResponse.result = parseInt(eresultHeader)
		}
		if (typeof errorMessageHeader === 'string') {
			apiResponse.errorMessage = errorMessageHeader
		}

		const resultBody = result.jsonBody || result.textBody || result.rawBody
		const isMeaningfulJsonBody =
			result.jsonBody && Object.keys(result.jsonBody).length > 0
		if (
			resultBody &&
			(isMeaningfulJsonBody || (resultBody as Buffer).length > 0)
		) {
			apiResponse.responseData = resultBody
		}

		return apiResponse
	}

	close(): void {}
}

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
	blockUser(steamId: string): void
	unblockUser(steamId: string): void
	setNickname(steamId: string, nickname: string): void
	getNicknames(): Record<string, string>
	chat: {
		sendFriendMessage(steamId: string, message: string): void
	}
	getChatHistory(
		steamId: string,
		callback: (
			err: Error | null,
			messages?: Array<{
				steamid: string
				timestamp: Date
				message: string
				unread: boolean
			}>,
		) => void,
	): void
	on(event: string, listener: (...args: unknown[]) => void): void
}

export class SteamClient extends EventEmitter {
	private client: SteamUserClient
	private isConnected: boolean = false
	private isLoggedOn: boolean = false
	private qrLoginSession: LoginSession | null = null

	constructor() {
		super()
		this.client = new SteamUser({
			protocol: 1, // EConnectionProtocol.TCP - WebSocket connections time out on this network
		}) as unknown as SteamUserClient
		this.setupEventHandlers()
	}

	private setupEventHandlers(): void {
		// Connection events
		this.client.on('connected', () => {
			logger.info('[steam-user] connected')
			this.isConnected = true
			this.emit('connected')
		})

		this.client.on('disconnected', (...args: unknown[]) => {
			const eresult = args[0] as number
			logger.info(`[steam-user] disconnected: ${eresult}`)
			this.isConnected = false
			this.isLoggedOn = false
			this.emit('disconnected', eresult)
		})

		// Authentication events
		this.client.on('loggedOn', (...args: unknown[]) => {
			logger.info('[steam-user] loggedOn')
			this.isLoggedOn = true
			this.emit('loggedOn', args[0])
		})

		this.client.on('loggedOff', (...args: unknown[]) => {
			const eresult = args[0] as number
			logger.info(`[steam-user] loggedOff: ${eresult}`)
			this.isLoggedOn = false
			this.emit('loggedOff', eresult)
		})

		this.client.on('error', (...args: unknown[]) => {
			const error = args[0] as Error
			logger.error(`[steam-user] error: ${error.message}`)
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
			// Cancel any existing QR login session
			if (this.qrLoginSession) {
				this.qrLoginSession.cancelLoginAttempt()
				this.qrLoginSession = null
			}

			// Create a new login session using steam-session
			// Use SteamClient platform for proper token audience, but force HTTP transport
			// (the default WebSocket CM transport hangs on some networks)
			const webClient = new HttpClient({})
			this.qrLoginSession = new LoginSession(
				EAuthTokenPlatformType.SteamClient,
				{
					transport: new WebApiTransport(webClient),
				},
			)

			// Set up event listeners BEFORE starting the login
			this.qrLoginSession.on('authenticated', async () => {
				try {
					const refreshToken = this.qrLoginSession?.refreshToken
					if (refreshToken) {
						this.emit('refreshToken', refreshToken)
						this.client.logOn({refreshToken})
					}
				} catch (error) {
					this.emit('error', error as Error)
				}
			})

			this.qrLoginSession.on('polling', () => {
				// Polling started, waiting for user to scan QR code
			})

			this.qrLoginSession.on('error', (error: Error) => {
				this.emit('error', error)
			})

			this.qrLoginSession.on('timeout', () => {
				this.emit('error', new Error('QR login timed out. Please try again.'))
			})

			// Start QR login - this returns the challenge URL for the QR code
			const response = await this.qrLoginSession.startWithQR()

			if (response.qrChallengeUrl) {
				this.emit('qrChallengeUrl', response.qrChallengeUrl)
			}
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
		// Cancel any pending QR login session
		if (this.qrLoginSession) {
			this.qrLoginSession.cancelLoginAttempt()
			this.qrLoginSession = null
		}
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

	blockUser(steamId: string): void {
		this.client.blockUser(steamId)
	}

	unblockUser(steamId: string): void {
		this.client.unblockUser(steamId)
	}

	setNickname(steamId: string, nickname: string): void {
		this.client.setNickname(steamId, nickname)
	}

	getNicknames(): Record<string, string> {
		return this.client.getNicknames() || {}
	}

	// Chat methods
	sendMessage(steamId: string, message: string): void {
		this.client.chat.sendFriendMessage(steamId, message)
	}

	getChatHistory(
		steamId: string,
	): Promise<
		Array<{steamid: string; timestamp: Date; message: string; unread: boolean}>
	> {
		return new Promise((resolve, reject) => {
			this.client.getChatHistory(steamId, (err, messages) => {
				if (err) {
					reject(err)
				} else {
					resolve(messages || [])
				}
			})
		})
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
