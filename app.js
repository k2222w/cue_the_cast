import { types, sources, demo } from './catalog.js';
import { makeZip } from './zip.js';

// Icon paths from Tabler Icons (MIT).
const paths = {
  category: '<path d="M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z"/>',
  source: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07L11.75 5.2m2.25 5.8a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.72-1.72"/>',
  calendar: '<path d="M8 4v4m8-4v4M4 10h16"/><rect x="4" y="6" width="16" height="15" rx="2"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  images: '<rect x="5" y="6" width="15" height="14" rx="2"/><path d="M16 3H6a4 4 0 0 0-4 4v9m3 1 4-4 3 3 3-3 5 5"/><circle cx="15" cy="10" r=".7"/>',
};
const $ = selector => document.querySelector(selector);
function icon(name) {
  const el = document.createElement('span');
  el.dataset.icon = name;
  el.setAttribute('aria-hidden', 'true');
  drawIcon(el);
  return el;
}
function drawIcon(el) {
  el.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + paths[el.dataset.icon] + '</svg>';
}
document.querySelectorAll('[data-icon]').forEach(drawIcon);

function element(tag, css, value) {
  const node = document.createElement(tag);
  if (css) node.className = css;
  if (value !== undefined) node.textContent = value;
  return node;
}
function mediaUrl(path) {
  return new URL(path.startsWith('/') ? '.' + path : path, import.meta.url);
}

function image(url, alt) {
  const node = element('img');
  node.src = mediaUrl(url);
  node.alt = alt;
  node.decoding = 'async';
  return node;
}
function button(css, label) {
  const node = element('button', css);
  node.type = 'button';
  node.setAttribute('aria-label', label);
  return node;
}
function fillOptions(select, label, values) {
  select.add(new Option(label, ''));
  for (const value of values) select.add(new Option(value, value));
}

const filterType = $('#type-filter');
const filterSource = $('#source-filter');
const filterDate = $('#date-filter');
const search = $('#search');
const filterControls = [filterType, filterSource, filterDate, search];
fillOptions(filterType, '类型 · 所有', types);
fillOptions(filterSource, '来源 · 所有', sources);
for (const control of filterControls) {
  control.addEventListener(control === search ? 'input' : 'change', render);
}

let records = [demo];
let loadError = false;
let pending = true;
const dateFormat = new Intl.DateTimeFormat('zh-CN', {year:'numeric',month:'numeric',day:'numeric'});

function entryDate(record) {
  return '入库时间 · ' + dateFormat.format(new Date(record.createdAt));
}

function contributorText(record) {
  return '填报人 · ' + (record.contributor?.trim() || '未填写');
}

function showHashtags(container, hashtags = []) {
  container.replaceChildren(...hashtags.map(tag => element('span', 'hashtag', tag)));
  container.hidden = hashtags.length === 0;
}

function recordSources(record) {
  return Array.isArray(record.source) ? record.source : [record.source].filter(Boolean);
}

function setCopyrightChip(chip, record) {
  chip.hidden = typeof record.hasCopyright !== 'boolean';
  chip.dataset.copyright = record.hasCopyright ? 'yes' : 'no';
  chip.textContent = chip.hidden ? '' : (record.hasCopyright ? '有版权' : '无版权');
}

function card(record) {
  const container = element('article', 'card');
  const cover = element('div', 'cover');
  cover.append(image(record.images[record.cover], record.name + '首图'));

  const details = element('div', 'card-details');
  const tags = element('div', 'tags');
  tags.append(element('span', 'tag', record.type), ...recordSources(record).map(source => element('span', 'tag', source)));
  const contributor = element('p', 'card-contributor', contributorText(record));
  const date = element('p', 'card-date', entryDate(record));
  const hashtags = element('div', 'hashtags');
  showHashtags(hashtags, record.hashtags);

  const bottom = element('div', 'card-bottom');
  const copyrightChip = element('span', 'copyright-chip');
  setCopyrightChip(copyrightChip, record);
  const galleryLabel = element('span', 'gallery-label');
  galleryLabel.append(icon('images'), '图库 · ' + record.images.length + ' 张');
  bottom.append(copyrightChip, galleryLabel);

  const openCard = button('card-open', '打开 ' + record.name + ' 的图库，共 ' + record.images.length + ' 张');
  openCard.setAttribute('aria-haspopup', 'dialog');
  openCard.addEventListener('click', () => openGallery(record));
  details.append(element('h3', '', record.name), tags, hashtags, contributor, date, bottom);
  container.append(cover, details, openCard);
  return container;
}

