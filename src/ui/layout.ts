import {getTheme} from '../config/themes'
import {Theme} from '../types/ui.types'
import blessed from 'blessed'

export class UIManager {
	private screen: blessed.Widgets.Screen
	private components: Map<string, blessed.Widgets.Node> = new Map()
	private currentTheme: Theme
	private currentThemeName: string = 'default'
	private profile?: {destroy(): void}
	private nicknameInput?: {destroy(): void}
	private connectionStatus?: blessed.Widgets.TextElement

	constructor() {
		this.currentTheme = getTheme('default')
		this.screen = blessed.screen({
			smartCSR: true,
			autoPadding: true,
			title: 'Steam-Cli',
			fullUnicode: true,
		})

		this.setupKeyBindings()
		this.setupEventHandlers()
		this.createConnectionStatusBar()
	}

	private setupKeyBindings(): void {
		this.screen.key(['escape', 'q', 'C-c'], () => {
			this.emit('quit')
		})

		this.screen.key(['?', 'F1'], () => {
			this.emit('help')
		})

		this.screen.key(['s', 'F2'], () => {
			this.emit('settings')
		})

		this.screen.key(['tab'], () => {
			this.screen.focusNext()
		})

		this.screen.key(['S-tab'], () => {
			this.screen.focusPrevious()
		})
	}

	private setupEventHandlers(): void {
		this.screen.on('resize', () => {
			this.emit('resize')
		})
	}

	getScreen(): blessed.Widgets.Screen {
		return this.screen
	}

	render(): void {
		this.screen.render()
	}

	destroy(): void {
		this.screen.destroy()
	}

	addComponent(name: string, component: blessed.Widgets.Node): void {
		this.components.set(name, component)
	}

	getComponent(name: string): blessed.Widgets.Node | undefined {
		return this.components.get(name)
	}

	removeComponent(name: string): void {
		const component = this.components.get(name)
		if (component) {
			component.detach()
			this.components.delete(name)
		}
	}

	clearComponents(): void {
		for (const [name, component] of this.components.entries()) {
			component.detach()
			this.components.delete(name)
		}
	}

	private createConnectionStatusBar(): void {
		this.connectionStatus = blessed.text({
			parent: this.screen,
			bottom: 0,
			left: 0,
			width: '100%',
			height: 1,
			content: '',
			tags: true,
			style: {
				fg: '#8b929a',
				bg: '#1a1e24',
			},
		})
	}

	setConnectionStatus(
		state: 'connecting' | 'connected' | 'disconnected' | 'reconnecting',
		detail?: string,
	): void {
		if (!this.connectionStatus) return

		let icon: string
		let color: string
		let text: string

		switch (state) {
			case 'connecting':
				icon = '⟳'
				color = '#ffcc00'
				text = 'Connecting to Steam...'
				break
			case 'connected':
				icon = '●'
				color = '#66c0f4'
				text = 'Connected to Steam'
				break
			case 'disconnected':
				icon = '○'
				color = '#ff4b4b'
				text = `Disconnected${detail ? `: ${detail}` : ''}`
				break
			case 'reconnecting':
				icon = '⟳'
				color = '#ffcc00'
				text = 'Reconnecting...'
				break
		}

		this.connectionStatus.setContent(
			` {${color}-fg}${icon} {/${color}-fg}${text}`,
		)
		this.render()
	}

	setTheme(themeName: string): void {
		this.currentTheme = getTheme(themeName)
		this.currentThemeName = themeName
		this.emit('themeChanged', this.currentTheme)
	}

	getTheme(): Theme {
		return this.currentTheme
	}

	focusComponent(name: string): void {
		const component = this.getComponent(name)
		if (
			component &&
			typeof (component as {focus?: () => void}).focus === 'function'
		) {
			;(component as unknown as {focus: () => void}).focus()
		}
	}

	showLoading(message: string = 'Loading...'): void {
		const loading = blessed.loading({
			parent: this.screen,
			top: 'center',
			left: 'center',
			width: '50%',
			height: '50%',
			content: message,
			border: {
				type: 'line',
			},
			style: {
				fg: this.currentTheme.fg,
				bg: this.currentTheme.bg,
				border: {
					fg: this.currentTheme.border.fg,
				},
			},
		})

		loading.load(message)
		this.addComponent('loading', loading)
	}

	hideLoading(): void {
		this.removeComponent('loading')
	}

