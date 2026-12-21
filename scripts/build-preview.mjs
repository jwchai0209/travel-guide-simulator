// 리소스 미리보기 페이지 생성 스크립트
// 사용법: node scripts/build-preview.mjs [미리보기 폴더] [출력 폴더]
// 기본값: .preview 와 _site/preview
// .preview/<작업명-날짜>/ 안의 이미지를 출력 폴더로 복사하고 폰에서 보기 좋은 index.html 을 만든다.
// 외부 패키지가 없다. 생성물은 커밋하지 않는다. Pages 배포 단계에서 만든다.

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const srcDir = process.argv[2] ?? '.preview';
const outDir = process.argv[3] ?? '_site/preview';
const repo = process.env.GITHUB_REPOSITORY ?? 'jwchai0209/travel-guide-simulator';
const IMAGE = new Set(['.png', '.webp', '.gif', '.jpg', '.jpeg', '.svg']);
const FILE_LIMIT = 2 * 1024 * 1024;
const TASK_LIMIT = 20 * 1024 * 1024;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dateOf = (name) => name.match(/(\d{4}-\d{2}-\d{2})$/)?.[1] ?? '';

function listImages(dir, rel = '') {
  const found = [];
  for (const entry of readdirSync(join(dir, rel), { withFileTypes: true })) {
    const path = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) found.push(...listImages(dir, path));
    else if (IMAGE.has(extname(entry.name).toLowerCase())) found.push(path);
  }
  return found.sort((a, b) => a.localeCompare(b, 'ko'));
}

const tasks = existsSync(srcDir)
  ? readdirSync(srcDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort((a, b) => dateOf(b).localeCompare(dateOf(a)) || a.localeCompare(b))
  : [];

const warnings = [];
const sections = [];
for (const task of tasks) {
  const images = listImages(join(srcDir, task));
  let total = 0;
  for (const img of images) {
    const from = join(srcDir, task, img);
    const size = statSync(from).size;
    total += size;
    if (size > FILE_LIMIT) warnings.push(`${task}/${img} 가 2MB를 넘는다 (${size} 바이트)`);
    const to = join(outDir, task, img);
    mkdirSync(join(to, '..'), { recursive: true });
    copyFileSync(from, to);
  }
  if (total > TASK_LIMIT) warnings.push(`${task} 의 합계가 20MB를 넘는다 (${total} 바이트)`);
  const notePath = join(srcDir, task, 'note.txt');
  const note = existsSync(notePath) ? readFileSync(notePath, 'utf8').trim() : '';
  const report = existsSync(join('.report', `${task}.md`))
    ? `<a href="https://github.com/${repo}/blob/main/.report/${encodeURI(task)}.md">보고서</a>`
    : '';
  const figures = images
    .map((img) => `<figure><a href="${encodeURI(`${task}/${img}`)}"><img src="${encodeURI(`${task}/${img}`)}" alt="${esc(img)}" loading="lazy"></a><figcaption>${esc(img)}</figcaption></figure>`)
    .join('\n');
  sections.push(`<section id="${esc(task)}"><h2>${esc(task)}</h2><p class="mute">${images.length}개 ${report}</p>${note ? `<p>${esc(note).replace(/\n/g, '<br>')}</p>` : ''}<div class="grid">${figures}</div></section>`);
}

const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>리소스 미리보기</title>
<style>
:root{--bg:#f6f4ef;--fg:#1d2a33;--card:#fff;--line:#d9d4c8;--accent:#1d6fa5;--mute:#6b7680;--c1:#e6e2d8;--c2:#f3f0e8}
@media(prefers-color-scheme:dark){:root{--bg:#14191d;--fg:#e6e9eb;--card:#1c2329;--line:#33404a;--accent:#6bb4e3;--mute:#93a0aa;--c1:#2a3239;--c2:#242b31}}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,sans-serif;padding:16px}
main{max-width:1000px;margin:0 auto}h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:28px 0 4px;word-break:break-all}
.mute{color:var(--mute);margin:2px 0 8px}a{color:var(--accent)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}
figure{margin:0;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:8px}
figure img{display:block;width:100%;height:auto;border-radius:4px;background:repeating-conic-gradient(var(--c1) 0% 25%,var(--c2) 0% 50%) 50%/16px 16px}
figcaption{font-size:12px;color:var(--mute);margin-top:6px;word-break:break-all}
</style></head><body><main>
<h1>리소스 미리보기</h1>
<p class="mute"><a href="../">대시보드로</a>. 그림을 누르면 크게 열립니다. 투명한 배경은 바둑판으로 보입니다.</p>
${sections.length ? sections.join('\n') : '<p class="mute">아직 올라온 미리보기가 없습니다.</p>'}
</main></body></html>
`;

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'index.html'), html);
for (const w of warnings) console.warn(`경고: ${w}`);
console.log(`미리보기 ${tasks.length}건 처리. 출력 폴더 ${outDir}`);
