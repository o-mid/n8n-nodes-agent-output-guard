const { checkAgentOutput } = require('../dist/nodes/AgentOutputGuard/check.js');
const { AgentOutputGuard } = require('../dist/nodes/AgentOutputGuard/AgentOutputGuard.node.js');

const passing = checkAgentOutput({
	text: 'The order id is 1842.',
	maxCharacters: 200,
	requireJson: false,
	blockedPhrases: 'password, api key',
});

const failing = checkAgentOutput({
	text: 'The API Key is in the note.',
	maxCharacters: 200,
	requireJson: false,
	blockedPhrases: 'password, api key',
});

console.log('Passing check:');
console.log(JSON.stringify(passing, null, 2));
console.log('Failing check:');
console.log(JSON.stringify(failing, null, 2));

const node = new AgentOutputGuard();
const items = [
	{
		json: { output: 'The order id is 1842.', orderId: 1842 },
		pairedItem: { item: 0 },
	},
];

node.execute
	.call({
		getInputData: () => items,
		getNodeParameter: (name, _index, fallback) => {
			const params = {
				text: 'The order id is 1842.',
				maxCharacters: 200,
				requireJson: false,
				blockedPhrases: 'password, api key',
				onFailure: 'error',
			};
			return Object.prototype.hasOwnProperty.call(params, name) ? params[name] : fallback;
		},
		continueOnFail: () => false,
		getNode: () => ({ name: 'Agent Output Guard' }),
	})
	.then((result) => {
		console.log('Node output:');
		console.log(JSON.stringify(result[0][0].json, null, 2));
	})
	.catch((error) => {
		console.error(error);
		process.exitCode = 1;
	});
