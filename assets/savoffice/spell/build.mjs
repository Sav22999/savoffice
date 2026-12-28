#!/usr/bin/env node
/**
 * Makes dict/*.dict from the Hunspell dictionaries of LibreOffice (https://github.com/LibreOffice/dictionaries), or of any
 * program that carries them: node build.mjs <folder with it_IT, en_US…>
 * A .dict is the .aff, a zero byte and the .dic (without its notes), compressed with gzip: nothing else is changed. The
 * licences go next to them (dict/LICENSES.txt and the texts). After a change: DICTS in spell.js, up by one.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const from = process.argv[2], to = join(dirname(fileURLToPath(import.meta.url)), 'dict');
if (!from) { console.error('node build.mjs <folder of the dictionaries>'); process.exit(1); }
mkdirSync(to, { recursive: true });
const SETS = { it: 'it_IT', 'en-us': 'en_US', 'en-gb': 'en_GB', fr: 'fr_FR', de: 'de_DE', es: 'es_ES', 'pt-pt': 'pt_PT', 'pt-br': 'pt_BR', nl: 'nl_NL', pl: 'pl_PL', ro: 'ro_RO' };
for (const [name, dir] of Object.entries(SETS)) {
  const read = (ext) => readFileSync(join(from, dir, dir + ext), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const z = gzipSync(read('.aff') + '\u0000' + read('.dic'), { level: 9 });
  writeFileSync(join(to, name + '.dict'), z);
  console.log(name, Math.round(z.length / 1024) + ' KB');
}
