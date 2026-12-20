// 보고서 대시보드 생성 스크립트 (초안)
// 사용법: node scripts/build-dashboard.mjs [보고서 폴더] [출력 폴더]
// 기본값: .report 와 .dashboard
// 외부 패키지가 없고 AI 호출이 없다. 같은 입력이면 같은 출력을 만든다.

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const reportDir = process.argv[2] ?? '.report';
const outDir = process.argv[3] ?? '.dashboard';

function sections(text) {
  const map = new Map();
  let name = '';
  let buf = [];
  const flush = () => { if (name) map.set(name, buf.join('\n')); };
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^##\s+(.*)$/);
    if (m) { flush(); name = m[1].trim(); buf = []; } else { buf.push(line); }
  }
  flush();
  return map;
}

function findSection(map, key) {
  for (const [name, body] of map) if (name.includes(key)) return body;
  return '';
}

function firstParagraph(text) {
  const paras = text.split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter((p) => p && !p.startsWith('#') && !p.startsWith('!['));
  return (paras[0] ?? '').replace(/\s+/g, ' ');
}

function classify(conclusion) {
  const first = (conclusion.split(/(?<=[.다])\s/)[0] ?? '').trim();
  if (!first) return '미분류';
  if (/대부분|부분|일부/.test(first)) return '부분';
  if (/미완료|실패|중단|완료하지 못|멈췄/.test(first)) return '미완료';
  if (/완료|통과/.test(first)) return '완료';
  return '미분류';
}

function tableCounts(body) {
  const c = { total: 0, done: 0, part: 0, miss: 0 };
  const rows = body.split(/\r?\n/).filter((l) => l.trim().startsWith('|'));
  for (const row of rows.slice(2)) {
    const cells = row.split('|').slice(1, -1).map((s) => s.trim());
    if (cells.length < 2) continue;
    const result = cells[cells.length - 1];
    c.total += 1;
    if (/^(완료|적용|통과)/.test(result)) c.done += 1;
    else if (/^부분/.test(result)) c.part += 1;
    else if (/^(미|실패)/.test(result)) c.miss += 1;
  }
  return c;
}

function countItems(body) {
  return body.split(/\r?\n/).filter((l) => /^\s*(?:[-*]|\d+\.)\s+\S/.test(l)).length;
}

