import {SteamFriend, EPersonaState} from '../../types/steam.types'
import {UIManager} from '../layout'
import {EventEmitter} from 'events'
import blessed from 'blessed'

export class FriendsScreen extends EventEmitter {
	private ui: UIManager
	private screen: blessed.Widgets.Screen
	private container!: blessed.Widgets.BoxElement
	private friendsList!: blessed.Widgets.ListElement
	private statusBox!: blessed.Widgets.BoxElement
	private helpBox!: blessed.Widgets.BoxElement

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
		const header = blessed.box({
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
			parent: header,
			top: 0,
			left: 1,
			content: '{bold}Friends List{/bold}',
			tags: true,
			style: {
				fg: theme.fg,
			},
		})

		// Friends list
		this.friendsList = blessed.list({
			parent: this.container,
			top: 4,
			left: 1,
			width: '98%',
			height: '70%',
			keys: true,
			mouse: true,
			vi: true,
			style: {
				fg: theme.fg,
				bg: theme.bg,
				selected: {
					fg: theme.selected.fg,
					bg: theme.selected.bg,
				},
				item: {
					hover: {
						bg: theme.border.bg,
					},
				},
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

		// Status bar
		this.statusBox = blessed.box({
			parent: this.container,
			bottom: 3,
			left: 1,
			width: '98%',
			height: 3,
			content: 'Loading friends...',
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
			height: 2,
			content: '[↑/↓] Navigate | [Enter] Chat | [?] Help | [q] Quit',
			style: {
				fg: '#8b929a',
			},
		})

		this.ui.addComponent('friends-container', this.container)
		this.ui.addComponent('friends-list', this.friendsList)
		this.ui.addComponent('friends-status', this.statusBox)
		this.ui.addComponent('friends-help', this.helpBox)

		// Setup key bindings
		this.setupKeyBindings()
	}

	private setupKeyBindings(): void {
		this.friendsList.key('enter', () => {
			const list = this.friendsList as unknown as {
				selected: number
				getItem: (index: number) => string | null
			}
			const selected = list.getItem(list.selected)
			if (selected) {
				this.ui.emit('friendSelected', selected)
			}
		})
	}

	updateFriends(friends: SteamFriend[]): void {
		const items = friends.map(friend => {
			const statusIcon = this.getStatusIcon(friend.personaState)
			const statusColor = this.getStatusColor(friend.personaState)
			return `{${statusColor}-fg}${statusIcon} {/${statusColor}-fg}${friend.personaName}`
		})

		this.friendsList.setItems(items)
		this.ui.render()
	}

	updateStatus(onlineCount: number, totalCount: number): void {
		this.statusBox.setContent(`Online: ${onlineCount} | Total: ${totalCount}`)
		this.ui.render()
	}

	private getStatusIcon(state: EPersonaState): string {
		switch (state) {
			case EPersonaState.Online:
				return '🟢'
			case EPersonaState.Busy:
				return '🔴'
			case EPersonaState.Away:
				return '🌙'
			case EPersonaState.Snooze:
				return '😴'
			case EPersonaState.LookingToTrade:
				return '💱'
			case EPersonaState.LookingToPlay:
				return '🎮'
			case EPersonaState.Offline:
			default:
				return '⚫'
		}
	}

	private getStatusColor(state: EPersonaState): string {
		const theme = this.ui.getTheme()
		switch (state) {
			case EPersonaState.Online:
				return theme.online
			case EPersonaState.Busy:
				return theme.busy
			case EPersonaState.Away:
				return theme.away
			case EPersonaState.Offline:
			default:
				return theme.offline
		}
	}

	getSelectedFriend(): string | null {
		const list = this.friendsList as unknown as {
			selected: number
			getItem: (index: number) => string | null
		}
		const selected = list.getItem(list.selected)
		return selected || null
	}

	destroy(): void {
		this.ui.removeComponent('friends-container')
		this.ui.removeComponent('friends-list')
		this.ui.removeComponent('friends-status')
		this.ui.removeComponent('friends-help')
	}
}
