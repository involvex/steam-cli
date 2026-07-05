import {
	SteamFriend,
	EPersonaState,
	EFriendRelationship,
} from '../types/steam.types'
import {SteamClient} from './client'
import {EventEmitter} from 'events'

export class FriendsManager extends EventEmitter {
	private steamClient: SteamClient
	private friends: Map<string, SteamFriend> = new Map()
	private pendingIncoming: Map<string, SteamFriend> = new Map()
	private pendingOutgoing: Map<string, SteamFriend> = new Map()
	private nicknames: Map<string, string> = new Map()
	private updateInterval?: NodeJS.Timeout

	constructor(steamClient: SteamClient) {
		super()
		this.steamClient = steamClient
		this.setupEventHandlers()
		this.loadNicknames()
	}

	private setupEventHandlers(): void {
		this.steamClient.on('friendsList', () => {
			this.refreshFriendsList()
		})

		this.steamClient.on('friend', ({steamId, relationship}) => {
			this.handleFriendUpdate(steamId, relationship)
		})

		this.steamClient.on('user', ({steamId, data}) => {
			this.handleUserUpdate(steamId, data)
		})
	}

	private refreshFriendsList(): void {
		const steamFriends = this.steamClient.getFriends()
		this.friends = steamFriends
		this.emit('friendsUpdated', this.getFriendsArray())
	}

	private handleFriendUpdate(steamId: string, relationship: number): void {
		const friendData = this.steamClient.getSteamClient().users?.[steamId] as
			| {
					player_name?: string
					persona_state?: EPersonaState
					avatar_url_full?: string
			  }
			| undefined

		const makeFriend = (): SteamFriend => ({
			steamId,
			personaName: friendData?.player_name || 'Unknown',
			personaState: friendData?.persona_state || EPersonaState.Offline,
			avatarUrl: friendData?.avatar_url_full,
			relationship,
		})

		if (relationship === EFriendRelationship.Friend) {
			// Remove from pending if it was there
			this.pendingIncoming.delete(steamId)
			this.pendingOutgoing.delete(steamId)
			if (friendData) {
				this.friends.set(steamId, makeFriend())
				this.emit('friendAdded', this.friends.get(steamId))
			}
		} else if (relationship === EFriendRelationship.None) {
			this.friends.delete(steamId)
			this.pendingIncoming.delete(steamId)
			this.pendingOutgoing.delete(steamId)
			this.emit('friendRemoved', steamId)
		} else if (relationship === EFriendRelationship.Blocked) {
			this.friends.delete(steamId)
			this.pendingIncoming.delete(steamId)
			this.pendingOutgoing.delete(steamId)
			this.emit('friendBlocked', steamId)
		} else if (relationship === EFriendRelationship.RequestRecipient) {
			const request = makeFriend()
			this.pendingIncoming.set(steamId, request)
			this.emit('friendRequestReceived', request)
		} else if (relationship === EFriendRelationship.RequestInitiator) {
			const request = makeFriend()
			this.pendingOutgoing.set(steamId, request)
			this.emit('friendRequestSent', request)
		}

		this.emit('friendsUpdated', this.getFriendsArray())
	}

	private handleUserUpdate(
		steamId: string,
		data: {
			player_name?: string
			persona_state?: number
			avatar_url_full?: string
			game_name?: string
		},
	): void {
		if (this.friends.has(steamId)) {
			const friend = this.friends.get(steamId)!
			friend.personaName = data.player_name || friend.personaName
			friend.personaState = data.persona_state || friend.personaState
			friend.avatarUrl = data.avatar_url_full || friend.avatarUrl
			if (data.game_name) {
				friend.gamePlayed = data.game_name
			} else if (data.persona_state !== undefined) {
				// If persona state changed and no game, clear game played
				friend.gamePlayed = undefined
			}
			this.friends.set(steamId, friend)
			this.emit('friendUpdated', friend)
		}
	}

	getFriends(): Map<string, SteamFriend> {
		return this.friends
	}