function filterTitle(hasKeywords) {
  const type = filterType.value;
  const source = filterSource.value;
  const date = filterDate.value ? filterDate.selectedOptions[0].textContent : '';
  const selected = [type, source, date].filter(Boolean);
  if (selected.length > 1) return selected.join(' · ');
  if (type) return type;
  if (source) return source + '角色';
  if (date) return date + '入库的角色';
  return hasKeywords ? '搜索结果' : '全部角色';
}

function timeBoundary(value) {
  const date = new Date();
  if (value === '30') return date.setDate(date.getDate() - 30);
  if (!value) return -Infinity;
  const originalDay = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() - 6);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return date.setDate(Math.min(originalDay, lastDay));
}

function render() {
  const keywords = search.value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  const after = timeBoundary(filterDate.value);
  const matches = records.filter(record => {
    const origin = recordSources(record);
    const haystack = [record.name, record.type, ...origin, record.contributor, ...(record.hashtags ?? [])].join(' ').toLocaleLowerCase();
    return (!filterType.value || record.type === filterType.value)
      && (!filterSource.value || origin.includes(filterSource.value))
      && Date.parse(record.createdAt) >= after
      && keywords.every(keyword => haystack.includes(keyword));
  });
  for (const control of [filterType, filterSource, filterDate]) control.classList.toggle('has-value', Boolean(control.value));
  $('#library-title').textContent = filterTitle(keywords.length > 0);
  $('#count').textContent = matches.length + ' 个角色';
  $('#cards').replaceChildren(...matches.map(card));
  const status = $('#library-status');
  status.hidden = !loadError && matches.length > 0;
  status.textContent = loadError ? '暂时无法读取团队素材，刷新页面可重试。'
    : pending ? '正在读取角色…' : '没有符合条件的角色，试试调整筛选或关键词。';
}
render();
// Display existing records under the new categories without rewriting stored data.
const legacyTypes = new Map([
  ['宠物', '宠物IP'], ['meme', '抽象IP'], ['IP角色', '官方IP'], ['虚拟人', '抽象IP'], ['其他', '抽象IP'],
]);

