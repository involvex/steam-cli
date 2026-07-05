import {UIManager} from '../layout'
import blessed from 'blessed'

export class LoginScreen {
	private ui: UIManager
	private screen: blessed.Widgets.Screen
	private container!: blessed.Widgets.BoxElement
	private qrCodeBox!: blessed.Widgets.BoxElement
	private statusBox!: blessed.Widgets.BoxElement
	private instructionsBox!: blessed.Widgets.BoxElement

	constructor(ui: UIManager) {
		this.ui = ui
		this.screen = ui.getScreen()
		this.createScreen()
	}

	private createScreen(): void {
		const theme = this.ui.getTheme()

		// Main container
		this.container = blessed.box({
			parent: this.screen,
			top: 'center',
			left: 'center',
			width: '80%',
			height: '80%',
			border: {
				type: 'line',
			},
			style: {
				fg: theme.fg,
				bg: theme.bg,
				border: {
					fg: theme.border.fg,
					bg: theme.border.bg,
				},
			},
			content: 'Steam Login',
			tags: true,
		})

		// QR Code display area
		this.qrCodeBox = blessed.box({
			parent: this.container,
			top: 2,
			left: 'center',
			width: 44,
			height: 22,
			border: {
				type: 'line',
			},
			style: {
				fg: 'white',
				bg: 'black',
				border: {
					fg: theme.border.fg,
				},
			},
			content: 'QR Code will appear here',
			align: 'left',
			valign: 'middle',
			wrap: false,
			tags: true,
		})

		// Status display
		this.statusBox = blessed.box({
			parent: this.container,
			top: 24,
			left: 'center',
			width: '70%',
			height: 3,
			content: 'Initializing...',
			align: 'center',
			valign: 'middle',
			style: {
				fg: theme.fg,
			},
		})

		// Instructions
		this.instructionsBox = blessed.box({
			parent: this.container,
			top: 28,
			left: 'center',
			width: '70%',
			height: 8,
			content:
				'Instructions:\n' +
				'1. Open Steam Mobile App\n' +
				'2. Go to Settings → QR Code Login\n' +
				'3. Scan the QR code above\n' +
				'4. Confirm login on your phone',
			align: 'left',
			valign: 'top',
			style: {
				fg: theme.fg,
			},
		})

		this.ui.addComponent('login-container', this.container)
		this.ui.addComponent('login-qr', this.qrCodeBox)
		this.ui.addComponent('login-status', this.statusBox)
		this.ui.addComponent('login-instructions', this.instructionsBox)
	}

	showQRCode(qrCode: string): void {
		this.qrCodeBox.setContent(qrCode)
		this.ui.render()
	}

	updateStatus(status: string, isError: boolean = false): void {
		const theme = this.ui.getTheme()
		this.statusBox.style.fg = isError ? '#ff4b4b' : theme.fg
		this.statusBox.setContent(status)
		this.ui.render()
	}

	showSuccess(): void {
		this.updateStatus('✓ Login successful! Redirecting...', false)
	}

	showError(error: string): void {
		this.updateStatus(`✗ Error: ${error}`, true)
	}

	showLoading(): void {
		this.updateStatus('⏳ Connecting to Steam...', false)
	}

	destroy(): void {
		this.ui.removeComponent('login-container')
		this.ui.removeComponent('login-qr')
		this.ui.removeComponent('login-status')
		this.ui.removeComponent('login-instructions')
	}
}
