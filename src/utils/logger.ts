import {createWriteStream, WriteStream} from 'fs'
import {join} from 'path'

export class Logger {
	private logStream: WriteStream
	private logLevel: string

	constructor(logLevel: string = 'info') {
		this.logLevel = logLevel
		this.logStream = createWriteStream(join(process.cwd(), 'steam-cli.log'), {
			flags: 'a',
		}) as WriteStream
	}

	private formatMessage(level: string, message: string): string {
		const timestamp = new Date().toISOString()
		return `[${timestamp}] [${level.toUpperCase()}] ${message}`
	}

	private shouldLog(level: string): boolean {
		const levels = ['error', 'warn', 'info', 'debug']
		const currentLevelIndex = levels.indexOf(this.logLevel)
		const messageLevelIndex = levels.indexOf(level)
		return messageLevelIndex <= currentLevelIndex
	}

	error(message: string): void {
		if (this.shouldLog('error')) {
			const formatted = this.formatMessage('error', message)
			console.error(formatted)
			this.logStream.write(formatted + '\n')
		}
	}

	warn(message: string): void {
		if (this.shouldLog('warn')) {
			const formatted = this.formatMessage('warn', message)
			console.warn(formatted)
			this.logStream.write(formatted + '\n')
		}
	}

	info(message: string): void {
		if (this.shouldLog('info')) {
			const formatted = this.formatMessage('info', message)
			console.log(formatted)
			this.logStream.write(formatted + '\n')
		}
	}

	debug(message: string): void {
		if (this.shouldLog('debug')) {
			const formatted = this.formatMessage('debug', message)
			console.log(formatted)
			this.logStream.write(formatted + '\n')
		}
	}

	close(): void {
		this.logStream.end()
	}
}

export const logger = new Logger(process.env.LOG_LEVEL || 'info')
