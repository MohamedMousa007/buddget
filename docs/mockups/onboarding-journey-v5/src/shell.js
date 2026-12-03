// Viewer: rail, phone frames, modes (journey / before-after / board), theme, language, width. Hash = current screen.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const all = [...document.querySelectorAll('#screens > section.scr')];
  const byId = Object.fromEntries(all.map((s) => [s.dataset.id, s]));
  const proposed = all.filter((s) => s.dataset.group !== 'Before: today');
  const HEIGHT = { 393: 852, 360: 780, 320: 568 };
  const store = { get(k, d) { try { return localStorage.getItem('ob2.' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('ob2.' + k, v); } catch {} } };
  const st = { mode: store.get('mode', 'journey'), theme: store.get('theme', 'light'), lang: store.get('lang', 'en'), width: store.get('width', '393'), bar: store.get('bar', 'on') };
  let cur = location.hash.slice(1) && byId[location.hash.slice(1)] ? location.hash.slice(1) : proposed[0]?.dataset.id;

  // Rail
  const rail = $('#rail');
  let lastGroup = null; let n = 0;
  for (const s of all) {
    if (s.dataset.group !== lastGroup) { lastGroup = s.dataset.group; const h = document.createElement('h3'); h.textContent = lastGroup; rail.append(h); }
    const a = document.createElement('a'); a.href = '#' + s.dataset.id; a.dataset.id = s.dataset.id;
    a.innerHTML = `<span class="n">${s.dataset.num ?? ++n}</span><span>${s.dataset.title}</span>`;
    rail.append(a);
  }

  function frame(s, theme, cap) {
    const desk = s.dataset.frame === 'desktop';
    const w = desk ? 1280 : +st.width, h = desk ? 800 : HEIGHT[w];
    const wrap = document.createElement('div'); wrap.className = 'ph';
    const scale = document.createElement('div'); scale.className = 'ph-scale';
    const dev = document.createElement('div'); dev.className = 'ph-device w' + w + (desk ? ' desk' : '') + (theme === 'dark' ? ' dark' : '') + (st.bar === 'on' ? ' bar-on' : '');
    dev.style.width = w + 'px'; dev.style.height = h + 'px';
    const body = document.createElement('div'); body.className = 'scr-body'; body.innerHTML = s.innerHTML; if (s.dataset.tour) body.dataset.tour = s.dataset.tour;
    body.querySelectorAll('template[data-notes]').forEach((t) => t.remove());
    dev.append(body); if (!desk) dev.append(Object.assign(document.createElement('div'), { className: 'ph-island' }));
    scale.append(dev); wrap.append(scale);
    if (cap) { const c = document.createElement('div'); c.className = 'ph-cap'; c.innerHTML = cap; wrap.append(c); }
    window.OB2?.hydrate(body);
    return { wrap, scale, dev, w, h };
  }

  function fit(frames, maxH, perRow = frames.length) {
    const stageW = document.getElementById('stage').clientWidth - 32;
    for (const f of frames) {
      const k = Math.min(1, maxH / (f.h + 24), (stageW - (perRow - 1) * 40) / perRow / f.w);
      f.dev.style.transform = `scale(${k})`; f.scale.style.width = f.w * k + 'px'; f.scale.style.height = f.h * k + 'px';
    }
  }

  function render() {
    document.documentElement.dataset.locale = st.lang;
    document.documentElement.lang = st.lang;
    document.querySelectorAll('.vw-seg').forEach((g) => g.querySelectorAll('button').forEach((b) => {
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(st[g.dataset.ctl] === b.dataset.v));
    }));
    rail.querySelectorAll('a').forEach((a) => a.setAttribute('aria-current', String(a.dataset.id === cur)));
    const stage = $('#stage'); stage.innerHTML = ''; stage.className = 'vw-stage' + (st.mode === 'board' ? ' board' : '');
    const s = byId[cur]; if (!s) return;
    const themes = st.theme === 'both' ? ['light', 'dark'] : [st.theme];
    const frames = [];
    if (st.mode === 'board') {
      const group = all.filter((x) => x.dataset.group === s.dataset.group);
      for (const g of group) for (const t of themes) {
        const f = frame(g, t, `<b>${g.dataset.title}</b>`); f.wrap.dataset.go = g.dataset.id; frames.push(f); stage.append(f.wrap);
      }
      fit(frames, 470, Math.max(1, Math.floor((document.getElementById('stage').clientWidth - 32) / 240)));
    } else if (st.mode === 'compare') {
      const before = byId[s.dataset.before];
      for (const t of themes) {
        if (before) { const b = frame(before, t, `<b>Before</b> · ${before.dataset.title}`); frames.push(b); stage.append(b.wrap); }
        const a = frame(s, t, `<b>${before ? 'After' : 'New'}</b> · ${s.dataset.title}${before ? '' : ' (no equivalent today)'}`); frames.push(a); stage.append(a.wrap);
      }
      fit(frames, stage.clientHeight - 80);
    } else {
      for (const t of themes) { const f = frame(s, t, themes.length > 1 ? `<b>${t}</b>` : ''); frames.push(f); stage.append(f.wrap); }
      fit(frames, stage.clientHeight - 60);
    }
    notes(s);
  }

  function notes(s) {
    const t = s.querySelector('template[data-notes]');
    const i = all.indexOf(s);
    $('#notes').innerHTML = `<div class="grp">${s.dataset.group}</div><h2>${s.dataset.title}</h2>${t ? t.innerHTML : ''}
      <div class="navrow"><button data-step="-1" ${i <= 0 ? 'disabled' : ''}>← Previous</button><button data-step="1" ${i >= all.length - 1 ? 'disabled' : ''}>Next →</button></div>`;
  }

  function go(id) { if (!byId[id]) return; cur = id; history.replaceState(null, '', '#' + id); render(); }
  function step(d) { const i = all.indexOf(byId[cur]); const nx = all[i + d]; if (nx) go(nx.dataset.id); }

  document.addEventListener('click', (e) => {
    const seg = e.target.closest('.vw-seg button');
    if (seg) { const k = seg.parentElement.dataset.ctl; st[k] = seg.dataset.v; store.set(k, st[k]); render(); return; }
    const stp = e.target.closest('[data-step]'); if (stp) { step(+stp.dataset.step); return; }
    const g = e.target.closest('[data-go]');
    if (g) { e.preventDefault(); if (st.mode === 'board' && g.classList.contains('ph')) st.mode = 'journey'; go(g.dataset.go); return; }
    const r = e.target.closest('.vw-rail a'); if (r) { e.preventDefault(); go(r.dataset.id); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea')) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { step(1); e.preventDefault(); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { step(-1); e.preventDefault(); }
  });
  window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (byId[id] && id !== cur) { cur = id; render(); } });
  window.addEventListener("resize", () => render());
  window.OB2go = go; window.OB2ids = () => all.map((s) => s.dataset.id);
  render();
})();
