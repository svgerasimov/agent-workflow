#!/usr/bin/env node
// Сверка результата прогона /spec-check с эвал-кейсом (expected.json).
// must_find: в разделах `in` есть запись, текст которой матчит regex; для trace можно
// сузить по `ids` (номера ТЗ) и `status`; у записей с полем `ids` (сортировка) - тоже по `ids`.
// must_not: ни одна запись не матчит regex.
// `file` у пункта - файл прогона рядом с judge.json (sorted.json - итог сортировки шагов 3-4);
// по умолчанию - сам judge.json.
// Запуск: node check-eval.mjs <judge.json> <expected.json>

import fs from 'node:fs';
import path from 'node:path';

const [, , judgePath, expectedPath] = process.argv;
if (!judgePath || !expectedPath) {
  console.error('usage: check-eval.mjs <judge.json> <expected.json>');
  process.exit(2);
}

const expected = JSON.parse(fs.readFileSync(expectedPath, 'utf8'));
const runDir = path.dirname(judgePath);
const files = {};
const load = name => {
  const p = !name || name === 'judge.json' ? judgePath : path.join(runDir, name);
  if (!(p in files)) files[p] = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null;
  return files[p];
};

const norm = s => s.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');

function entries(item) {
  const data = load(item.file) ?? {};
  return item.in.flatMap(name =>
    (data[name] ?? []).map(e => {
      const ids = e.ids ?? (e.id ? [e.id] : []);
      const text = [
        e.claim, e.note, e.prd, e.detail, e.what_happens, e.prd_says, e.risk,
        ...(e.sources ?? []).map(s => s.quote),
        // сортировка (sorted.json)
        e.title, e.tz, e.ours, e.problem, e.proposal, e.reason, e.text,
        ...(e.ids ?? []),
      ]
        .filter(Boolean)
        .join(' ');
      return { section: name, id: e.id ?? null, ids, status: e.status ?? null, text: norm(text) };
    }),
  );
}

const fits = (item, e) =>
  new RegExp(item.regex, 'i').test(e.text) &&
  (!item.ids || !e.ids.length || e.ids.some(id => item.ids.includes(id))) &&
  (e.section !== 'trace' || !item.status || item.status.includes(e.status));

let failed = 0;
const line = (ok, item, hit) => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${item.id}  ${item.what}${hit ? `  [${hit}]` : ''}`);
};
const label = e => `${e.section} ${e.id ?? e.ids.join(',')}`.trim();

for (const item of expected.must_find) {
  if (!load(item.file)) {
    line(false, item, `нет файла ${item.file}`);
    continue;
  }
  const hit = entries(item).find(e => fits(item, e));
  line(Boolean(hit), item, hit && label(hit));
}

for (const item of expected.must_not ?? []) {
  if (!load(item.file)) {
    line(false, item, `нет файла ${item.file}`);
    continue;
  }
  const hit = entries(item).find(e => fits(item, e));
  line(!hit, item, hit ? `нашлось в ${label(hit)}` : '');
}

const total = expected.must_find.length + (expected.must_not ?? []).length;
console.log(`\n${expected.case}: ${total - failed}/${total}`);
process.exit(failed ? 1 : 0);
