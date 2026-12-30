export function coerceText(value: unknown): string {
	if (typeof value === 'string') {
		return value;
	}
	if (typeof value === 'number' || typeof value === 'boolean') {
		return String(value);
	}
	if (value === null || value === undefined) {
		return '';
	}
	if (typeof value === 'object') {
		try {
			return JSON.stringify(value);
		} catch {
			return '';
		}
	}
	return '';
}

export function coerceMaxCharacters(value: unknown): number {
	if (typeof value === 'number') {
		return value;
	}
	if (typeof value === 'string' && value.trim() !== '') {
		const parsed = Number(value);
		if (Number.isFinite(parsed)) {
			return parsed;
		}
	}
	return Number.NaN;
}

export function coerceRequireJson(value: unknown): boolean {
	if (typeof value === 'boolean') {
		return value;
	}
	if (value === 'true' || value === 1 || value === '1') {
		return true;
	}
	if (value === 'false' || value === 0 || value === '0' || value === '' || value == null) {
		return false;
	}
	return true;
}

export function coerceBlockedPhrases(value: unknown): string {
	if (typeof value === 'string') {
		return value;
	}
	if (Array.isArray(value)) {
		return value.map((entry) => String(entry)).join(',');
	}
	if (value == null) {
		return '';
	}
	return String(value);
}

export function coerceOnFailure(value: unknown): 'error' | 'item' {
	return value === 'item' ? 'item' : 'error';
}
