import { build } from 'esbuild';

await build({
  entryPoints: ['api/src/handler.ts'],
  outfile: 'dist/api/index.cjs',
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'cjs',
});
