export function sumNumbers(numbers: readonly number[]): number {
	return numbers.reduce((total, number) => total + number, 0);
}

/** The mean of at least one number. */
export function averageNumbers(numbers: readonly number[]): number {
	return sumNumbers(numbers) / numbers.length;
}
