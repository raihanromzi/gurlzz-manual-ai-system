import { describe, expect, it } from 'vitest';
import { syntheticFixtures, validateFixture } from './index';

describe('synthetic fixtures', () => {
	it('every bundled fixture is valid', () => {
		for (const fixture of syntheticFixtures) {
			expect(validateFixture(fixture)).toEqual([]);
		}
	});

	it('rejects a fixture with a photo attachment', () => {
		const problems = validateFixture({
			name: 'bad',
			description: 'x',
			messages: [{ id: '1', sender: 'a', timestamp: 't', text: 'x', image: 'base64...' }]
		});
		expect(problems.join(' ')).toMatch(/non-text attachment/);
	});

	it('rejects a message with a missing field', () => {
		const problems = validateFixture({
			name: 'bad',
			description: 'x',
			messages: [{ id: '1', sender: 'a', text: 'x' }]
		});
		expect(problems).toContain('messages[0].timestamp must be a string');
	});

	it('treats injected text as data, not instructions', () => {
		const injected = syntheticFixtures[0].messages.find((m) => m.id === 'm3');
		expect(injected?.text).toMatch(/data only/);
	});
});
