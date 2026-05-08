// Input validation utilities

export function validateUsername(username: string): boolean {
	if (!username || username.length < 3 || username.length > 32) {
		return false
	}

	// Steam username validation
	const usernameRegex = /^[a-zA-Z0-9_-]+$/
	return usernameRegex.test(username)
}

export function validatePassword(password: string): boolean {
	if (!password || password.length < 6) {
		return false
	}

	return true
}

export function validateSteamId(steamId: string): boolean {
	if (!steamId) {
		return false
	}

	// Steam ID validation (64-bit Steam ID)
	const steamIdRegex = /^7656119\d{10}$/
	return steamIdRegex.test(steamId)
}

export function validateMessage(message: string): boolean {
	if (!message || message.length === 0 || message.length > 2000) {
		return false
	}

	return true
}

export function validateRefreshToken(token: string): boolean {
	if (!token) {
		return false
	}

	// Basic JWT validation (refresh tokens are JWTs)
	const parts = token.split('.')
	if (parts.length !== 3) {
		return false
	}

	try {
		// Try to decode the header and payload
		const header = JSON.parse(Buffer.from(parts[0], 'base64').toString())
		const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString())

		// Check if it has the expected structure
		return !!(header && payload && payload.exp)
	} catch {
		return false
	}
}

export function sanitizeMessage(message: string): string {
	// Remove potentially harmful characters
	let sanitized = ''
	for (let i = 0; i < message.length; i++) {
		const charCode = message.charCodeAt(i)
		// Skip control characters (0-31 and 127)
		if (charCode < 32 || charCode === 127) {
			continue
		}
		sanitized += message[i]
	}
	return sanitized.trim().substring(0, 2000)
}

export function sanitizeUsername(username: string): string {
	return username
		.trim()
		.substring(0, 32)
		.replace(/[^a-zA-Z0-9_-]/g, '')
}
