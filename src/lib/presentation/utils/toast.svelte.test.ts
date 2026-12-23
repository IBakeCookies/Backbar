import { describe, expect, it, vi } from 'vitest';
import { toast } from 'svelte-sonner';
import { showToast, showUndoToast } from '#lib/presentation/utils/toast.ts';

describe('severity mapping', () => {
	it.for([
		['danger', 'error'],
		['warning', 'warning'],
		['success', 'success'],
		['info', 'info'],
	] as const)('%s raises a sonner %s toast', ([severity, method]) => {
		const spy = vi.spyOn(toast, method).mockImplementation(() => '');

		showToast[severity]('a message');

		expect(spy).toHaveBeenCalledExactlyOnceWith('a message');
		spy.mockRestore();
	});
});

// The undo lives on the toast and nowhere else, so a mis-wired action button is a
// delete with no way back.
describe('the undo toast', () => {
	it('hands the undo to sonner as the toast’s action', () => {
		const spy = vi.spyOn(toast, 'info').mockImplementation(() => '');
		const onUndo = vi.fn();

		showUndoToast('Deleted “Boxing training”.', 'Undo', onUndo);

		const action = spy.mock.calls[0][1]?.action as {
			label: string;
			onClick: (event: MouseEvent) => void;
		};

		expect(action.label).toBe('Undo');
		expect(onUndo).not.toHaveBeenCalled();

		action.onClick(new MouseEvent('click'));

		expect(onUndo).toHaveBeenCalledOnce();
		spy.mockRestore();
	});
});
