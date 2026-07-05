import {SteamMessage} from '../../types/steam.types'
import {UIManager} from '../layout'
import {EventEmitter} from 'events'
import blessed from 'blessed'

export class ChatScreen extends EventEmitter {
	private ui: UIManager
	private screen: blessed.Widgets.Screen
	private container!: blessed.Widgets.BoxElement
	private chatWindow!: blessed.Widgets.BoxElement
	private messageInput!: blessed.Widgets.TextareaElement
	private sendButton!: blessed.Widgets.ButtonElement
	private statusBox!: blessed.Widgets.BoxElement
	private helpBox!: blessed.Widgets.BoxElement
	private friendName: string = ''
	private typingTimeout: ReturnType<typeof setTimeout> | null = null

	constructor(ui: UIManager) {
		super()
		this.ui = ui
		this.screen = ui.getScreen()
		this.createScreen()
	}

	private createScreen(): void {
		const theme = this.ui.getTheme()

		// Main container
		this.container = blessed.box({
			parent: this.screen,
			top: 0,
			left: 0,
			width: '100%',
			height: '100%',
		})

		// Header
		blessed.box({
			parent: this.container,
			top: 0,
			left: 0,
			width: '100%',
			height: 3,
			border: {
				type: 'line',
			},
			style: {
				fg: theme.fg,
				bg: theme.bg,
				border: {
					fg: theme.border.fg,
				},
			},
		})

		blessed.text({
			parent: this.container,
			top: 1,
			left: 1,
			content: '{bold}Chat{/bold}',
			tags: true,
			style: {
				fg: theme.fg,
			},
		})

		// Chat window
		this.chatWindow = blessed.box({
			parent: this.container,
			top: 4,
			left: 1,
			width: '98%',
			height: '70%',
			scrollable: true,
			alwaysScroll: true,
			mouse: true,
			keys: true,
			style: {
				fg: theme.fg,
				bg: theme.bg,
			},
			border: {
				type: 'line',
			},
			scrollbar: {
				ch: '│',
				style: {
					fg: theme.border.fg,
				},
			},
		})

		// Message input
		this.messageInput = blessed.textbox({
			parent: this.container,
			bottom: 5,
			left: 1,
			width: '80%',
			height: 3,
			input: true,
			keys: true,
			mouse: true,
			style: {
				fg: theme.fg,
				bg: theme.bg,
				focus: {
					bg: theme.border.bg,
				},
			},
			border: {
				type: 'line',
			},
		})

		// Send button
		this.sendButton = blessed.button({
			parent: this.container,
			bottom: 5,
			right: 1,
			width: 15,
			height: 3,
			content: 'Send',
			style: {
				fg: theme.fg,
				bg: theme.bg,
				focus: {
					bg: theme.selected.bg,
					fg: theme.selected.fg,
				},
				hover: {
					bg: theme.border.bg,
				},
			},
			border: {
				type: 'line',
			},
		})

		// Status bar
		this.statusBox = blessed.box({
			parent: this.container,
			bottom: 2,
			left: 1,
			width: '98%',
			height: 2,
			content: 'No active conversation',
			style: {
				fg: theme.fg,
			},
		})

		// Help box
		this.helpBox = blessed.box({
			parent: this.container,
			bottom: 0,
			left: 1,
			width: '98%',
			height: 1,
			content: '[Enter] Send | [Esc] Back | [?] Help | [q] Quit',
			style: {
				fg: '#8b929a',
			},
		})

		this.ui.addComponent('chat-container', this.container)
		this.ui.addComponent('chat-window', this.chatWindow)
		this.ui.addComponent('chat-input', this.messageInput)
		this.ui.addComponent('chat-send', this.sendButton)
		this.ui.addComponent('chat-status', this.statusBox)
		this.ui.addComponent('chat-help', this.helpBox)

		// Setup key bindings
		this.setupKeyBindings()
	}

	private setupKeyBindings(): void {
		this.messageInput.key('enter', () => {
			const message = this.messageInput.getValue()
			if (message.trim()) {
				this.emit('sendMessage', message)
				this.messageInput.clearValue()
			}
		})

		this.sendButton.on('press', () => {
			const message = this.messageInput.getValue()
			if (message.trim()) {
				this.emit('sendMessage', message)
				this.messageInput.clearValue()
			}
		})

		this.messageInput.key('escape', () => {
			this.emit('back')
		})
	}

	addMessage(message: SteamMessage): void {
		const timestamp = this.formatTimestamp(message.timestamp)
		const sender = message.isOutgoing ? 'You' : 'Friend'
		const prefix = message.isOutgoing
			? '{green-fg}➜{/green-fg}'
			: '{blue-fg}➤{/blue-fg}'

		const messageText = `{grey-fg}[${timestamp}]{/grey-fg} ${prefix} {bold}${sender}:{/bold} ${message.message}`

		this.chatWindow.pushLine(messageText)
		this.ui.render()
	}

	clearChat(): void {
		this.chatWindow.setContent('')
		this.ui.render()
	}

	updateStatus(status: string): void {
		this.statusBox.setContent(status)
		this.ui.render()
	}

	setConversationTitle(title: string): void {
		this.friendName = title
		this.updateStatus(`Chatting with: ${title}`)
	}

	setTypingIndicator(isTyping: boolean): void {
		if (this.typingTimeout) {
			clearTimeout(this.typingTimeout)
			this.typingTimeout = null
		}

		if (isTyping) {
			this.statusBox.setContent(
				`{cyan-fg}${this.friendName} is typing...{/cyan-fg}`,
			)
			this.ui.render()
			this.typingTimeout = setTimeout(() => {
				this.statusBox.setContent(`Chatting with: ${this.friendName}`)
				this.ui.render()
				this.typingTimeout = null
			}, 5000)
		} else {
			this.statusBox.setContent(`Chatting with: ${this.friendName}`)
			this.ui.render()
		}
	}

	private formatTimestamp(date: Date): string {
		const hours = date.getHours().toString().padStart(2, '0')
		const minutes = date.getMinutes().toString().padStart(2, '0')
		return `${hours}:${minutes}`
	}

	focusInput(): void {
		this.messageInput.focus()
	}

	showLoadingHistory(): void {
		this.chatWindow.setContent(
			'{center}{grey-fg}Loading history...{/grey-fg}{/center}',
		)
		this.ui.render()
	}

	hideLoadingHistory(): void {
		this.chatWindow.setContent('')
		this.ui.render()
	}

	destroy(): void {
		if (this.typingTimeout) {
			clearTimeout(this.typingTimeout)
		}
		this.ui.removeComponent('chat-container')
		this.ui.removeComponent('chat-window')
		this.ui.removeComponent('chat-input')
		this.ui.removeComponent('chat-send')
		this.ui.removeComponent('chat-status')
		this.ui.removeComponent('chat-help')
	}
}
