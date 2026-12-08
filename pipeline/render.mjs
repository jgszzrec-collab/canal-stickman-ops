// Uso: npm run render -- EP001 [Longo|Short]
import { execFileSync } from 'node:child_process';
const ep = process.argv[2] ?? 'EP001';
const formato = process.argv[3] ?? 'Longo';
const id = `${ep}-${formato}`;
const out = `../episodios/${ep}/render/${formato.toLowerCase()}.mp4`;
const extra = process.env.REMOTION_BROWSER ? ['--browser-executable', process.env.REMOTION_BROWSER] : [];
execFileSync('npx', ['remotion', 'render', 'src/index.ts', id, out, ...extra], { stdio: 'inherit' });