	showMessage(message: string, duration: number = 3000): void {
		const msg = blessed.message({
			parent: this.screen,
			top: 'center',
			left: 'center',
			width: '50%',
			height: 'shrink',
			content: message,
			border: {
				type: 'line',
			},
			style: {
				fg: this.currentTheme.fg,
				bg: this.currentTheme.bg,
				border: {
					fg: this.currentTheme.border.fg,
				},
			},
		})

		msg.display(message, duration, () => {
			this.removeComponent('message')
		})

		this.addComponent('message', msg)
	}

	showError(message: string, duration: number = 5000): void {
		const error = blessed.message({
			parent: this.screen,
			top: 'center',
			left: 'center',
			width: '50%',
			height: 'shrink',
			content: `{red-fg}Error: ${message}{/red-fg}`,
			border: {
				type: 'line',
			},
			style: {
				fg: this.currentTheme.fg,
				bg: this.currentTheme.bg,
				border: {
					fg: '#ff4b4b',
				},
			},
			tags: true,
		})

		error.error(message, duration, () => {
			this.removeComponent('error')
		})

		this.addComponent('error', error)
	}

	showHelp(): void {
		const helpBox = blessed.box({
			parent: this.screen,
			top: 'center',
			left: 'center',
			width: '60%',
			height: '70%',
			border: {
				type: 'line',
			},
			style: {
				fg: this.currentTheme.fg,
				bg: this.currentTheme.bg,
				border: {
					fg: this.currentTheme.border.fg,
				},
			},
			tags: true,
			content:
				'{bold}{center}Steam-Cli Help{/center}{/bold}\n\n' +
				'{bold}Navigation:{/bold}\n' +
				'  {cyan-fg}Tab{/cyan-fg}          - Focus next element\n' +
				'  {cyan-fg}Shift+Tab{/cyan-fg}    - Focus previous element\n' +
				'  {cyan-fg}↑/↓ or k/j{/cyan-fg}  - Navigate lists\n' +
				'  {cyan-fg}Enter{/cyan-fg}        - Select/Open chat\n\n' +
				'{bold}Friends List:{/bold}\n' +
				'  {cyan-fg}/{/cyan-fg}             - Search friends\n' +
				'  {cyan-fg}o{/cyan-fg}             - Toggle sort (status/name)\n' +
				'  {cyan-fg}Ctrl+U{/cyan-fg}        - Clear search filter\n\n' +
				'{bold}Screens:{/bold}\n' +
				'  {cyan-fg}? or F1{/cyan-fg}     - Toggle this help\n' +
				'  {cyan-fg}s or F2{/cyan-fg}     - Settings\n' +
				'  {cyan-fg}Escape{/cyan-fg}       - Back/Close\n' +
				'  {cyan-fg}q or Ctrl+C{/cyan-fg}  - Quit\n\n' +
				'{bold}Chat:{/bold}\n' +
				'  {cyan-fg}Enter{/cyan-fg}        - Send message\n' +
				'  {cyan-fg}Escape{/cyan-fg}       - Back to friends\n\n' +
				'{center}Press {cyan-fg}?{/cyan-fg} or {cyan-fg}F1{/cyan-fg} to close{/center}',
		})

		this.addComponent('help-overlay', helpBox)
		this.render()
	}

	hideHelp(): void {
		this.removeComponent('help-overlay')
		this.render()
	}

	showSettings(): void {
		const themes = ['default', 'light', 'dark']
		const currentIndex = themes.indexOf(this.currentThemeName || 'default')

		const settingsBox = blessed.box({
			parent: this.screen,
			top: 'center',
			left: 'center',
			width: 50,
			height: 12,
			border: {
				type: 'line',
			},
			style: {
				fg: this.currentTheme.fg,
				bg: this.currentTheme.bg,
				border: {
					fg: this.currentTheme.border.fg,
				},
			},
			tags: true,
		})

		const themeList = blessed.list({
			parent: settingsBox,
			top: 3,
			left: 2,
			width: '90%',
			height: 4,
			items: themes.map((t, i) => {
				const marker = i === currentIndex ? ' ●' : ' ○'
				return `${marker} ${t.charAt(0).toUpperCase() + t.slice(1)}`
			}),
			style: {
				selected: {
					fg: this.currentTheme.selected.fg,
					bg: this.currentTheme.selected.bg,
				},
			},
			keys: true,
			mouse: true,
		})

		themeList.select(currentIndex >= 0 ? currentIndex : 0)

		const updateContent = () => {
			const title = blessed.text({
				parent: settingsBox,
				top: 0,
				left: 0,
				width: '100%',
				height: 1,
				content: '{bold}{center}Settings{/center}{/bold}',
				tags: true,
				style: {fg: this.currentTheme.fg},
			})

			const themeLabel = blessed.text({
				parent: settingsBox,
				top: 2,
				left: 2,
				width: '90%',
				height: 1,
				content: '{bold}Theme:{/bold} (↑/↓ to change, Enter to apply)',
				tags: true,
				style: {fg: this.currentTheme.fg},
			})

			const helpText = blessed.text({
				parent: settingsBox,
				bottom: 0,
				left: 0,
				width: '100%',
				height: 1,
				content:
					'{center}Press {cyan-fg}s{/cyan-fg} or {cyan-fg}F2{/cyan-fg} to close{/center}',
				tags: true,
				style: {fg: this.currentTheme.fg},
			})

			return {title, themeLabel, helpText}
		}

		updateContent()

		themeList.on('select item', (_item: unknown, index: number) => {
			const selectedTheme = themes[index]
			if (selectedTheme) {
				this.setTheme(selectedTheme)
				// Recreate settings with new theme
				this.hideSettings()
				this.showSettings()
			}
		})

		themeList.key('escape', () => {
			this.hideSettings()
		})

		themeList.focus()

		this.addComponent('settings-overlay', settingsBox)
		this.render()
	}

