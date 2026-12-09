/** An item of a list of at least one, each as likely as the next. */
export function pickRandomItem<T>(items: readonly T[], random = Math.random): T {
	return items[Math.floor(random() * items.length)];
}
