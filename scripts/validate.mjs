import { readFileSync } from 'node:fs';
import { validate } from '../lib/validate.js';

const path = process.argv[2] ?? 'data/results.json';
let data;
try {
  data = JSON.parse(readFileSync(path, 'utf8'));
} catch (err) {
  console.error(`${path}: ${err.message}`);
  process.exit(1);
}
const errors = validate(data);
for (const e of errors) console.error(`${path}: ${e}`);
if (errors.length) process.exit(1);
console.log(`${path}: ok (${data.projects.length} projects, ${data.results.length} results)`);
