// Inspeção visual: renderiza quadros soltos (em segundos) de uma composição, empacotando uma vez só.
// uso: node inspecionar.mjs <pastaSaida> <composicao> <escala> t1 t2 ...   (ex.: node inspecionar.mjs /tmp/q CURTO05 0.5 13 26.5)
// navegador: REMOTION_BROWSER=/caminho/do/chromium (padrão: /opt/pw-browsers/chromium)
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition, openBrowser } from '@remotion/renderer';
import path from 'node:path';
const [out, comp, esc, ...ts] = process.argv.slice(2);
const raiz = path.dirname(new URL(import.meta.url).pathname);
const serveUrl = await bundle({ entryPoint: path.join(raiz, 'src/index.ts') });
const browser = await openBrowser('chrome', { browserExecutable: process.env.REMOTION_BROWSER ?? '/opt/pw-browsers/chromium' });
const composition = await selectComposition({ serveUrl, id: comp, puppeteerInstance: browser });
const fila = [...ts];
const trab = async () => { while (fila.length) { const t = fila.shift(); const frame = Math.min(composition.durationInFrames - 1, Math.round(parseFloat(t) * 30));
  await renderStill({ composition, serveUrl, output: path.join(out, `${t}.png`), frame, scale: parseFloat(esc), puppeteerInstance: browser, imageFormat: 'png' }); } };
await Promise.all([trab(), trab(), trab()]);
await browser.close({ silent: true });
