const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const { AgentOutputGuard } = require('../dist/nodes/AgentOutputGuard/AgentOutputGuard.node.js');
const {
	coerceBlockedPhrases,
	coerceMaxCharacters,
	coerceOnFailure,
	coerceRequireJson,
	coerceText,
} = require('../dist/nodes/AgentOutputGuard/input.js');

function makeContext({ items, params, continueOnFail = false }) {
	return {
		getInputData: () => items,
		getNodeParameter: (name, index, fallback) => {
			const row = params[index] ?? params[0] ?? {};
			return Object.prototype.hasOwnProperty.call(row, name) ? row[name] : fallback;
		},
		continueOnFail: () => continueOnFail,
		getNode: () => ({ name: 'Agent Output Guard', type: 'agentOutputGuard' }),
	};
}

describe('input coercion', () => {
	it('keeps a string max length instead of dropping the limit', () => {
		assert.equal(coerceMaxCharacters('5'), 5);
	});

	it('treats a string true flag as Require JSON', () => {
		assert.equal(coerceRequireJson('true'), true);
	});

	it('serializes object text so the original value is not dropped', () => {
		assert.equal(coerceText({ orderId: 1842 }), '{"orderId":1842}');
	});

	it('joins array blocked phrases', () => {
		assert.equal(coerceBlockedPhrases(['password', 'api key']), 'password,api key');
	});

	it('fails closed when On Failure is not a known value', () => {
		assert.equal(coerceOnFailure('nope'), 'error');
	});
});

describe('AgentOutputGuard.execute', () => {
	const node = new AgentOutputGuard();

	it('keeps original item fields and binary data', async () => {
		const items = [
			{
				json: { output: 'The order id is 1842.', orderId: 1842 },
				binary: { data: { data: 'abc', mimeType: 'text/plain' } },
				pairedItem: { item: 0 },
			},
		];
		const result = await node.execute.call(
			makeContext({
				items,
				params: [
					{
						text: 'The order id is 1842.',
						maxCharacters: 200,
						requireJson: false,
						blockedPhrases: '',
						onFailure: 'error',
					},
				],
			}),
		);

		assert.equal(result[0][0].json.orderId, 1842);
		assert.equal(result[0][0].json.output, 'The order id is 1842.');
		assert.equal(result[0][0].json.ok, true);
		assert.deepEqual(result[0][0].binary, items[0].binary);
		assert.deepEqual(result[0][0].pairedItem, { item: 0 });
	});

	it('keeps each item paired with its own input', async () => {
		const items = [
			{ json: { id: 'a', output: '' }, pairedItem: { item: 0 } },
			{ json: { id: 'b', output: 'fine' }, pairedItem: { item: 1 } },
		];
		const result = await node.execute.call(
			makeContext({
				items,
				params: [
					{ text: '', maxCharacters: 0, requireJson: false, blockedPhrases: '', onFailure: 'item' },
					{
						text: 'fine',
						maxCharacters: 0,
						requireJson: false,
						blockedPhrases: '',
						onFailure: 'item',
					},
				],
			}),
		);

		assert.equal(result[0][0].json.id, 'a');
		assert.equal(result[0][0].json.ok, false);
		assert.equal(result[0][1].json.id, 'b');
		assert.equal(result[0][1].json.ok, true);
		assert.deepEqual(result[0][0].pairedItem, { item: 0 });
		assert.deepEqual(result[0][1].pairedItem, { item: 1 });
	});

	it('keeps an incoming pairedItem array', async () => {
		const pairedItem = [{ item: 0 }, { item: 1 }];
		const result = await node.execute.call(
			makeContext({
				items: [{ json: { output: 'hello' }, pairedItem }],
				params: [
					{
						text: 'hello',
						maxCharacters: 0,
						requireJson: false,
						blockedPhrases: '',
						onFailure: 'error',
					},
				],
			}),
		);
		assert.deepEqual(result[0][0].pairedItem, pairedItem);
	});

	it('applies a string max length from the node parameters', async () => {
		const result = await node.execute.call(
			makeContext({
				items: [{ json: { output: 'hello world this is long' } }],
				params: [
					{
						text: 'hello world this is long',
						maxCharacters: '5',
						requireJson: false,
						blockedPhrases: '',
						onFailure: 'item',
					},
				],
			}),
		);
		assert.equal(result[0][0].json.ok, false);
		assert.match(result[0][0].json.reasons[0], /limit is 5/);
	});

	it('applies a string Require JSON flag from the node parameters', async () => {
		const result = await node.execute.call(
			makeContext({
				items: [{ json: {} }],
				params: [
					{
						text: 'not json',
						maxCharacters: 0,
						requireJson: 'true',
						blockedPhrases: '',
						onFailure: 'item',
					},
				],
			}),
		);
		assert.equal(result[0][0].json.ok, false);
		assert.equal(result[0][0].json.reasons[0], 'Text is not a JSON object.');
	});

	it('checks object text instead of treating it as empty', async () => {
		const result = await node.execute.call(
			makeContext({
				items: [{ json: { output: { orderId: 1842 } } }],
				params: [
					{
						text: { orderId: 1842 },
						maxCharacters: 0,
						requireJson: true,
						blockedPhrases: '',
						onFailure: 'item',
					},
				],
			}),
		);
		assert.equal(result[0][0].json.ok, true);
		assert.equal(result[0][0].json.text, '{"orderId":1842}');
	});

	it('honors continueOnFail and still checks later items', async () => {
		const result = await node.execute.call(
			makeContext({
				items: [
					{ json: { output: 'The API Key is in the note.' } },
					{ json: { output: 'ok text' } },
				],
				params: [
					{
						text: 'The API Key is in the note.',
						maxCharacters: 200,
						requireJson: false,
						blockedPhrases: 'api key',
						onFailure: 'error',
					},
					{
						text: 'ok text',
						maxCharacters: 200,
						requireJson: false,
						blockedPhrases: 'api key',
						onFailure: 'error',
					},
				],
				continueOnFail: true,
			}),
		);

		assert.equal(result[0].length, 2);
		assert.equal(result[0][0].json.ok, false);
		assert.equal(result[0][1].json.ok, true);
		assert.equal(result[0][1].json.output, 'ok text');
	});

	it('stops the run when a check fails and continueOnFail is off', async () => {
		await assert.rejects(
			() =>
				node.execute.call(
					makeContext({
						items: [{ json: { output: 'The API Key is in the note.' } }],
						params: [
							{
								text: 'The API Key is in the note.',
								maxCharacters: 200,
								requireJson: false,
								blockedPhrases: 'api key',
								onFailure: 'error',
							},
						],
					}),
				),
			/blocked phrase "api key"/,
		);
	});
});
