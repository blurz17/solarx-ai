import { writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const rawUrl = (process.env.SOLARX_API_URL || process.env.API_BASE_URL || '').trim();

if (rawUrl) {
  const cleanUrl = rawUrl.replace(/\/+$/, '');
  const __dirname = dirname(fileURLToPath(import.meta.url));
  const targetPath = resolve(__dirname, '../src/environments/environment.production.ts');

  const content = `export const environment = {
  production: true,
  apiBaseUrl: '${cleanUrl}',
};
`;

  writeFileSync(targetPath, content, 'utf8');
  console.log(`[set-env] Injected apiBaseUrl = ${cleanUrl}`);
} else {
  console.log('[set-env] No SOLARX_API_URL env var found; keeping environment.production.ts default.');
}
