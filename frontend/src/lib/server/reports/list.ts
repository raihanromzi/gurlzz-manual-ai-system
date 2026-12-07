// Reads the saved periodic reports for the dashboard (Task 19). Read-only. Only files under
// vault/reports/<monthly|quarterly|yearly>/ are listed, and the text is shown as plain text.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export type SavedReport = {
	kind: 'monthly' | 'quarterly' | 'yearly';
	period: string;
	text: string;
};

const KINDS = ['monthly', 'quarterly', 'yearly'] as const;
const PERIOD = /^(\d{4}-\d{2}|\d{4}-Q[1-4]|\d{4})\.md$/;

export function listReports(vaultDir: string): SavedReport[] {
	const out: SavedReport[] = [];
	for (const kind of KINDS) {
		const dir = join(vaultDir, 'reports', kind);
		if (!existsSync(dir)) continue;
		for (const file of readdirSync(dir)
			.filter((f) => PERIOD.test(f))
			.sort()
			.reverse()) {
			out.push({ kind, period: file.slice(0, -3), text: readFileSync(join(dir, file), 'utf8') });
		}
	}
	return out;
}
