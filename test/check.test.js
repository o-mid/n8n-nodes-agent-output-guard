const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const {
	checkAgentOutput,
	HARD_MAX_CHARACTERS,
	MAX_BLOCKED_PHRASES,
	MAX_BLOCKED_PHRASE_LENGTH,
} = require('../dist/nodes/AgentOutputGuard/check.js');

const base = {
	text: 'The order id is 1842.',
	maxCharacters: 0,
	requireJson: false,
	blockedPhrases: '',
};

describe('checkAgentOutput', () => {
	it('accepts text when no limit is set', () => {
		const result = checkAgentOutput(base);
		assert.equal(result.ok, true);
		assert.deepEqual(result.reasons, []);
		assert.equal(result.characterCount, base.text.length);
	});

	it('rejects empty text', () => {
		const result = checkAgentOutput({ ...base, text: '   ' });
		assert.equal(result.ok, false);
		assert.equal(result.reasons[0], 'Text is empty. Pass the agent output in the Text field.');
	});

	it('rejects text over the character limit', () => {
		const result = checkAgentOutput({ ...base, maxCharacters: 5 });
		assert.equal(result.ok, false);
		assert.match(result.reasons[0], /limit is 5/);
	});

	it('accepts text that is exactly the limit', () => {
		const text = 'abcde';
		const result = checkAgentOutput({ ...base, text, maxCharacters: text.length });
		assert.equal(result.ok, true);
	});

	it('rejects a negative or fractional limit', () => {
		assert.equal(checkAgentOutput({ ...base, maxCharacters: -1 }).ok, false);
		assert.equal(checkAgentOutput({ ...base, maxCharacters: 1.5 }).ok, false);
	});

	it('requires a JSON object when that check is on', () => {
		const good = checkAgentOutput({
			...base,
			text: '{"orderId":1842}',
			requireJson: true,
		});
		const bad = checkAgentOutput({ ...base, requireJson: true });
		assert.equal(good.ok, true);
		assert.equal(bad.ok, false);
		assert.equal(bad.reasons[0], 'Text is not a JSON object.');
	});

	it('matches blocked phrases without case, and ignores blanks', () => {
		const result = checkAgentOutput({
			...base,
			text: 'The API Key is in the note.',
			blockedPhrases: ' , api key, password ',
		});
		assert.equal(result.ok, false);
		assert.deepEqual(result.reasons, ['Text contains the blocked phrase "api key".']);
	});

	it('reports every failed check', () => {
		const result = checkAgentOutput({
			text: 'not json and it has a secret',
			maxCharacters: 4,
			requireJson: true,
			blockedPhrases: 'secret',
		});
		assert.equal(result.ok, false);
		assert.equal(result.reasons.length, 3);
	});

	it('rejects a JSON array or primitive when a JSON object is required', () => {
		assert.equal(checkAgentOutput({ ...base, text: '[1,2]', requireJson: true }).ok, false);
		assert.equal(checkAgentOutput({ ...base, text: 'true', requireJson: true }).ok, false);
		assert.equal(checkAgentOutput({ ...base, text: 'null', requireJson: true }).ok, false);
		assert.equal(checkAgentOutput({ ...base, text: '42', requireJson: true }).ok, false);
	});

	it('accepts a JSON object wrapped in a markdown fence', () => {
		const result = checkAgentOutput({
			...base,
			text: '```json\n{"orderId":1842}\n```',
			requireJson: true,
		});
		assert.equal(result.ok, true);
	});

	it('rejects a blocked phrase hidden with a zero-width space', () => {
		const result = checkAgentOutput({
			...base,
			text: 'pass\u200bword is in the note',
			blockedPhrases: 'password',
		});
		assert.equal(result.ok, false);
		assert.deepEqual(result.reasons, ['Text contains the blocked phrase "password".']);
	});

	it('rejects a blocked phrase that uses a non-breaking space', () => {
		const result = checkAgentOutput({
			...base,
			text: 'The api\u00a0key is in the note.',
			blockedPhrases: 'api key',
		});
		assert.equal(result.ok, false);
	});

	it('rejects a blocked phrase written with fullwidth letters', () => {
		const result = checkAgentOutput({
			...base,
			text: 'ｐａｓｓｗｏｒｄ',
			blockedPhrases: 'password',
		});
		assert.equal(result.ok, false);
	});

	it('rejects non-string text without throwing', () => {
		const result = checkAgentOutput({ ...base, text: { orderId: 1842 } });
		assert.equal(result.ok, false);
		assert.equal(
			result.reasons[0],
			'Text must be a string. Pass the agent output in the Text field.',
		);
	});

	it('rejects text over the hard character cap', () => {
		const result = checkAgentOutput({
			...base,
			text: 'x'.repeat(HARD_MAX_CHARACTERS + 1),
		});
		assert.equal(result.ok, false);
		assert.match(result.reasons[0], /at most 100000/);
	});

	it('rejects too many blocked phrases', () => {
		const blockedPhrases = Array.from({ length: MAX_BLOCKED_PHRASES + 1 }, (_, i) => `p${i}`).join(
			',',
		);
		const result = checkAgentOutput({ ...base, blockedPhrases });
		assert.equal(result.ok, false);
		assert.match(result.reasons[0], /at most 100 phrases/);
	});

	it('rejects a blocked phrase over the phrase length cap', () => {
		const result = checkAgentOutput({
			...base,
			blockedPhrases: 'a'.repeat(MAX_BLOCKED_PHRASE_LENGTH + 1),
		});
		assert.equal(result.ok, false);
		assert.match(result.reasons[0], /longer than 200/);
	});
});
