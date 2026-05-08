// UI-related types
export interface ScreenConfig {
	title: string
	width?: number | string
	height?: number | string
	top?: number | string
	left?: number | string
}

export interface WidgetStyle {
	fg?: string
	bg?: string
	bold?: boolean
	underline?: boolean
	blink?: boolean
	inverse?: boolean
	invisible?: boolean
}

export interface WidgetBorder {
	type?: 'line' | 'bg' | 'ascii'
	fg?: string
	bg?: string
}

export interface WidgetConfig {
	parent: unknown
	content?: string
	style?: WidgetStyle
	border?: WidgetBorder
	scrollable?: boolean
	keys?: boolean
	mouse?: boolean
	tags?: boolean
}

export interface Theme {
	fg: string
	bg: string
	border: {
		fg: string
		bg: string
	}
	selected: {
		fg: string
		bg: string
	}
	online: string
	offline: string
	away: string
	busy: string
}

export interface LayoutConfig {
	showFriendsList: boolean
	showChatWindow: boolean
	showConversations: boolean
	showStatusBar: boolean
}

// Base widget interface with common properties
export interface BaseWidget {
	destroy(): void
	focus(): void
	key(key: string, callback: () => void): void
	on(event: string, callback: (...args: unknown[]) => void): void
	style: {
		fg: string
		bg?: string
		selected?: {
			fg: string
			bg: string
		}
		focus?: {
			bg: string
		}
		hover?: {
			bg: string
		}
		border?: {
			fg: string
			bg?: string
		}
		item?: {
			hover?: {
				bg: string
			}
		}
	}
}

// Content widget interface (for boxes, labels, etc.)
export interface ContentWidget extends BaseWidget {
	setContent(content: string): void
}

// Input widget interface (for text inputs, textareas, etc.)
export interface InputWidget extends BaseWidget {
	getValue(): string
	setValue(value: string): void
	clearValue(): void
}

// List widget interface (for lists, tables, etc.)
export interface ListWidget extends BaseWidget {
	setItems(items: string[]): void
	getItem(index: number): string | null
	selected: number
}

// Extended list widget interface with Blessed-specific properties
export interface BlessedListWidget extends ListWidget {
	selected: number
}

// Scrollable widget interface (for boxes with scrollable content)
export interface ScrollableWidget extends BaseWidget {
	pushLine(line: string): void
	scroll(offset: number): void
}

// Combined widget types for specific use cases
export type BoxWidget = ContentWidget & ScrollableWidget
export type TextWidget = InputWidget & ScrollableWidget
export type ListElementWidget = ListWidget & ContentWidget

// Generic blessed widget type (most flexible)
export type BlessedWidget = BaseWidget &
	Partial<ContentWidget> &
	Partial<InputWidget> &
	Partial<ListWidget> &
	Partial<ScrollableWidget>