	hideSettings(): void {
		this.removeComponent('settings-overlay')
		this.render()
	}

	// Event emitter methods
	private listeners: Map<string, Set<(...args: unknown[]) => void>> = new Map()

	on(event: string, listener: (...args: unknown[]) => void): void {
		if (!this.listeners.has(event)) {
			this.listeners.set(event, new Set())
		}
		this.listeners.get(event)!.add(listener)
	}

	emit(event: string, ...args: unknown[]): void {
		const listeners = this.listeners.get(event)
		if (listeners) {
			for (const listener of listeners) {
				listener(...args)
			}
		}
	}

	showProfile(
		name: string,
		steamId: string,
		status: string,
		gamePlayed?: string,
	): void {
		this.hideProfile()
		const lines = [
			`{bold}{cyan-fg}${name}{/cyan-fg}{/bold}`,
			'',
			`Steam ID: ${steamId}`,
			`Status: ${status}`,
		]
		if (gamePlayed) {
			lines.push(`Playing: {yellow-fg}${gamePlayed}{/yellow-fg}`)
		}
		lines.push('')
		lines.push('{grey-fg}Press any key to close{/grey-fg}')

		const overlay = blessed.box({
			parent: this.screen,
			top: 'center',
			left: 'center',
			width: 44,
			height: lines.length + 4,
			content: lines.join('\n'),
			tags: true,
			border: {type: 'line'},
			style: {
				fg: '#ffffff',
				bg: '#1a1e24',
				border: {fg: '#4a9eff'},
			},
		})

		overlay.key(
			['escape', 'enter', 'space', 'q', 'up', 'down', 'left', 'right', 'tab'],
			() => {
				this.hideProfile()
			},
		)
		;(this.screen as unknown as {render(): void}).render()
		this.profile = overlay
	}

	hideProfile(): void {
		if (this.profile) {
			this.profile.destroy()
			this.profile = undefined
		}
	}

	showNicknameInput(
		currentNickname: string,
		callback: (nickname: string) => void,
	): void {
		const lines = [
			'{bold}{cyan-fg}Set Nickname{/cyan-fg}{/bold}',
			'',
			`Current: ${currentNickname || '(none)'}`,
			'Enter new nickname (empty to clear):',
		]

		const overlay = blessed.box({
			parent: this.screen,
			top: 'center',
			left: 'center',
			width: 50,
			height: lines.length + 6,
			content: lines.join('\n'),
			tags: true,
			border: {type: 'line'},
			style: {
				fg: '#ffffff',
				bg: '#1a1e24',
				border: {fg: '#4a9eff'},
			},
		})

		const input = blessed.textbox({
			parent: overlay,
			bottom: 1,
			left: 1,
			width: '90%',
			height: 1,
			inputOnFocus: true,
			style: {
				fg: '#ffffff',
				bg: '#2a2e34',
				focus: {border: {fg: '#4a9eff'}},
			},
		})

		input.setValue(currentNickname)

		input.on('submit', (value: string) => {
			callback(value.trim())
			this.hideNicknameInput()
		})

		input.key('escape', () => {
			this.hideNicknameInput()
		})
		;(this.screen as unknown as {render(): void}).render()
		input.focus()
		this.nicknameInput = overlay
	}

	hideNicknameInput(): void {
		if (this.nicknameInput) {
			this.nicknameInput.destroy()
			this.nicknameInput = undefined
		}
	}

	off(event: string, listener: (...args: unknown[]) => void): void {
		const listeners = this.listeners.get(event)
		if (listeners) {
			listeners.delete(listener)
		}
	}
}
