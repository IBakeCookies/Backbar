import type { Attachment } from 'svelte/attachments';

/** Reports how many columns the grid it is attached to has, now and on every resize. */
export function watchGridColumns(onChange: (count: number) => void): Attachment<HTMLElement> {
	return (grid) => {
		const observer = new ResizeObserver(() => {
			onChange(getComputedStyle(grid).gridTemplateColumns.split(' ').length);
		});

		observer.observe(grid);

		return () => observer.disconnect();
	};
}
