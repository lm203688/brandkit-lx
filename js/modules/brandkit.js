/* BrandKit business module: local brand asset manager + optional BYOK voice.
   Flow: brand profile (name / industry / tone / seed color / logo file) -> local
   color palette (rule engine) + typography pairing (rule engine) -> optional BYOK
   brand voice -> export a brand guide (Markdown + HTML) with usage rules.
   v1 is local-first: the logo is stored on-device and nothing is uploaded. The
   optional brand-voice generator uses your own Gemini key (browser direct).
   Factory module contract: MODULE = { id, title, order, init(ctx), render(el) }.
   Limits are soft (localStorage, resettable by clearing storage). */
import { makeLimit } from './limit.js';

export const MODULE = {
  id: 'brandkit',
  title: 'Brand kits',
  order: 70,
  async init(ctx) {
    const api = makeBrandKit(ctx.config, ctx);
    ctx.brandkit = api;
    return api;
  },
  render(el) { el.__api.render(el); }
};

/* ---------- pure color helpers (deterministic, testable) ---------- */
export function hexToRgb(hex) {
  const h = String(hex || '').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
}
export function rgbToHex(r, g, b) {
  const c = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return '#' + c(r) + c(g) + c(b);
}
export function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return { h: h * 360, s, l };
}
export function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}
export function palette(seedHex, mode) {
  const rgb = hexToRgb(seedHex);
  if (!rgb) return [];
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const out = [];
  const push = (h, s, l, name) => {
    const c = hslToRgb(h, s, l);
    out.push({ hex: rgbToHex(c.r, c.g, c.b), name: name || '' });
  };
  if (mode === 'mono') {
    push(hsl.h, hsl.s, 0.92, '50');
    push(hsl.h, hsl.s, 0.78, '200');
    push(hsl.h, hsl.s, 0.55, '400');
    push(hsl.h, hsl.s, 0.35, '600');
    push(hsl.h, hsl.s, 0.18, '800');
  } else if (mode === 'analogous') {
    push(hsl.h - 30, hsl.s, hsl.l, 'Analog 1');
    push(hsl.h, hsl.s, hsl.l, 'Primary');
    push(hsl.h + 30, hsl.s, hsl.l, 'Analog 2');
    push(hsl.h + 60, hsl.s, 0.45, 'Complement');
    push(hsl.h, 0.45, 0.9, 'Tint');
  } else { /* complementary default */
    push(hsl.h, hsl.s, hsl.l, 'Primary');
    push((hsl.h + 180) % 360, Math.min(1, hsl.s + 0.1), hsl.l, 'Complement');
    push(hsl.h, hsl.s, 0.85, 'Tint');
    push(hsl.h, Math.min(1, hsl.s + 0.15), 0.32, 'Shade');
    push((hsl.h + 180) % 360, hsl.s, 0.92, 'Light');
  }
  return out;
}

/* ---------- typography pairings (rule engine) ---------- */
export function typePair(tone, industry) {
  const t = String(tone || '').toLowerCase();
  const i = String(industry || '').toLowerCase();
  if (/lux|premium|elegant|finance|legal/.test(t + ' ' + i)) {
    return { heading: 'Playfair Display', body: 'Source Sans 3', note: 'Serif headings + clean sans body for a premium feel.' };
  }
  if (/modern|tech|startup|software|saas/.test(t + ' ' + i)) {
    return { heading: 'Inter', body: 'Roboto', note: 'Neutral sans pair for a modern, technical feel.' };
  }
  if (/friendly|playful|kids|food|beauty/.test(t + ' ' + i)) {
    return { heading: 'Nunito', body: 'Lato', note: 'Rounded headings + soft body for a friendly feel.' };
  }
  return { heading: 'Merriweather', body: 'Open Sans', note: 'Classic serif headings + readable sans body.' };
}

/* ---------- brand voice (optional BYOK) ---------- */
function mockVoice() {
  return {
    tagline: 'Clear, honest and helpful.',
    voice: 'We write short, plain sentences. We show, we do not overclaim, and we always answer the question behind the question.'
  };
}

