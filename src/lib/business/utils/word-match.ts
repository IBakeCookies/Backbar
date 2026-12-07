import { foldText } from '#lib/business/utils/fold.ts';

/** Tests whether a text holds every word of the query, each anywhere in it, folded. */
export function createWordMatcher(query: string): (text: string) => boolean {
	const words = foldText(query).split(/\s+/);

	return (text) => {
		const foldedText = foldText(text);

		return words.every((word) => foldedText.includes(word));
	};
}
