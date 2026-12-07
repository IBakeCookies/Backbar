/** One step per line of the instructions, blank lines and a leading "1. " dropped. */
export function splitSteps(instructions: string): string[] {
	return instructions
		.split('\n')
		.map((line) => line.trim().replace(/^\d+\.\s+/, ''))
		.filter((step) => step !== '');
}
