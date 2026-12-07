// Feelings offered in the diary. Shared by the server and the browser (no server imports here).
export const FEELINGS = [
	'calm',
	'happy',
	'hopeful',
	'grateful',
	'tired',
	'anxious',
	'sad',
	'angry',
	'lonely',
	'overwhelmed'
] as const;
export type Feeling = (typeof FEELINGS)[number];
