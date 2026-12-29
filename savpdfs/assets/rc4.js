/** RC4, for the PDFs with the oldest protections (crypt.js): no browser has it. SavOffice for iPhone, iPad and Mac never loads this file. */
export function rc4(key, d) {
  const s = Uint8Array.from({ length: 256 }, (_, i) => i), o = new Uint8Array(d.length);
  for (let i = 0, j = 0; i < 256; i++) { j = (j + s[i] + key[i % key.length]) & 255; const x = s[i]; s[i] = s[j]; s[j] = x; }
  for (let n = 0, i = 0, j = 0; n < d.length; n++) { i = (i + 1) & 255; const x = s[i]; j = (j + x) & 255; s[i] = s[j]; s[j] = x; o[n] = d[n] ^ s[(s[i] + x) & 255]; }
  return o;
}
