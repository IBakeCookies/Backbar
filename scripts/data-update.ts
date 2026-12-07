// Imports Bar Assistant's data at its latest commit into catalogue.json and
// prints what changed (`npm run data:update`).
import { execFileSync } from 'node:child_process';
import {
	copyFileSync,
	existsSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
	importCatalogue,
	reportCatalogue,
	UPSTREAM_URL,
} from '#lib/data/catalogue/import-catalogue.ts';

const DIRECTORY = 'src/lib/data/catalogue';
const CATALOGUE = join(DIRECTORY, 'catalogue.json');

function readJson(path: string) {
	return JSON.parse(readFileSync(path, 'utf8'));
}

function readRecords(directory: string) {
	return readdirSync(directory)
		.sort()
		.map((id) => readJson(join(directory, id, 'data.json')));
}

const checkout = mkdtempSync(join(tmpdir(), 'bar-assistant-'));

try {
	// Sparse and blobless, so the images are never downloaded.
	execFileSync('git', [
		'clone',
		'--quiet',
		'--depth=1',
		'--filter=blob:none',
		'--sparse',
		`${UPSTREAM_URL}.git`,
		checkout,
	]);

	execFileSync('git', [
		'-C',
		checkout,
		'sparse-checkout',
		'set',
		'--no-cone',
		'/data/cocktails/*/data.json',
		'/data/ingredients/*/data.json',
		'/LICENSE',
	]);

	const upstream = {
		commit: execFileSync('git', ['-C', checkout, 'rev-parse', 'HEAD'], {
			encoding: 'utf8',
		}).trim(),
		cocktails: readRecords(join(checkout, 'data/cocktails')),
		ingredients: readRecords(join(checkout, 'data/ingredients')),
	};

	const previous = existsSync(CATALOGUE)
		? readJson(CATALOGUE)
		: {
				commit: '',
				cocktails: [],
				ingredients: [],
			};

	const next = importCatalogue(
		upstream,
		readJson(join(DIRECTORY, 'override.json')),
		readJson(join(DIRECTORY, 'de.json')),
	);

	writeFileSync(CATALOGUE, `${JSON.stringify(next, null, '\t')}\n`);
	copyFileSync(join(checkout, 'LICENSE'), join(DIRECTORY, 'LICENSE'));
	console.log(JSON.stringify(reportCatalogue(previous, next), null, '\t'));
} finally {
	rmSync(checkout, {
		recursive: true,
		force: true,
	});
}
