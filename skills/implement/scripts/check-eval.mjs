#!/usr/bin/env node
// Сверка результата прогона /implement (файлы фаз в папке прогона) с эвал-кейсом (expected.json).
// must_find: в файле `file`, в разделах `in` есть запись, текст которой матчит regex.
// Пункты с одинаковым id - варианты: хватает одного.
// must_not: ни одна запись не матчит.
// Раздел - строка, массив строк или массив объектов (берутся все строковые поля).
// Запуск: node check-eval.mjs <папка прогона> <expected.json>

import fs from 'node:fs';
import path from 'node:path';

const [, , runDir, expectedPath] = process.argv;
if (!runDir || !expectedPath) {
  console.error('usage: check-eval.mjs <run dir> <expected.json>');
  process.exit(2);
}

const expected = JSON.parse(fs.readFileSync(expectedPath, 'utf8'));
const files = {};
const load = name => {
  const p = path.join(runDir, name);
  if (!(name in files)) files[name] = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null;
  return files[name];
};

const norm = s => s.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');
const strings = v =>
  typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : [];

function entries(item) {
  const data = load(item.file) ?? {};
  return item.in.flatMap(name => {
    const v = data[name];
    const list = Array.isArray(v) ? v : v == null ? [] : [v];
    return list.map(e => ({ section: name, text: norm(strings(e).join(' ')) }));
  });
}

const hitOf = item => entries(item).find(e => new RegExp(item.regex, 'i').test(e.text));

let failed = 0;
const line = (ok, id, what, hit) => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${what}${hit ? `  [${hit}]` : ''}`);
};

const groups = new Map();
for (const item of expected.must_find) groups.set(item.id, [...(groups.get(item.id) ?? []), item]);

for (const [id, items] of groups) {
  const found = items.map(item => ({ item, hit: load(item.file) ? hitOf(item) : null })).find(x => x.hit);
  const what = found ? found.item.what : items.map(i => i.what).join(' / ');
  line(Boolean(found), id, what, found && `${found.item.file} ${found.hit.section}`);
}

for (const item of expected.must_not ?? []) {
  const hit = load(item.file) ? hitOf(item) : null;
  line(!hit, item.id, item.what, hit ? `нашлось в ${item.file} ${hit.section}` : '');
}

const total = groups.size + (expected.must_not ?? []).length;
console.log(`\n${expected.case}: ${total - failed}/${total}`);
process.exit(failed ? 1 : 0);
