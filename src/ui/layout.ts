import {getTheme} from '../config/themes'
import {Theme} from '../types/ui.types'
import blessed from 'blessed'

export class UIManager {
	private screen: blessed.Widgets.Screen
	private components: Map<string, blessed.Widgets.Node> = new Map()
	private currentTheme: Theme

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

	setTheme(themeName: string): void {
		this.currentTheme = getTheme(themeName)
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
		const settingsBox = blessed.box({
			parent: this.screen,
			top: 'center',
			left: 'center',
			width: '50%',
			height: '50%',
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
				'{bold}{center}Settings{/center}{/bold}\n\n' +
				'{bold}Theme:{/bold} default\n' +
				'{bold}Auto-refresh:{/bold} 30s\n\n' +
				'{center}Press {cyan-fg}s{/cyan-fg} or {cyan-fg}F2{/cyan-fg} to close{/center}',
		})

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

	off(event: string, listener: (...args: unknown[]) => void): void {
		const listeners = this.listeners.get(event)
		if (listeners) {
			listeners.delete(listener)
		}
	}
}
