// 把源仓库 works.json 的一条记录，规整成本站的字段。
// 预览版构建脚本和线上同步任务共用这一份，保证两边口径一致。

export const SECTION_MAP = {
  游戏: '游戏',
  '3D 场景': '3D 世界',
  '网页与工具': '网页工具',
  '视频与动画（附源码）': '动画',
  'video-only': '仅视频',
};

const URL_RE = /https?:\/\/[^\s，,）)]+/i;

export function pickUrl(list) {
  for (const item of list || []) {
    const s = typeof item === 'string' ? item : String(item?.url ?? '');
    const m = s.match(URL_RE);
    if (m) return m[0];
  }
  return '';
}

export function normalizeWork(raw, opts = {}) {
  const gifBase = opts.gifBase ?? '';
  const thumbBase = opts.thumbBase ?? '/thumbs/';
  const playUrl = String(raw.url ?? '').trim();
  const videoOnly = !playUrl;
  const video = Array.isArray(raw.videos) && raw.videos[0] ? raw.videos[0] : null;

  const githubInExtra = (raw.extra_links || []).find((l) => /github\.com/i.test(String(l)));
  const playIsRepo = /github\.com/i.test(playUrl);
  const repoUrl = playIsRepo ? playUrl : pickUrl(githubInExtra ? [githubInExtra] : []);

  const preview = String(raw.preview ?? '').trim();
  const file = preview.split('/').pop() || '';
  const thumb = file ? `${thumbBase}${file.replace(/\.gif$/i, '.webp')}` : '';

  return {
    source_id: Number.isFinite(Number(raw.id)) ? Number(raw.id) : null,
    name: String(raw.title_zh ?? raw.title ?? '').trim(),
    name_en: String(raw.title ?? '').trim(),
    desc: String(raw.description_zh ?? raw.description ?? '').trim(),
    desc_en: String(raw.description ?? '').trim(),
    author: String(raw.author ?? '').trim(),
    category: SECTION_MAP[raw.section] ?? '游戏',
    play_url: playUrl,
    repo_url: repoUrl,
    post_url: String(raw.post ?? '').trim(),
    likes: Number.isFinite(Number(raw.likes)) ? Math.max(0, Number(raw.likes)) : 0,
    video_only: videoOnly ? 1 : 0,
    preview_gif: preview ? (preview.startsWith('http') ? preview : gifBase + preview) : '',
    thumb_url: thumb,
    video_url: video ? String(video.url ?? '') : '',
    video_duration_s: video && Number.isFinite(Number(video.duration_s)) ? Number(video.duration_s) : 0,
    added_at: String(raw.added ?? '').trim(),
  };
}

export const SYNC_FIELDS = [
  'name', 'name_en', 'desc', 'desc_en', 'author', 'category',
  'play_url', 'repo_url', 'post_url',
  'preview_gif', 'thumb_url', 'video_url', 'video_duration_s',
];

// 手工改过的行：只允许同步这些「客观计量」字段，正文类字段一律不动
export const METRIC_FIELDS = ['likes', 'preview_gif', 'thumb_url', 'video_url', 'video_duration_s'];
