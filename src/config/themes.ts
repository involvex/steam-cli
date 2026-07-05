import {Theme} from '../types/ui.types'

// Default theme (Steam-inspired colors)
export const DEFAULT_THEME: Theme = {
	fg: 'white',
	bg: '#1b2838',
	border: {
		fg: '#66c0f4',
		bg: '#2a475e',
	},
	selected: {
		fg: '#1b2838',
		bg: '#66c0f4',
	},
	online: '#66c0f4',
	offline: '#8b929a',
	away: '#c7c5c5',
	busy: '#ff4b4b',
}

// Light theme
export const LIGHT_THEME: Theme = {
	fg: 'black',
	bg: '#ffffff',
	border: {
		fg: '#000000',
		bg: '#e0e0e0',
	},
	selected: {
		fg: '#ffffff',
		bg: '#000000',
	},
	online: '#00ff00',
	offline: '#808080',
	away: '#ffff00',
	busy: '#ff0000',
}

// Dark theme (high contrast)
export const DARK_THEME: Theme = {
	fg: '#ffffff',
	bg: '#000000',
	border: {
		fg: '#ffffff',
		bg: '#333333',
	},
	selected: {
		fg: '#000000',
		bg: '#ffffff',
	},
	online: '#00ff00',
	offline: '#808080',
	away: '#ffff00',
	busy: '#ff0000',
}

// Theme registry
export const THEMES: Record<string, Theme> = {
	default: DEFAULT_THEME,
	light: LIGHT_THEME,
	dark: DARK_THEME,
}

// Get theme by name
export function getTheme(themeName: string): Theme {
	return THEMES[themeName] || DEFAULT_THEME
}

// Get available theme names
export function getAvailableThemes(): string[] {
	return Object.keys(THEMES)
}
