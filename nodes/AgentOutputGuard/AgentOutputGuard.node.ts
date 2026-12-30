import type {
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { checkAgentOutput } from './check';
import {
	coerceBlockedPhrases,
	coerceMaxCharacters,
	coerceOnFailure,
	coerceRequireJson,
	coerceText,
} from './input';

export class AgentOutputGuard implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Agent Output Guard',
		name: 'agentOutputGuard',
		icon: { light: 'file:guard.svg', dark: 'file:guard.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: 'Check agent text',
		description: 'Check agent text for length, JSON, and blocked phrases',
		defaults: {
			name: 'Agent Output Guard',
		},
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		properties: [
			{
				displayName: 'Text',
				name: 'text',
				type: 'string',
				typeOptions: {
					rows: 4,
				},
				default: '',
				required: true,
				description:
					'The agent output to check. Use an expression to read it from the previous node.',
			},
			{
				displayName: 'Max Characters',
				name: 'maxCharacters',
				type: 'number',
				typeOptions: {
					minValue: 0,
				},
				default: 0,
				description: 'Longest text to accept. 0 means no limit.',
			},
			{
				displayName: 'Require JSON',
				name: 'requireJson',
				type: 'boolean',
				default: false,
				description: 'Whether the text must be a JSON object',
			},
			{
				displayName: 'Blocked Phrases',
				name: 'blockedPhrases',
				type: 'string',
				default: '',
				placeholder: 'password, api key',
				description: 'Phrases to reject, separated by commas. Matching ignores case.',
			},
			{
				displayName: 'On Failure',
				name: 'onFailure',
				type: 'options',
				default: 'error',
				options: [
					{
						name: 'Stop',
						value: 'error',
						description: 'Fail the item and show the reasons',
					},
					{
						name: 'Continue',
						value: 'item',
						description: 'Output the item with ok set to false',
					},
				],
				description: 'What to do when a check fails',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const output: INodeExecutionData[] = [];

		for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
			const item = items[itemIndex];
			const pairedItem = item.pairedItem ?? { item: itemIndex };

			try {
				const text = coerceText(this.getNodeParameter('text', itemIndex, ''));
				const maxCharacters = coerceMaxCharacters(
					this.getNodeParameter('maxCharacters', itemIndex, 0),
				);
				const requireJson = coerceRequireJson(
					this.getNodeParameter('requireJson', itemIndex, false),
				);
				const blockedPhrases = coerceBlockedPhrases(
					this.getNodeParameter('blockedPhrases', itemIndex, ''),
				);
				const onFailure = coerceOnFailure(this.getNodeParameter('onFailure', itemIndex, 'error'));

				const result = checkAgentOutput({ text, maxCharacters, requireJson, blockedPhrases });
				const json = {
					...item.json,
					ok: result.ok,
					text: result.text,
					characterCount: result.characterCount,
					reasons: result.reasons,
				};

				if (!result.ok && onFailure === 'error') {
					const message = `Agent output was rejected. ${result.reasons.join(' ')}`;
					if (this.continueOnFail()) {
						output.push({
							json: { ...json, error: message },
							binary: item.binary,
							pairedItem,
						});
						continue;
					}
					throw new NodeOperationError(this.getNode(), message, { itemIndex });
				}

				output.push({
					json,
					binary: item.binary,
					pairedItem,
				});
			} catch (error) {
				const message = error instanceof Error ? error.message : 'Agent output check failed.';
				if (this.continueOnFail()) {
					output.push({
						json: {
							...item.json,
							ok: false,
							text: '',
							characterCount: 0,
							reasons: [message],
							error: message,
						},
						binary: item.binary,
						pairedItem,
					});
					continue;
				}
				throw new NodeOperationError(this.getNode(), message, { itemIndex });
			}
		}

		return [output];
	}
}
