import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'fs'
import {SteamMessage, EChatEntryType} from '../types/steam.types'
import {SteamClient} from './client'
import {EventEmitter} from 'events'
import {join} from 'path'

const MAX_HISTORY = 100
const CONVERSATIONS_DIR = join(process.cwd(), '.steam-conversations')

export class ChatManager extends EventEmitter {
	private steamClient: SteamClient
	private conversations: Map<string, SteamMessage[]> = new Map()
	private typingIndicators: Map<string, boolean> = new Map()
	private unreadCounts: Map<string, number> = new Map()

	constructor(steamClient: SteamClient) {
		super()
		this.steamClient = steamClient
		this.ensureConversationsDir()
		this.setupEventHandlers()
	}

	private ensureConversationsDir(): void {
		if (!existsSync(CONVERSATIONS_DIR)) {
			mkdirSync(CONVERSATIONS_DIR, {recursive: true})
		}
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
		this.saveConversation(steamId)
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

		if (conversation.length > MAX_HISTORY) {
			conversation.splice(0, conversation.length - MAX_HISTORY)
		}
	}

	private incrementUnreadCount(steamId: string): void {
		const currentCount = this.unreadCounts.get(steamId) || 0
		this.unreadCounts.set(steamId, currentCount + 1)
	}

	private getConversationPath(steamId: string): string {
		return join(CONVERSATIONS_DIR, `${steamId}.json`)
	}

	saveConversation(steamId: string): void {
		try {
			const conversation = this.conversations.get(steamId)
			if (!conversation) return

			const data = JSON.stringify(
				conversation.map(m => ({
					...m,
					timestamp: m.timestamp.toISOString(),
				})),
			)
			writeFileSync(this.getConversationPath(steamId), data, 'utf-8')
		} catch {
			// Silently fail - not critical
		}
	}

	loadConversation(steamId: string): SteamMessage[] {
		try {
			const path = this.getConversationPath(steamId)
			if (existsSync(path)) {
				const data = readFileSync(path, 'utf-8')
				const parsed = JSON.parse(data) as Array<
					Omit<SteamMessage, 'timestamp'> & {timestamp: string}
				>
				return parsed.map(m => ({
					...m,
					timestamp: new Date(m.timestamp),
				}))
			}
		} catch {
			// Silently fail - return empty
		}
		return []
	}

	async loadHistory(steamId: string): Promise<SteamMessage[]> {
		// First, load from disk if available
		const diskMessages = this.loadConversation(steamId)

		// Try to fetch from Steam API
		try {
			const steamMessages = await this.steamClient.getChatHistory(steamId)
			const history: SteamMessage[] = steamMessages.map(m => ({
				steamId: m.steamid,
				message: m.message,
				timestamp: m.timestamp,
				isOutgoing: m.steamid === this.steamClient.getSteamId(),
				entryType: EChatEntryType.ChatMsg,
			}))

			// Merge: prefer Steam API messages, dedupe by timestamp+message
			const merged = this.mergeMessages(diskMessages, history)
			this.conversations.set(steamId, merged)
			this.saveConversation(steamId)
			return merged
		} catch {
			// Steam API failed, use disk messages
			if (diskMessages.length > 0) {
				this.conversations.set(steamId, diskMessages)
			}
			return diskMessages
		}
	}

	private mergeMessages(
		disk: SteamMessage[],
		steam: SteamMessage[],
	): SteamMessage[] {
		const seen = new Set<string>()
		const merged: SteamMessage[] = []

		const makeKey = (m: SteamMessage) =>
			`${m.steamId}|${m.timestamp.getTime()}|${m.message}`

		// Add steam messages first (more authoritative)
		for (const msg of steam) {
			const key = makeKey(msg)
			if (!seen.has(key)) {
				seen.add(key)
				merged.push(msg)
			}
		}

		// Add disk messages not in steam
		for (const msg of disk) {
			const key = makeKey(msg)
			if (!seen.has(key)) {
				seen.add(key)
				merged.push(msg)
			}
		}

		// Sort by timestamp
		merged.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())

		// Limit
		if (merged.length > MAX_HISTORY) {
			return merged.slice(merged.length - MAX_HISTORY)
		}

		return merged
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
		this.saveConversation(steamId)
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
