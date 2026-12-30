export const HARD_MAX_CHARACTERS = 100_000;
export const MAX_BLOCKED_PHRASES = 100;
export const MAX_BLOCKED_PHRASE_LENGTH = 200;
export const MAX_BLOCKED_PHRASES_RAW_LENGTH = 10_000;

export type AgentOutputCheckInput = {
	text: string;
	maxCharacters: number;
	requireJson: boolean;
	blockedPhrases: string;
};

export type AgentOutputCheckResult = {
	ok: boolean;
	text: string;
	characterCount: number;
	reasons: string[];
};

export function checkAgentOutput(input: AgentOutputCheckInput): AgentOutputCheckResult {
	const reasons: string[] = [];
	const text = typeof input.text === 'string' ? input.text : '';
	const characterCount = text.length;

	if (typeof input.text !== 'string') {
		reasons.push('Text must be a string. Pass the agent output in the Text field.');
	} else if (isBlank(text)) {
		reasons.push('Text is empty. Pass the agent output in the Text field.');
	}

	if (characterCount > HARD_MAX_CHARACTERS) {
		reasons.push(
			`Text is ${characterCount} characters. The node accepts at most ${HARD_MAX_CHARACTERS}.`,
		);
	}

	if (!Number.isInteger(input.maxCharacters) || input.maxCharacters < 0) {
		reasons.push('Max characters must be a whole number, 0 or greater. 0 means no limit.');
	} else if (input.maxCharacters > 0 && characterCount > input.maxCharacters) {
		reasons.push(`Text is ${characterCount} characters. The limit is ${input.maxCharacters}.`);
	}

	if (input.requireJson === true && typeof input.text === 'string' && !isBlank(text)) {
		if (characterCount <= HARD_MAX_CHARACTERS && !isJsonObject(text)) {
			reasons.push('Text is not a JSON object.');
		}
	} else if (input.requireJson !== true && input.requireJson !== false) {
		reasons.push('Require JSON must be true or false.');
	}

	if (typeof input.blockedPhrases !== 'string') {
		reasons.push('Blocked phrases must be a string.');
	} else if (input.blockedPhrases.length > MAX_BLOCKED_PHRASES_RAW_LENGTH) {
		reasons.push(
			`Blocked phrases are ${input.blockedPhrases.length} characters. The limit is ${MAX_BLOCKED_PHRASES_RAW_LENGTH}.`,
		);
	} else if (typeof input.text === 'string' && characterCount <= HARD_MAX_CHARACTERS) {
		const phrases = blockedPhraseList(input.blockedPhrases);
		if (phrases.tooMany) {
			reasons.push(`Blocked phrases lists at most ${MAX_BLOCKED_PHRASES} phrases.`);
		}
		if (phrases.tooLong) {
			reasons.push(`A blocked phrase is longer than ${MAX_BLOCKED_PHRASE_LENGTH} characters.`);
		}
		const folded = foldForMatch(text);
		for (const phrase of phrases.list) {
			if (folded.includes(foldForMatch(phrase))) {
				reasons.push(`Text contains the blocked phrase "${phrase}".`);
			}
		}
	}

	return {
		ok: reasons.length === 0,
		text,
		characterCount,
		reasons,
	};
}

function isBlank(text: string): boolean {
	return foldForMatch(text).trim() === '';
}

function isJsonObject(text: string): boolean {
	const candidate = unwrapJsonFence(text) ?? text;
	try {
		const parsed: unknown = JSON.parse(candidate);
		return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed);
	} catch {
		return false;
	}
}

function unwrapJsonFence(text: string): string | null {
	const trimmed = text.trim();
	if (!trimmed.startsWith('```') || !trimmed.endsWith('```') || trimmed.length < 6) {
		return null;
	}

	const firstNewline = trimmed.indexOf('\n');
	if (firstNewline === -1) {
		return null;
	}

	const opener = trimmed.slice(3, firstNewline).trim().toLowerCase();
	if (opener !== '' && opener !== 'json') {
		return null;
	}

	const inner = trimmed.slice(firstNewline + 1, trimmed.length - 3).trim();
	if (inner.includes('```')) {
		return null;
	}
	return inner;
}

function blockedPhraseList(raw: string): { list: string[]; tooMany: boolean; tooLong: boolean } {
	const list: string[] = [];
	let tooLong = false;

	for (const part of raw.split(',')) {
		const phrase = part.trim();
		if (phrase.length === 0) {
			continue;
		}
		if (phrase.length > MAX_BLOCKED_PHRASE_LENGTH) {
			tooLong = true;
			continue;
		}
		list.push(phrase);
		if (list.length > MAX_BLOCKED_PHRASES) {
			return { list: [], tooMany: true, tooLong };
		}
	}

	return { list, tooMany: false, tooLong };
}

function foldForMatch(text: string): string {
	const normalized = text.normalize('NFKC');
	let folded = '';

	for (const character of normalized) {
		const code = character.codePointAt(0) ?? 0;
		if (isInvisible(code)) {
			continue;
		}
		folded += isMatchSpace(code) ? ' ' : character;
	}

	return folded.toLowerCase();
}

function isInvisible(code: number): boolean {
	return (
		code === 0x00ad ||
		code === 0x200b ||
		code === 0x200c ||
		code === 0x200d ||
		code === 0x2060 ||
		code === 0xfeff
	);
}

function isMatchSpace(code: number): boolean {
	return (
		code === 0x09 ||
		code === 0x0a ||
		code === 0x0b ||
		code === 0x0c ||
		code === 0x0d ||
		code === 0x20 ||
		code === 0xa0 ||
		code === 0x1680 ||
		(code >= 0x2000 && code <= 0x200a) ||
		code === 0x2028 ||
		code === 0x2029 ||
		code === 0x202f ||
		code === 0x205f ||
		code === 0x3000
	);
}
