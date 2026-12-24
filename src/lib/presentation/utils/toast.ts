import { toast } from 'svelte-sonner';

/** A caller picks the severity, never the colours — `ui/sonner/sonner.svelte` maps those to tokens. */
export type ToastSeverity = 'danger' | 'warning' | 'success' | 'info';

/**
 * Raise a toast now. The business layer may not import this module (R1), so a
 * store that needs to notify takes an injected thunk closing over one of these —
 * the `ReportStorageError` pattern.
 */
export const showToast: Record<ToastSeverity, (message: string) => void> = {
	danger: (message) => toast.error(message),
	warning: (message) => toast.warning(message),
	success: (message) => toast.success(message),
	info: (message) => toast.info(message),
};

/**
 * An informational toast carrying one way to take the action back. Sonner dismisses
 * the toast when its action fires, so the undo can only run once. Longer than
 * sonner's 4 s default: reading the message is what tells the user there is anything
 * to undo, and the window is the only way to take the action back.
 */
export function showUndoToast(message: string, undoLabel: string, onUndo: () => void) {
	toast.info(message, {
		duration: 8000,
		action: {
			label: undoLabel,
			onClick: onUndo,
		},
	});
}

/** Takes away every toast still offering an Undo; any other stays. */
export function dismissUndoToasts() {
	for (const { id, action } of toast.getActiveToasts()) {
		if (action) toast.dismiss(id);
	}
}
