// Package WASM as a classic script so the game can run directly from file://.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const local = fileURLToPath(new URL('./.tools/', import.meta.url));
const compiler = local + 'bin/blood.exe';
const sdk = local + 'wasi-sdk-35.0-x86_64-windows/bin/';
if (process.platform === 'win32' && existsSync(sdk + 'clang.exe')) {
  process.env.BLOOD_CC ??= sdk + 'clang.exe';
  process.env.BLOOD_WASM_LD ??= sdk + 'wasm-ld.exe';
}
const blood = process.env.BLOOD ?? (existsSync(compiler) ? compiler : 'blood');

mkdirSync('target', {recursive: true});
if (!existsSync('.blood')) execFileSync(blood, ['load', '.'], {stdio: 'inherit'});
execFileSync(blood, [
  'build', 'skirmish.battle', '--target', 'wasm32-unknown-unknown',
  '--emit', 'cdylib', '-o', 'target/battle.wasm',
], {stdio: 'inherit'});
const binary = readFileSync('target/battle.wasm');
if (!WebAssembly.validate(binary)) throw new Error('Invalid WebAssembly build');
writeFileSync('battle.js', `// Generated from src/battle.blood by node build.mjs
globalThis.battleWasm = '${binary.toString('base64')}';
`);
