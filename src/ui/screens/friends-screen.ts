import {SteamFriend, EPersonaState} from '../../types/steam.types'
import {UIManager} from '../layout'
import {EventEmitter} from 'events'
import blessed from 'blessed'

export class FriendsScreen extends EventEmitter {
	private ui: UIManager
	private screen: blessed.Widgets.Screen
	private container!: blessed.Widgets.BoxElement
	private friendsList!: blessed.Widgets.ListElement
	private searchInput!: blessed.Widgets.TextboxElement
	private statusBox!: blessed.Widgets.BoxElement
	private helpBox!: blessed.Widgets.BoxElement
	private friends: SteamFriend[] = []
	private filteredFriends: SteamFriend[] = []
	private filter: string = ''
	private sortBy: 'name' | 'status' = 'status'
	private unreadCounts?: Map<string, number>
	private showingRequests: boolean = false
	private pendingIncoming: SteamFriend[] = []
	private pendingOutgoing: SteamFriend[] = []
	private nicknames: Map<string, string> = new Map()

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

		// Search input (hidden by default)
		this.searchInput = blessed.textbox({
			parent: this.container,
			top: 3,
			left: 1,
			width: '98%',
			height: 3,
			input: true,
			keys: true,
			mouse: true,
			hidden: true,
			style: {
				fg: theme.fg,
				bg: theme.bg,
			},
			border: {
				type: 'line',
			},
		})

		// Friends list
		this.friendsList = blessed.list({
			parent: this.container,
			top: 6,
			left: 1,
			width: '98%',
			height: '68%',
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
			content:
				'[/] Search | [o] Sort | [p] Requests | [Enter] Chat | [v] Profile | [n] Nickname | [b] Block | [?] Help | [q] Quit',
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
			if (this.showingRequests) {
				this.handleRequestAction('accept')
			} else {
				const list = this.friendsList as unknown as {
					selected: number
				}
				const selectedIndex = list.selected
				const displayList =
					this.filteredFriends.length > 0 ? this.filteredFriends : this.friends
				if (selectedIndex >= 0 && selectedIndex < displayList.length) {
					const friend = displayList[selectedIndex]
					this.emit('friendSelected', friend.steamId)
				}
			}
		})

		this.friendsList.key('/', () => {
			if (!this.showingRequests) {
				this.showSearch()
			}
		})

		this.friendsList.key('o', () => {
			if (!this.showingRequests) {
				this.toggleSort()
			}
		})

		this.friendsList.key('C-u', () => {
			if (!this.showingRequests) {
				this.clearFilter()
			}
		})

		this.friendsList.key('p', () => {
			this.toggleRequestsView()
		})

		this.friendsList.key('d', () => {
			if (this.showingRequests) {
				this.handleRequestAction('decline')
			}
		})

		this.friendsList.key('c', () => {
			if (this.showingRequests) {
				this.handleRequestAction('cancel')
			}
		})

		this.friendsList.key('b', () => {
			if (!this.showingRequests) {
				this.blockSelectedFriend()
			}
		})

		this.friendsList.key('v', () => {
			if (!this.showingRequests) {
				this.viewSelectedProfile()
			}
		})

		this.friendsList.key('n', () => {
			if (!this.showingRequests) {
				this.setNicknameForSelected()
			}
		})

		// Search input key bindings
		this.searchInput.key('enter', () => {
			const query = this.searchInput.getValue()
			this.applyFilter(query)
			this.hideSearch()
		})