function parse(file) {
  const text = readFileSync(join(reportDir, file), 'utf8');
  const map = sections(text);
  const title = (text.match(/^#\s+(.*)$/m)?.[1] ?? file).trim();
  const date = file.match(/(\d{4}-\d{2}-\d{2})/)?.[1] ?? '';
  const sm = file.match(/^(?:세션|session)(\d+)[_-]\d{4}-\d{2}-\d{2}/i);
  const kind = sm ? 'session' : /^qa/i.test(file) ? 'qa' : 'task';
  const conclusionBody = findSection(map, '결론');
  const conclusion = firstParagraph(conclusionBody || text.split(/\r?\n/).slice(1).join('\n'));
  return {
    file, title, date, kind,
    number: sm ? Number(sm[1]) : 0,
    conclusion: conclusion.length > 220 ? conclusion.slice(0, 220) + '...' : conclusion,
    status: classify(conclusion),
    table: tableCounts(findSection(map, '대조표')),
    open: countItems(findSection(map, '미해결')),
  };
}

const files = readdirSync(reportDir).filter((f) => f.endsWith('.md'));
const reports = files.map(parse);
const sessions = reports.filter((r) => r.kind === 'session').sort((a, b) => b.number - a.number);
const qas = reports.filter((r) => r.kind === 'qa').sort((a, b) => b.date.localeCompare(a.date));
const tasks = reports.filter((r) => r.kind === 'task').sort((a, b) => b.date.localeCompare(a.date) || a.file.localeCompare(b.file));
const latest = sessions[0];
const qaForLatest = latest ? qas.some((q) => q.date >= latest.date) : false;
const stamp = reports.map((r) => r.date).sort().at(-1) ?? '';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tableText = (t) => (t.total ? `${t.done}/${t.total}` : '-');

function md() {
  const out = [];
  out.push('# 보고서 대시보드', '', `보고서 ${reports.length}건. 마지막 보고서 날짜는 ${stamp}이다.`, '이 파일은 scripts/build-dashboard.mjs 가 생성한다. 손으로 고치지 않는다.', '');
  out.push('## 요약', '');
  out.push(`- 세션 보고서: ${sessions.length}건`);
  out.push(`- 최신 세션: ${latest ? `${latest.number} (${latest.date}) ${latest.status}` : '없음'}`);
  out.push(`- 최신 세션의 미해결 항목: ${latest ? latest.open : 0}건`);
  out.push(`- QA 보고서: ${qas.length}건${latest && !qaForLatest ? '. 최신 세션 이후의 QA 보고서가 없다.' : ''}`);
  out.push(`- 작업 보고서(Codex 등): ${tasks.length}건`, '');
  out.push('## 최근 세션 15건', '', '| 세션 | 날짜 | 분류 | 대조표 완료 | 미해결 | 결론 |', '| --- | --- | --- | --- | --- | --- |');
  for (const r of sessions.slice(0, 15)) out.push(`| [${r.number}](../.report/${encodeURI(r.file)}) | ${r.date} | ${r.status} | ${tableText(r.table)} | ${r.open} | ${r.conclusion.replace(/\|/g, '/')} |`);
  out.push('', '## QA 보고서', '');
  if (!qas.length) out.push('없음');
  for (const r of qas) out.push(`- [${r.file}](../.report/${encodeURI(r.file)}) ${r.status}`);
  out.push('', '## 작업 보고서 최근 15건', '', '| 보고서 | 날짜 | 분류 | 결론 |', '| --- | --- | --- | --- |');
  for (const r of tasks.slice(0, 15)) out.push(`| [${r.file.replace(/\.md$/, '')}](../.report/${encodeURI(r.file)}) | ${r.date} | ${r.status} | ${r.conclusion.replace(/\|/g, '/')} |`);
  out.push('', '분류는 결론 문장의 단어로 나눈 참고용 값이다. 정확한 판정은 보고서 본문을 본다.', '');
  return out.join('\n');
}

function html() {
  const row = (r, withNo) => `<tr><td>${withNo ? `<a href="../.report/${encodeURI(r.file)}">${r.number}</a>` : `<a href="../.report/${encodeURI(r.file)}">${esc(r.file.replace(/\.md$/, ''))}</a>`}</td><td>${r.date}</td><td><span class="b ${esc(r.status)}">${esc(r.status)}</span></td>${withNo ? `<td>${tableText(r.table)}</td><td>${r.open}</td>` : ''}<td>${esc(r.conclusion)}</td></tr>`;
  const warn = latest && !qaForLatest ? '<p class="warn">최신 세션 이후의 QA 보고서가 없습니다.</p>' : '';
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>보고서 대시보드</title>
<style>
:root{--bg:#f6f4ef;--fg:#1d2a33;--card:#fff;--line:#d9d4c8;--accent:#1d6fa5;--ok:#2b7a4b;--part:#a8741a;--bad:#b3392f;--mute:#6b7680}
@media(prefers-color-scheme:dark){:root{--bg:#14191d;--fg:#e6e9eb;--card:#1c2329;--line:#33404a;--accent:#6bb4e3;--ok:#6fcf97;--part:#e0b25c;--bad:#ef7f75;--mute:#93a0aa}}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,sans-serif;padding:16px}
main{max-width:1000px;margin:0 auto}h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:28px 0 8px}
.mute{color:var(--mute)}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:14px 0}
.card{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:10px 12px}.card b{display:block;font-size:22px}
.warn{color:var(--bad);font-weight:600}.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;background:var(--card)}
th,td{border:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}th{white-space:nowrap}a{color:var(--accent)}
.b{padding:1px 8px;border-radius:10px;border:1px solid var(--line);white-space:nowrap}.b.완료{color:var(--ok)}.b.부분{color:var(--part)}.b.미완료{color:var(--bad)}
</style></head><body><main>
<h1>보고서 대시보드</h1>
<div class="mute">보고서 ${reports.length}건. 마지막 보고서 날짜 ${stamp}. 생성 스크립트 scripts/build-dashboard.mjs</div>
<div class="cards">
<div class="card">세션 보고서<b>${sessions.length}</b></div>
<div class="card">최신 세션<b>${latest ? latest.number : '-'}</b>${latest ? esc(latest.status) : ''}</div>
<div class="card">최신 세션 미해결<b>${latest ? latest.open : 0}</b></div>
<div class="card">QA 보고서<b>${qas.length}</b></div>
<div class="card">작업 보고서<b>${tasks.length}</b></div>
</div>${warn}
<h2>최근 세션 15건</h2><div class="scroll"><table><tr><th>세션</th><th>날짜</th><th>분류</th><th>대조표 완료</th><th>미해결</th><th>결론</th></tr>
${sessions.slice(0, 15).map((r) => row(r, true)).join('\n')}
</table></div>
<h2>QA 보고서</h2>${qas.length ? `<div class="scroll"><table><tr><th>보고서</th><th>날짜</th><th>분류</th><th>결론</th></tr>${qas.map((r) => row(r, false)).join('\n')}</table></div>` : '<p class="mute">없음</p>'}
<h2>작업 보고서 최근 15건</h2><div class="scroll"><table><tr><th>보고서</th><th>날짜</th><th>분류</th><th>결론</th></tr>
${tasks.slice(0, 15).map((r) => row(r, false)).join('\n')}
</table></div>
<p class="mute">분류는 결론 문장의 단어로 나눈 참고용 값입니다. 정확한 판정은 보고서 본문을 봅니다.</p>
</main></body></html>
`;
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'index.html'), html());
writeFileSync(join(outDir, 'summary.md'), md());
console.log(`보고서 ${reports.length}건 처리. 출력 폴더 ${outDir}`);
