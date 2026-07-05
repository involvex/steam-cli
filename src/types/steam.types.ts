// Steam-related types
export interface SteamCredentials {
	accountName?: string
	password?: string
	refreshToken?: string
	authCode?: string
	twoFactorCode?: string
}

export interface SteamFriend {
	steamId: string
	personaName: string
	personaState: number
	avatarUrl?: string
	relationship: number
	gamePlayed?: string
	lastLogOff?: Date
	lastLogOn?: Date
}

export interface SteamMessage {
	steamId: string
	message: string
	timestamp: Date
	isOutgoing: boolean
	entryType: number
}

export interface SteamProfile {
	steamId: string
	personaName: string
	personaState: number
	avatarUrl?: string
	country?: string
	timeCreated?: Date
}

export enum EPersonaState {
	Offline = 0,
	Online = 1,
	Busy = 2,
	Away = 3,
	Snooze = 4,
	LookingToTrade = 5,
	LookingToPlay = 6,
}

export enum EFriendRelationship {
	None = 0,
	Blocked = 1,
	RequestRecipient = 2,
	Friend = 3,
	RequestInitiator = 4,
}

export enum EChatEntryType {
	ChatMsg = 1,
	Typing = 2,
	InviteGame = 3,
	LeftConversation = 4,
	Entered = 5,
	Disconnected = 6,
	Reconnected = 7,
}

export interface SteamAuthDetails {
	steamId: string
	accountName: string
	personaName: string
}

export interface SteamError {
	message: string
	code?: number
	eresult?: number
}

export interface FriendMessageEvent {
	steamId: string
	message: string
}

export interface FriendTypingEvent {
	steamId: string
	isTyping: boolean
}

export interface LoggedOnDetails {
	steamId: string
	accountName: string
	personaName: string
}

export interface LoggedOffEvent {
	eresult: number
}

export interface TypingIndicatorData {
	steamId: string
	isTyping: boolean
}

export interface AuthSessionData {
	challengeUrl: string
	refreshToken: string
}