		this.searchInput.key('escape', () => {
			this.hideSearch()
		})
	}

	private handleRequestAction(action: 'accept' | 'decline' | 'cancel'): void {
		const list = this.friendsList as unknown as {
			selected: number
		}
		const selectedIndex = list.selected
		const requests =
			this.pendingIncoming.length > 0
				? this.pendingIncoming
				: this.pendingOutgoing
		if (selectedIndex >= 0 && selectedIndex < requests.length) {
			const friend = requests[selectedIndex]
			this.emit(`friendRequest${action}`, friend.steamId)
		}
	}

	private blockSelectedFriend(): void {
		const list = this.friendsList as unknown as {selected: number}
		const selectedIndex = list.selected
		const displayList =
			this.filteredFriends.length > 0 ? this.filteredFriends : this.friends
		if (selectedIndex >= 0 && selectedIndex < displayList.length) {
			const friend = displayList[selectedIndex]
			this.emit('blockUser', friend.steamId)
		}
	}

	private viewSelectedProfile(): void {
		const list = this.friendsList as unknown as {selected: number}
		const selectedIndex = list.selected
		const displayList =
			this.filteredFriends.length > 0 ? this.filteredFriends : this.friends
		if (selectedIndex >= 0 && selectedIndex < displayList.length) {
			const friend = displayList[selectedIndex]
			this.emit('viewProfile', friend)
		}
	}

	private setNicknameForSelected(): void {
		const list = this.friendsList as unknown as {selected: number}
		const selectedIndex = list.selected
		const displayList =
			this.filteredFriends.length > 0 ? this.filteredFriends : this.friends
		if (selectedIndex >= 0 && selectedIndex < displayList.length) {
			const friend = displayList[selectedIndex]
			this.emit('setNickname', friend.steamId)
		}
	}

	private toggleRequestsView(): void {
		this.showingRequests = !this.showingRequests
		if (this.showingRequests) {
			this.renderRequests()
		} else {
			this.renderFriends()
		}
	}

	private renderRequests(): void {
		const items: string[] = []

		if (this.pendingIncoming.length > 0) {
			items.push(
				`{bold}{yellow-fg}Incoming Requests ({yellow-fg}${this.pendingIncoming.length}{/yellow-fg}){/bold}`,
			)
			for (const friend of this.pendingIncoming) {
				items.push(
					`  {cyan-fg}📩 {/cyan-fg}${friend.personaName} {grey-fg}[Enter] Accept | [d] Decline{/grey-fg}`,
				)
			}
		}

		if (this.pendingOutgoing.length > 0) {
			if (items.length > 0) items.push('')
			items.push(
				`{bold}{yellow-fg}Outgoing Requests ({yellow-fg}${this.pendingOutgoing.length}{/yellow-fg}){/bold}`,
			)
			for (const friend of this.pendingOutgoing) {
				items.push(
					`  {cyan-fg}📤 {/cyan-fg}${friend.personaName} {grey-fg}[c] Cancel{/grey-fg}`,
				)
			}
		}

		if (items.length === 0) {
			items.push('No pending friend requests')
		}

		this.friendsList.setItems(items)
		this.statusBox.setContent(
			`Pending: ${this.pendingIncoming.length} incoming, ${this.pendingOutgoing.length} outgoing`,
		)
		this.helpBox.setContent(
			'[Enter] Accept | [d] Decline | [c] Cancel | [p] Back to friends | [q] Quit',
		)
		this.ui.render()
	}

	private showSearch(): void {
		this.searchInput.show()
		this.searchInput.setValue('')
		this.searchInput.focus()
		this.ui.render()
	}

	private hideSearch(): void {
		this.searchInput.hide()
		this.friendsList.focus()
		this.ui.render()
	}

	private applyFilter(query: string): void {
		this.filter = query
		this.filteredFriends = this.getFilteredAndSortedFriends()
		this.renderFriends()
	}

	private toggleSort(): void {
		this.sortBy = this.sortBy === 'status' ? 'name' : 'status'
		this.filteredFriends = this.getFilteredAndSortedFriends()
		this.renderFriends()
	}

	private clearFilter(): void {
		this.filter = ''
		this.searchInput.setValue('')
		this.filteredFriends = this.getFilteredAndSortedFriends()
		this.renderFriends()
	}

	private getFilteredAndSortedFriends(): SteamFriend[] {
		let result = [...this.friends]

		// Apply filter
		if (this.filter) {
			const lowerQuery = this.filter.toLowerCase()
			result = result.filter(friend =>
				friend.personaName.toLowerCase().includes(lowerQuery),
			)
		}

		// Apply sort
		if (this.sortBy === 'status') {
			const statusOrder: Record<number, number> = {
				[EPersonaState.Online]: 0,
				[EPersonaState.LookingToPlay]: 1,
				[EPersonaState.LookingToTrade]: 2,
				[EPersonaState.Away]: 3,
				[EPersonaState.Busy]: 4,
				[EPersonaState.Snooze]: 5,
				[EPersonaState.Offline]: 6,
			}
			result.sort((a, b) => {
				const aOrder = statusOrder[a.personaState] ?? 6
				const bOrder = statusOrder[b.personaState] ?? 6
				if (aOrder !== bOrder) return aOrder - bOrder
				return a.personaName.localeCompare(b.personaName)
			})
		} else {
			result.sort((a, b) => a.personaName.localeCompare(b.personaName))
		}

		return result
	}

	private renderFriends(): void {
		const displayList =
			this.filter || this.sortBy !== 'status'
				? this.filteredFriends
				: this.friends

		const items = displayList.map(friend => {
			const statusIcon = this.getStatusIcon(friend.personaState)
			const statusColor = this.getStatusColor(friend.personaState)
			const displayName =
				this.nicknames.get(friend.steamId) || friend.personaName
			let name = `{${statusColor}-fg}${statusIcon} {/${statusColor}-fg}${displayName}`
			if (friend.gamePlayed) {
				name += ` {yellow-fg}(${friend.gamePlayed}){/yellow-fg}`
			}
			const unread = this.unreadCounts?.get(friend.steamId) ?? 0
			if (unread > 0) {
				name += ` {red-fg}(${unread}){/red-fg}`
			}
			return name
		})

		this.friendsList.setItems(items)
		this.updateStatusBar()
		this.helpBox.setContent(
			'[/] Search | [o] Sort | [p] Requests | [Enter] Chat | [v] Profile | [n] Nickname | [b] Block | [?] Help | [q] Quit',
		)
		this.ui.render()
	}

	private updateStatusBar(): void {
		const onlineCount = this.friends.filter(
			f => f.personaState !== EPersonaState.Offline,
		).length
		const totalCount = this.friends.length
		const requestCount = this.pendingIncoming.length

		let status = `Online: ${onlineCount} | Total: ${totalCount}`
		if (this.filter) {
			status = `Filter: "${this.filter}" | ${status}`
		}
		status += ` | Sort: ${this.sortBy === 'status' ? 'Status' : 'Name'}`
		if (requestCount > 0) {
			status += ` | 📩 ${requestCount} pending`
		}

		this.statusBox.setContent(status)
	}

	updateFriends(
		friends: SteamFriend[],
		unreadCounts?: Map<string, number>,
		nicknames?: Map<string, string>,
	): void {
		this.friends = friends
		this.unreadCounts = unreadCounts
		if (nicknames) {
			this.nicknames = nicknames
		}
		if (!this.showingRequests) {
			this.filteredFriends = this.getFilteredAndSortedFriends()
			this.renderFriends()
		}
	}

	updatePendingRequests(
		incoming: SteamFriend[],
		outgoing: SteamFriend[],
	): void {
		this.pendingIncoming = incoming
		this.pendingOutgoing = outgoing
		if (this.showingRequests) {
			this.renderRequests()
		} else {
			this.updateStatusBar()
			this.ui.render()
		}
	}

	updateStatus(): void {
		this.updateStatusBar()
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

	getStatusName(state: EPersonaState): string {
		switch (state) {
			case EPersonaState.Online:
				return 'Online'
			case EPersonaState.Busy:
				return 'Busy'
			case EPersonaState.Away:
				return 'Away'
			case EPersonaState.Snooze:
				return 'Snooze'
			case EPersonaState.LookingToTrade:
				return 'Looking to Trade'
			case EPersonaState.LookingToPlay:
				return 'Looking to Play'
			case EPersonaState.Offline:
			default:
				return 'Offline'
		}
	}

	destroy(): void {
		this.ui.removeComponent('friends-container')
		this.ui.removeComponent('friends-list')
		this.ui.removeComponent('friends-status')
		this.ui.removeComponent('friends-help')
	}
}
