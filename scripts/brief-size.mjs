// Keep the rules docs readable:
//   node scripts/brief-size.mjs           report every file against its budget
//   node scripts/brief-size.mjs --check   exit 1 when one is over (runs in `npm run lint`)
//
// Every file the routing table in AGENTS.md names is budgeted, not the brief
// alone: what an agent pays is its whole read path (the brief plus the layer
// file plus STYLE.md), and only a per-file budget prices that. A line count
// cannot tell prose from argument, but it does catch the way docs regrow, which
// is a paragraph at a time.
//
// Raising a budget is a decision, not a fix. Move the argument to the file that
// owns it, or cut it; if a file genuinely needs more room after that, raise its
// number in the same commit that spends it.
import { readFileSync } from 'fs';

const BUDGETS = {
	'AGENTS.md': 255,
	'src/lib/data/AGENTS.md': 96,
	'src/lib/business/AGENTS.md': 156,
	'src/lib/presentation/AGENTS.md': 120,
	'src/lib/presentation/style/STYLE.md': 235,
	'docs/testing.md': 240,
	'docs/design.md': 155,
	'docs/deployment.md': 105,
};

const CHECK = process.argv.includes('--check');

const measured = Object.entries(BUDGETS).map(([file, limit]) => ({
	file,
	limit,
	lines: readFileSync(file, 'utf8').split('\n').length,
}));

const over = measured.filter(({ lines, limit }) => lines > limit);

if (over.length) {
	const listed = over.map(({ file, lines, limit }) => ` ${lines} of ${limit}   ${file}`).join('\n');

	console.error(
		`${over.length} rules file(s) over budget — move the argument to the file that owns it, or cut it:\n\n${listed}`,
	);

	if (CHECK) process.exit(1);
} else {
	const total = measured.reduce((sum, { lines }) => sum + lines, 0);
	const budget = measured.reduce((sum, { limit }) => sum + limit, 0);

	const tightest = [...measured]
		.sort((a, b) => a.limit - a.lines - (b.limit - b.lines))
		.slice(0, 3)
		.map(({ file, lines, limit }) => `${lines}/${limit} ${file}`)
		.join(', ');

	console.log(
		`${measured.length} rules files, ${total} lines of ${budget} — tightest: ${tightest}`,
	);
}