	getFriendsArray(): SteamFriend[] {
		return Array.from(this.friends.values())
	}

	getOnlineFriends(): SteamFriend[] {
		return this.getFriendsArray().filter(
			friend => friend.personaState !== EPersonaState.Offline,
		)
	}

	getFriend(steamId: string): SteamFriend | undefined {
		return this.friends.get(steamId)
	}

	getFriendCount(): number {
		return this.friends.size
	}

	getOnlineCount(): number {
		return this.getOnlineFriends().length
	}

	searchFriends(query: string): SteamFriend[] {
		const lowerQuery = query.toLowerCase()
		return this.getFriendsArray().filter(friend =>
			friend.personaName.toLowerCase().includes(lowerQuery),
		)
	}

	sortFriends(by: 'name' | 'status'): SteamFriend[] {
		const friends = this.getFriendsArray()

		if (by === 'name') {
			return friends.sort((a, b) => a.personaName.localeCompare(b.personaName))
		} else if (by === 'status') {
			return friends.sort((a, b) => {
				// Sort by status (online first), then by name
				const statusOrder = [
					EPersonaState.Online,
					EPersonaState.LookingToPlay,
					EPersonaState.LookingToTrade,
					EPersonaState.Away,
					EPersonaState.Busy,
					EPersonaState.Snooze,
					EPersonaState.Offline,
				]

				const aStatusIndex = statusOrder.indexOf(a.personaState)
				const bStatusIndex = statusOrder.indexOf(b.personaState)

				if (aStatusIndex !== bStatusIndex) {
					return aStatusIndex - bStatusIndex
				}

				return a.personaName.localeCompare(b.personaName)
			})
		}

		return friends
	}

	addFriend(steamId: string): void {
		this.steamClient.addFriend(steamId)
	}

	removeFriend(steamId: string): void {
		this.steamClient.removeFriend(steamId)
	}

	acceptFriendRequest(steamId: string): void {
		this.steamClient.addFriend(steamId)
	}

	declineFriendRequest(steamId: string): void {
		this.steamClient.removeFriend(steamId)
		this.pendingIncoming.delete(steamId)
	}

	cancelFriendRequest(steamId: string): void {
		this.steamClient.removeFriend(steamId)
		this.pendingOutgoing.delete(steamId)
	}

	blockUser(steamId: string): void {
		this.steamClient.blockUser(steamId)
		this.friends.delete(steamId)
		this.emit('friendsUpdated', this.getFriendsArray())
	}

	unblockUser(steamId: string): void {
		this.steamClient.unblockUser(steamId)
	}

	isBlocked(steamId: string): boolean {
		const friend = this.friends.get(steamId)
		return friend?.relationship === EFriendRelationship.Blocked
	}

	getPendingIncoming(): SteamFriend[] {
		return Array.from(this.pendingIncoming.values())
	}

	getPendingOutgoing(): SteamFriend[] {
		return Array.from(this.pendingOutgoing.values())
	}

	setNickname(steamId: string, nickname: string): void {
		this.steamClient.setNickname(steamId, nickname)
		if (nickname) {
			this.nicknames.set(steamId, nickname)
		} else {
			this.nicknames.delete(steamId)
		}
		this.emit('friendsUpdated', this.getFriendsArray())
	}

	getNickname(steamId: string): string | undefined {
		return this.nicknames.get(steamId)
	}

	private loadNicknames(): void {
		const nicknames = this.steamClient.getNicknames()
		for (const [steamId, nickname] of Object.entries(nicknames)) {
			this.nicknames.set(steamId, nickname)
		}
	}

	startAutoRefresh(intervalMs: number = 30000): void {
		this.stopAutoRefresh()
		this.updateInterval = setInterval(() => {
			this.refreshFriendsList()
		}, intervalMs)
	}

	stopAutoRefresh(): void {
		if (this.updateInterval) {
			clearInterval(this.updateInterval)
			this.updateInterval = undefined
		}
	}
}