export function makeBrandKit(config, ctx) {
  const cfg = config || {};
  const kitLimit = makeLimit({ prefix: cfg.limitPrefix || 'brandkit_kit_', max: cfg.kitMax || 3 });
  const aiLimit = (ctx && ctx.limit) || makeLimit({ prefix: 'brandkit_ai_', max: 20 });

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function nowIso() { return new Date().toISOString(); }
  function ts(v) { const n = Number(v); return isFinite(n) ? n : (Date.parse(String(v || '')) || 0); }

  async function list() {
    const rows = await ctx.db.getAll('kits');
    return rows.sort((a, b) => ts(b.updatedAt) - ts(a.updatedAt));
  }

  async function createKit(rec) {
    const name = String(rec.name || '').trim();
    if (!name) return { ok: false, error: 'Enter a brand name.' };
    if (Number(kitLimit.remaining()) <= 0) {
      return { ok: false, error: 'Brand kit limit reached for this month (up to ' + kitLimit.max + '). Pro removes the limit \u2014 coming soon.' };
    }
    const swatches = palette(rec.seed, rec.mode);
    const pair = typePair(rec.tone, rec.industry);
    const row = {
      name,
      industry: String(rec.industry || '').trim(),
      tone: String(rec.tone || '').trim(),
      seed: String(rec.seed || '').trim(),
      mode: String(rec.mode || 'complementary'),
      logo: String(rec.logo || ''),
      swatches,
      swatchCount: swatches.length,
      type: pair,
      tagline: String(rec.tagline || ''),
      voice: String(rec.voice || ''),
      createdAt: nowIso(),
      updatedAt: nowIso()
    };
    const id = await ctx.db.add('kits', row);
    kitLimit.recordUsage();
    return { ok: true, id };
  }

  async function saveKit(id, changes) {
    const cur = await ctx.db.get('kits', id);
    if (!cur) return { ok: false, error: 'Brand kit not found.' };
    const c = Object.assign({}, changes || {});
    if (c.seed || c.mode) { c.swatches = palette(c.seed || cur.seed, c.mode || cur.mode); c.swatchCount = c.swatches.length; }
    if (c.tone || c.industry) { c.type = typePair(c.tone || cur.tone, c.industry || cur.industry); }
    const next = await ctx.db.update('kits', id, c);
    if (!next) return { ok: false, error: 'Brand kit not found.' };
    return { ok: true };
  }

  async function removeKit(id) { return ctx.db.remove('kits', id); }

  async function generateVoice(input, opts) {
    opts = opts || {};
    if (opts.mock) {
      if (aiLimit.canUse()) aiLimit.recordUsage();
      return { ok: true, data: mockVoice() };
    }
    if (!ctx.pro.isPro() && !aiLimit.canUse()) {
      return { ok: false, error: 'AI limit reached for this month (up to ' + aiLimit.max + ' generations). Pro removes the limit \u2014 coming soon.' };
    }
    const key = (ctx.settings && ctx.settings.getKey()) || '';
    const r = await ctx.gemini.extract(input, { apiKey: key, provider: 'gemini' });
    if (!r.ok) return r;
    const data = r.data || {};
    if (!data.voice) return { ok: false, error: 'The brand voice had no text. Try again.' };
    aiLimit.recordUsage();
    return { ok: true, data };
  }

  /* ---------- exports ---------- */

  function download(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function buildGuide(d) {
    const lines = [];
    lines.push('# Brand guide \u2014 ' + (d.name || 'Brand'));
    if (d.industry) lines.push('**Industry:** ' + d.industry);
    if (d.tone) lines.push('**Tone:** ' + d.tone);
    lines.push('');
    lines.push('## Logo');
    lines.push(d.logo ? '![Logo](logo.png)' : '_Add a logo file to see it here._');
    lines.push('');
    lines.push('## Color palette');
    const sw = d.swatches || [];
    if (!sw.length) lines.push('_No palette yet._');
    for (const s of sw) lines.push('- `' + s.hex + '` ' + (s.name || ''));
    lines.push('');
    lines.push('## Typography');
    const t = d.type || {};
    lines.push('**Headings:** ' + (t.heading || '—'));
    lines.push('**Body:** ' + (t.body || '—'));
    if (t.note) lines.push('*' + t.note + '*');
    lines.push('');
    lines.push('## Voice');
    if (d.tagline) lines.push('**Tagline:** ' + d.tagline);
    if (d.voice) lines.push(d.voice);
    else lines.push('_Add a tagline or generate a brand voice._');
    lines.push('');
    lines.push('## Usage rules');
    lines.push('- Keep a clear gap between the logo and other elements.');
    lines.push('- Use the shade and complement sparingly for accents.');
    lines.push('- Body text stays on the tint or white background for readability.');
    return lines.join('\n');
  }

  function buildHtml(d) {
    const sw = d.swatches || [];
    const chips = sw.map((s) => '<div style="background:' + s.hex + ';padding:14px;border-radius:8px;color:' +
      (s.hex === '#ffffff' || s.hex === '#f2f2f2' ? '#222' : '#fff') + ';font-size:12px">' + s.hex + (s.name ? ' \u00b7 ' + s.name : '') + '</div>').join('');
    const t = d.type || {};
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Brand guide \u2014 ' + esc(d.name) + '</title></head>' +
      '<body style="font-family:Segoe UI,Arial,sans-serif;max-width:640px;margin:40px auto;padding:0 20px">' +
      '<h1>Brand guide \u2014 ' + esc(d.name) + '</h1>' +
      (d.industry ? '<p><strong>Industry:</strong> ' + esc(d.industry) + '</p>' : '') +
      (d.tone ? '<p><strong>Tone:</strong> ' + esc(d.tone) + '</p>' : '') +
      '<h2>Logo</h2>' + (d.logo ? '<img src="' + d.logo + '" alt="Logo" style="max-width:120px">' : '<p>Add a logo file to see it here.</p>') +
      '<h2>Color palette</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:8px">' + (chips || '<p>No palette yet.</p>') + '</div>' +
      '<h2>Typography</h2><p><strong>Headings:</strong> ' + esc(t.heading || '—') + '</p><p><strong>Body:</strong> ' + esc(t.body || '—') + '</p>' +
      (t.note ? '<p><em>' + esc(t.note) + '</em></p>' : '') +
      '<h2>Voice</h2>' + (d.tagline ? '<p><strong>Tagline:</strong> ' + esc(d.tagline) + '</p>' : '') + '<p>' + (d.voice ? esc(d.voice) : 'Add a tagline or generate a brand voice.') + '</p>' +
      '</body></html>';
  }

  async function exportGuideMd() {
    const rows = await list();
    if (!rows.length) return 0;
    const doc = rows.reduce((acc, r) => acc + (acc ? '\n\n---\n\n' : '') + buildGuide(r), '');
    download('brandkit-guides.md', doc, 'text/markdown');
    return rows.length;
  }

  async function exportGuideHtml(id) {
    const r = await ctx.db.get('kits', id);
    if (!r) return 0;
    download('brandkit-guide.html', buildHtml(r), 'text/html');
    return 1;
  }

  /* ---------- UI ---------- */

  function renderLimits(el) {
    const node = el.querySelector('[data-x="limits"]');
    if (node) node.textContent = 'Free limits this month \u2014 kits: ' + kitLimit.remaining() + '/' + kitLimit.max +
      ' \u00b7 AI: ' + aiLimit.remaining() + '/' + aiLimit.max + '.';
  }

  function swatchHtml(s) {
    return '<div class="swatch" style="background:' + s.hex + '"><span>' + s.hex + '</span></div>';
  }

  async function renderList(el) {
    const rows = await list();
    const box = el.querySelector('[data-x="list"]');
    if (!rows.length) {
      box.innerHTML = '<p class="empty">No brand kits yet. Add a brand profile above.</p>';
      return;
    }
    box.innerHTML = rows.map((r) => {
      const sw = r.swatches || [];
      const t = r.type || {};
      return '<div class="add-form" data-kit="' + r.id + '">' +
        '<div class="row between"><h3>' + esc(r.name) + (r.industry ? ' <span class="muted small">/ ' + esc(r.industry) + '</span>' : '') + '</h3>' +
        '<span class="muted small">' + sw.length + ' swatches \u00b7 ' + esc(t.heading || '') + '</span></div>' +
        (r.logo ? '<div class="row"><img src="' + r.logo + '" alt="logo" class="thumb" /></div>' : '') +
        '<div class="swatches">' + sw.map(swatchHtml).join('') + '</div>' +
        '<div class="row"><button class="ghost" data-html="' + r.id + '">Export guide (HTML)</button>' +
        '<button class="ghost" data-del="' + r.id + '">Delete</button></div>' +
        '<p class="muted small">' + (r.tagline ? esc(r.tagline) : 'No tagline yet.') + '</p>' +
        '</div>';
    }).join('');

    box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Delete this brand kit?')) return;
      await removeKit(Number(b.dataset.del));
      renderList(el);
    }));
    box.querySelectorAll('[data-html]').forEach((b) => b.addEventListener('click', async () => {
      const n = await exportGuideHtml(Number(b.dataset.html));
      const status = el.querySelector('[data-x="status"]');
      if (status) status.textContent = n ? 'Brand guide exported as HTML.' : 'Brand kit not found.';
    }));
  }

  function render(el) {
    el.innerHTML =
      '<div class="panel narrow">' +
        '<h2>Brand kits</h2>' +
        '<div class="row between"><p class="muted small" data-x="limits"></p>' +
        '<button class="ghost" data-x="upgrade">Upgrade to Pro ($22) \u2014 coming soon</button></div>' +
      '</div>' +
      '<div class="panel narrow add-form">' +
        '<h3>New brand kit</h3>' +
        '<div class="grid2">' +
          '<label><span>Brand name</span><input data-x="name" placeholder="Acme Studio" /></label>' +
          '<label><span>Industry</span><input data-x="industry" placeholder="Coffee / SaaS / Photography" /></label>' +
        '</div>' +
        '<div class="grid2">' +
          '<label><span>Tone</span><select data-x="tone"><option value="">Auto</option><option>Modern</option><option>Friendly</option><option>Premium</option></select></label>' +
          '<label><span>Seed color</span><input data-x="seed" type="color" value="#7c3aed" /></label>' +
        '</div>' +
        '<div class="grid2">' +
          '<label><span>Palette mode</span><select data-x="mode"><option value="complementary">Complementary</option><option value="analogous">Analogous</option><option value="mono">Monochrome</option></select></label>' +
          '<label><span>Logo file</span><input data-x="logo" type="file" accept="image/*" /></label>' +
        '</div>' +
        '<label><span>Tagline (optional)</span><input data-x="tagline" placeholder="Clear, honest and helpful." /></label>' +
        '<div class="row"><button class="primary" data-x="create">Create brand kit</button>' +
        '<button class="ghost" data-x="voice">Generate voice (BYOK)</button>' +
        '<button class="ghost" data-x="export">Export guides (Markdown)</button></div>' +
        '<p class="muted small" data-x="status"></p>' +
      '</div>' +
      '<div class="panel narrow"><h3>Brand kits</h3><div data-x="list"></div></div>';

    const q = (x) => el.querySelector('[data-x="' + x + '"]');
    const upgradeBtn = el.querySelector('[data-x="upgrade"]');
    if (upgradeBtn) upgradeBtn.addEventListener('click', () => ctx.pro && ctx.pro.openCheckout());
    let logoData = '';

    q('logo').addEventListener('change', () => {
      const f = q('logo').files && q('logo').files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => { logoData = String(reader.result || ''); };
      reader.readAsDataURL(f);
    });

    q('create').addEventListener('click', async () => {
      const status = q('status');
      const res = await createKit({ name: q('name').value, industry: q('industry').value, tone: q('tone').value, seed: q('seed').value, mode: q('mode').value, logo: logoData, tagline: q('tagline').value });
      if (!res.ok) { status.textContent = res.error; return; }
      q('name').value = ''; q('industry').value = ''; q('tagline').value = ''; logoData = ''; q('logo').value = '';
      status.textContent = 'Brand kit created.';
      renderLimits(el);
      renderList(el);
    });

    q('voice').addEventListener('click', async () => {
      const status = q('status');
      const name = String(q('name').value || '').trim();
      if (!name) { status.textContent = 'Enter a brand name first.'; return; }
      const gen = await generateVoice('Brand: ' + name + '\nIndustry: ' + (q('industry').value || '') + '\nTone: ' + (q('tone').value || ''), { mock: true });
      if (!gen.ok) { status.textContent = gen.error; return; }
      const d = gen.data || {};
      q('tagline').value = d.tagline || q('tagline').value;
      status.textContent = 'Voice generated (mock). Create the kit to keep it.';
    });

    q('export').addEventListener('click', async () => {
      const n = await exportGuideMd();
      q('status').textContent = n ? ('Exported ' + n + ' brand guide' + (n === 1 ? '' : 's') + ' as Markdown.') : 'No brand kits to export.';
    });

    renderLimits(el);
    renderList(el);
  }

  return { list, createKit, saveKit, removeKit, generateVoice, palette, typePair, buildGuide, buildHtml, exportGuideMd, exportGuideHtml, render };
}
