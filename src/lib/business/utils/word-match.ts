import type { TranslatableName } from '#lib/data/type/catalogue.ts';
import { foldText } from '#lib/business/utils/fold.ts';

/** Tests whether a text holds every word of the query, each anywhere in it, folded. */
export function createWordMatcher(query: string): (text: string) => boolean {
	const words = foldText(query).split(/\s+/);

	return (text) => {
		const foldedText = foldText(text);

		return words.every((word) => foldedText.includes(word));
	};
}

/** Tests a name in English or German: `isMatch` holds every word of the query, `isStart` starts with the query, folded. */
export function createNameMatcher(query: string) {
	const isWordMatch = createWordMatcher(query);
	const foldedQuery = foldText(query.trim());

	function listTexts(name: TranslatableName) {
		return [name.en, name.de].filter((text) => text !== undefined);
	}

	return {
		isMatch: (name: TranslatableName) => listTexts(name).some(isWordMatch),
		isStart: (name: TranslatableName) =>
			listTexts(name).some((text) => foldText(text).startsWith(foldedQuery)),
	};
}
