/** Hands the file to the browser's downloads, under its own name. */
export function downloadFile(file: File) {
	const url = URL.createObjectURL(file);
	const anchor = document.createElement('a');
	anchor.href = url;
	anchor.download = file.name;
	anchor.click();
	URL.revokeObjectURL(url);
}
