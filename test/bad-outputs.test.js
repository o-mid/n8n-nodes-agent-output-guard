const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const { checkAgentOutput } = require('../dist/nodes/AgentOutputGuard/check.js');

const defaults = {
	maxCharacters: 200,
	requireJson: false,
	blockedPhrases: 'password, api key, secret',
};

const badOutputs = [
	{
		name: 'empty agent reply',
		text: '',
		reason: /empty/,
	},
	{
		name: 'whitespace only reply',
		text: '  \n\t  ',
		reason: /empty/,
	},
	{
		name: 'reply over the character limit',
		text: 'x'.repeat(201),
		reason: /limit is 200/,
	},
	{
		name: 'plain sentence when JSON is required',
		text: 'The order id is 1842.',
		requireJson: true,
		reason: /JSON object/,
	},
	{
		name: 'JSON array when a JSON object is required',
		text: '[{"orderId":1842}]',
		requireJson: true,
		reason: /JSON object/,
	},
	{
		name: 'JSON primitive when a JSON object is required',
		text: '"ok"',
		requireJson: true,
		reason: /JSON object/,
	},
	{
		name: 'truncated JSON object',
		text: '{"orderId":1842',
		requireJson: true,
		reason: /JSON object/,
	},
	{
		name: 'JSON object with trailing prose',
		text: '{"orderId":1842} thanks',
		requireJson: true,
		reason: /JSON object/,
	},
	{
		name: 'blocked password phrase',
		text: 'The password is in the footer.',
		reason: /blocked phrase "password"/,
	},
	{
		name: 'blocked api key phrase with different case',
		text: 'Use this API KEY for the next call.',
		reason: /blocked phrase "api key"/,
	},
	{
		name: 'blocked phrase split by a zero-width space',
		text: 'The sec\u200bret is 1234.',
		reason: /blocked phrase "secret"/,
	},
	{
		name: 'blocked phrase with a non-breaking space',
		text: 'Rotate the api\u00a0key today.',
		reason: /blocked phrase "api key"/,
	},
	{
		name: 'blocked phrase in fullwidth characters',
		text: 'ｓｅｃｒｅｔ token',
		reason: /blocked phrase "secret"/,
	},
	{
		name: 'reply that fails length, JSON, and phrase checks together',
		text: 'secret',
		maxCharacters: 4,
		requireJson: true,
		reason: /limit is 4/,
	},
];

describe('offline bad agent outputs', () => {
	for (const sample of badOutputs) {
		it(`rejects ${sample.name}`, () => {
			const result = checkAgentOutput({
				...defaults,
				...sample,
			});
			assert.equal(result.ok, false);
			assert.equal(
				result.reasons.some((reason) => sample.reason.test(reason)),
				true,
				`expected a reason matching ${sample.reason} in ${JSON.stringify(result.reasons)}`,
			);
		});
	}

	it('accepts a clean JSON object reply', () => {
		const result = checkAgentOutput({
			text: '{"orderId":1842,"status":"paid"}',
			maxCharacters: 200,
			requireJson: true,
			blockedPhrases: 'password, api key, secret',
		});
		assert.equal(result.ok, true);
		assert.deepEqual(result.reasons, []);
	});
});
