import {
	SteamCredentials,
	SteamAuthDetails,
	AuthSessionData,
} from '../types/steam.types'
import {SteamClient} from './client'
import {EventEmitter} from 'events'

export class SteamAuthManager extends EventEmitter {
	private steamClient: SteamClient
	private currentAuthSession: AuthSessionData | null = null

	constructor(steamClient: SteamClient) {
		super()
		this.steamClient = steamClient
		this.setupAuthHandlers()
	}

	private setupAuthHandlers(): void {
		this.steamClient.on('loggedOn', (details: SteamAuthDetails) => {
			this.emit('authSuccess', details)
		})

		this.steamClient.on('loggedOff', (eresult: number) => {
			this.emit('authFailed', eresult)
		})

		this.steamClient.on('error', (error: Error) => {
			this.emit('authError', error)
		})

		this.steamClient.on('refreshToken', (token: string) => {
			this.emit('newRefreshToken', token)
		})

		this.steamClient.on('qrChallengeUrl', (url: string) => {
			this.emit('qrChallengeUrl', url)
		})
	}

	async loginWithQR(): Promise<void> {
		try {
			this.emit('authStarted')
			await this.steamClient.loginWithQR()
		} catch (error) {
			this.emit('authError', error)
			throw error
		}
	}

	async loginWithCredentials(credentials: SteamCredentials): Promise<void> {
		try {
			this.emit('authStarted')
			await this.steamClient.loginWithCredentials(credentials)
		} catch (error) {
			this.emit('authError', error)
			throw error
		}
	}

	async loginWithRefreshToken(refreshToken: string): Promise<void> {
		try {
			this.emit('authStarted')
			await this.steamClient.loginWithRefreshToken(refreshToken)
		} catch (error) {
			this.emit('authError', error)
			throw error
		}
	}

	logout(): void {
		this.steamClient.logout()
		this.emit('loggedOut')
	}

	isAuthenticated(): boolean {
		return this.steamClient.isLoggedIn()
	}

	getCurrentAuthSession(): AuthSessionData | null {
		return this.currentAuthSession
	}
}
