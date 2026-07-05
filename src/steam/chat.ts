import {SteamMessage, EChatEntryType} from '../types/steam.types'
import {SteamClient} from './client'
import {EventEmitter} from 'events'

export class ChatManager extends EventEmitter {
	private steamClient: SteamClient
	private conversations: Map<string, SteamMessage[]> = new Map()
	private typingIndicators: Map<string, boolean> = new Map()
	private unreadCounts: Map<string, number> = new Map()

	constructor(steamClient: SteamClient) {
		super()
		this.steamClient = steamClient
		this.setupEventHandlers()
	}

	private setupEventHandlers(): void {
		this.steamClient.on(
			'friendMessage',
			({steamId, message}: {steamId: string; message: string}) => {
				this.handleIncomingMessage(steamId, message)
			},
		)

		this.steamClient.on(
			'friendTyping',
			({steamId, isTyping}: {steamId: string; isTyping: boolean}) => {
				this.handleTypingIndicator(steamId, isTyping)
			},
		)
	}

	private handleIncomingMessage(steamId: string, message: string): void {
		const chatMessage: SteamMessage = {
			steamId,
			message,
			timestamp: new Date(),
			isOutgoing: false,
			entryType: EChatEntryType.ChatMsg,
		}

		this.addMessageToConversation(steamId, chatMessage)
		this.incrementUnreadCount(steamId)
		this.emit('messageReceived', chatMessage)
	}

	private handleTypingIndicator(steamId: string, isTyping: boolean): void {
		this.typingIndicators.set(steamId, isTyping)
		this.emit('typingIndicator', {steamId, isTyping})
	}

	private addMessageToConversation(
		steamId: string,
		message: SteamMessage,
	): void {
		if (!this.conversations.has(steamId)) {
			this.conversations.set(steamId, [])
		}

		const conversation = this.conversations.get(steamId)!
		conversation.push(message)

		// Limit conversation history
		const MAX_HISTORY = 100
		if (conversation.length > MAX_HISTORY) {
			conversation.splice(0, conversation.length - MAX_HISTORY)
		}
	}

	private incrementUnreadCount(steamId: string): void {
		const currentCount = this.unreadCounts.get(steamId) || 0
		this.unreadCounts.set(steamId, currentCount + 1)
	}

	sendMessage(steamId: string, message: string): void {
		const chatMessage: SteamMessage = {
			steamId,
			message,
			timestamp: new Date(),
			isOutgoing: true,
			entryType: EChatEntryType.ChatMsg,
		}

		this.addMessageToConversation(steamId, chatMessage)
		this.steamClient.sendMessage(steamId, message)
		this.emit('messageSent', chatMessage)
	}

	getConversation(steamId: string): SteamMessage[] {
		return this.conversations.get(steamId) || []
	}

	getAllConversations(): Map<string, SteamMessage[]> {
		return this.conversations
	}

	getConversationCount(): number {
		return this.conversations.size
	}

	getUnreadCount(steamId: string): number {
		return this.unreadCounts.get(steamId) || 0
	}

	getTotalUnreadCount(): number {
		let total = 0
		for (const count of this.unreadCounts.values()) {
			total += count
		}
		return total
	}

	markAsRead(steamId: string): void {
		this.unreadCounts.set(steamId, 0)
		this.emit('conversationRead', steamId)
	}

	markAllAsRead(): void {
		for (const steamId of this.conversations.keys()) {
			this.markAsRead(steamId)
		}
	}

	isTyping(steamId: string): boolean {
		return this.typingIndicators.get(steamId) || false
	}

	searchMessages(steamId: string, query: string): SteamMessage[] {
		const conversation = this.getConversation(steamId)
		const lowerQuery = query.toLowerCase()

		return conversation.filter(msg =>
			msg.message.toLowerCase().includes(lowerQuery),
		)
	}

	clearConversation(steamId: string): void {
		this.conversations.set(steamId, [])
		this.emit('conversationCleared', steamId)
	}

	clearAllConversations(): void {
		for (const steamId of this.conversations.keys()) {
			this.clearConversation(steamId)
		}
	}
}
