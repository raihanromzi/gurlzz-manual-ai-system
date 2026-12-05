import basicChat from './synthetic-chat.json';

export interface SyntheticMessage {
	id: string;
	sender: string;
	timestamp: string;
	text: string;
}

export interface SyntheticFixture {
	name: string;
	description: string;
	messages: SyntheticMessage[];
}

/**
 * Validates a parsed fixture object. Returns a list of problems; an empty list means valid.
 * Fixtures are synthetic JSON only; this check does not accept photos or non-text payloads.
 */
export function validateFixture(value: unknown): string[] {
	const problems: string[] = [];
	if (typeof value !== 'object' || value === null) {
		return ['fixture must be an object'];
	}
	const f = value as Record<string, unknown>;
	if (typeof f.name !== 'string' || f.name.length === 0)
		problems.push('name must be a non-empty string');
	if (typeof f.description !== 'string') problems.push('description must be a string');
	if (!Array.isArray(f.messages)) {
		problems.push('messages must be an array');
		return problems;
	}
	f.messages.forEach((m, i) => {
		const msg = m as Record<string, unknown>;
		for (const key of ['id', 'sender', 'timestamp', 'text'] as const) {
			if (typeof msg?.[key] !== 'string') problems.push(`messages[${i}].${key} must be a string`);
		}
		if ('attachment' in (msg ?? {}) || 'image' in (msg ?? {})) {
			problems.push(`messages[${i}] contains a non-text attachment, which is not allowed`);
		}
	});
	return problems;
}

export const syntheticFixtures: SyntheticFixture[] = [basicChat as SyntheticFixture];