async function refresh() {
  try {
    const response = await fetch(new URL('./api/characters.json', import.meta.url), { cache:'no-store' });
    if (!response.ok) throw new Error('读取失败');
    const saved = await response.json();
    records = [...saved.map(record => ({...record, type:legacyTypes.get(record.type) ?? record.type})), demo]
      .sort((a,b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    loadError = false;
  } catch {
    loadError = true;
  } finally {
    pending = false;
    render();
  }
}
refresh();

const gallery = $('#gallery');
let galleryRecord;
let activePhoto;
function openGallery(record) {
  galleryRecord = record;
  activePhoto = record.cover;
  $('#gallery-title').textContent = record.name;
  setCopyrightChip($('#gallery-copyright'), record);
  $('#gallery-meta').textContent = [record.type, ...recordSources(record)].join(' · ');
  $('#gallery-contributor').textContent = contributorText(record);
  $('#gallery-date').textContent = entryDate(record);
  const origin = record.origin?.trim() ?? '';
  $('#gallery-origin-text').textContent = origin;
  $('#gallery-origin').hidden = !origin;
  downloadStatus.hidden = true;
  downloadButton.disabled = downloading || !record.images.length;
  showHashtags($('#gallery-hashtags'), record.hashtags);
  $('#gallery-strip').replaceChildren(...record.images.map((url, index) => {
    const thumb = button('', '查看第 ' + (index + 1) + ' 张' + (index === record.cover ? '，首图' : ''));
    thumb.append(image(url, ''));
    thumb.addEventListener('click', () => setGalleryPhoto(index));
    return thumb;
  }));
  $('#gallery-prev').hidden = $('#gallery-next').hidden = record.images.length < 2;
  gallery.showModal();
  setGalleryPhoto(activePhoto);
}
function setGalleryPhoto(index) {
  const length = galleryRecord.images.length;
  activePhoto = (index + length) % length;
  const photo = $('#gallery-image');
  photo.src = mediaUrl(galleryRecord.images[activePhoto]);
  photo.alt = galleryRecord.name + '，第 ' + (activePhoto + 1) + ' 张';
  $('#gallery-index').textContent = (activePhoto + 1) + ' / ' + length;
  [...$('#gallery-strip').children].forEach((thumb, i) => {
    if (i === activePhoto) {
      thumb.setAttribute('aria-current', 'true');
      thumb.scrollIntoView({block:'nearest',inline:'nearest'});
    } else thumb.removeAttribute('aria-current');
  });
}
$('#gallery-prev').addEventListener('click', () => setGalleryPhoto(activePhoto - 1));
$('#gallery-next').addEventListener('click', () => setGalleryPhoto(activePhoto + 1));
gallery.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  setGalleryPhoto(activePhoto + (event.key === 'ArrowRight' ? 1 : -1));
});

function isGalleryBackdrop(event) {
  if (event.target !== gallery) return false;
  const { left, top, right, bottom } = gallery.getBoundingClientRect();
  return event.clientX < left || event.clientX >= right
    || event.clientY < top || event.clientY >= bottom;
}

let pointerStartedOnBackdrop = false;
gallery.addEventListener('pointerdown', event => {
  pointerStartedOnBackdrop = isGalleryBackdrop(event);
});
gallery.addEventListener('click', event => {
  if (pointerStartedOnBackdrop && isGalleryBackdrop(event)) gallery.close();
  pointerStartedOnBackdrop = false;
});

gallery.querySelector('[data-close]').addEventListener('click', () => gallery.close());

const downloadButton = $('#gallery-download');
const downloadLabel = $('#download-label');
const downloadStatus = $('#download-status');
const imageExtensions = new Map([
  ['image/jpeg','jpg'], ['image/png','png'], ['image/webp','webp'],
  ['image/gif','gif'], ['image/avif','avif'],
]);
let downloading = false;

downloadButton.addEventListener('click', async () => {
  const record = galleryRecord;
  if (downloading || !record?.images.length) return;
  downloading = true;
  downloadButton.disabled = true;
  downloadStatus.hidden = true;
  downloadLabel.textContent = '正在打包…';
  try {
    const entries = [];
    for (const [index, url] of record.images.entries()) {
      const response = await fetch(mediaUrl(url));
      if (!response.ok) throw new Error('图片读取失败');
      const extension = imageExtensions.get(response.headers.get('content-type')?.split(';')[0]);
      const number = String(index + 1).padStart(2, '0');
      const name = record.imageNames?.[index] ?? ('图片' + number + '.' + (extension ?? 'img'));
      entries.push({name, bytes:new Uint8Array(await response.arrayBuffer())});
    }
    const url = URL.createObjectURL(makeZip(entries));
    const link = element('a');
    link.href = url;
    link.download = record.name.replace(/[<>:"/\\|?*]/g, '_') + ' - 图库.zip';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch {
    if (gallery.open && galleryRecord === record) {
      downloadStatus.textContent = '暂时无法打包图片，请重试。';
      downloadStatus.hidden = false;
    }
  } finally {
    downloading = false;
    downloadButton.disabled = !galleryRecord?.images.length;
    downloadLabel.textContent = '打包下载';
  }
});
