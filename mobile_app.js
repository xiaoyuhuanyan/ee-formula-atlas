/* ============================================================
   Electrical Engineering Formula Atlas — Mobile SPA Controller
   (Single-Volume Lazy Mounting + 0% Idle CPU + Bottom Sheet)
   ============================================================ */

(() => {
  const VOL_META = {
    vol1: {
      key: 'vol1',
      shortName: '卷一 · 经典电气',
      kicker: 'Volume I · 1666–1940 · 经典电气、场与波 + 伯德图',
      title: '经典电气工程公式血脉 (19)',
      desc: '微积分、欧拉、傅里叶、拉普拉斯、传递函数伯德图、电路与麦克斯韦方程组。'
    },
    vol2: {
      key: 'vol2',
      shortName: '卷二 · 量子与信息',
      kicker: 'Volume II · 1854–1949 · 量子、相对论与香农信息论',
      title: '量子、相对论与香农信息论 (12)',
      desc: '玻尔兹曼熵、光电效应、狭义相对论、薛定谔方程、采样定理、香农熵与 PN 结。'
    },
    vol3: {
      key: 'vol3',
      shortName: '卷三 · 人工智能',
      kicker: 'Volume III · 1763–2020 · 人工智能与大模型演进',
      title: '人工智能与大模型公式图谱 (12)',
      desc: '贝叶斯、最小二乘、梯度下降、反向传播、CNN、扩散模型、Transformer 与缩放定律。'
    }
  };

  const FILE_TO_VOL = {
    'ee_formula_atlas.html': 'vol1',
    'ee_modern_atlas.html': 'vol2',
    'ee_ai_atlas.html': 'vol3'
  };

  const state = {
    activeVol: 'vol1',
    activeTab: 'atlas', // atlas | timeline | graph | labs
    activeDomain: 'all',
    navHistory: [],     // [{ vol, id }]
    pendingFocusId: null
  };

  let activeInstances = [];
  let rafId = null;
  let lastFrameTime = 0;
  let observer = null;

  /* ---------- On-Demand Burst Scheduler (0% Idle CPU) ---------- */
  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function clearMountedInstances() {
    stopLoop();
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    activeInstances = [];
  }

  function tick(now) {
    if (document.hidden) {
      stopLoop();
      return;
    }
    if (now - lastFrameTime < 33) {
      rafId = requestAnimationFrame(tick);
      return;
    }
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    let anyActive = false;
    for (const inst of activeInstances) {
      if (inst.burstUntil > now) {
        if (inst.visible && inst.el.style.display !== 'none') {
          inst.runner.draw(dt);
        }
        anyActive = true;
      } else {
        inst.burstUntil = 0;
      }
    }

    if (anyActive) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }

  function ensureLoop() {
    if (rafId === null && !document.hidden) {
      lastFrameTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  function requestBurst(id, durationSec) {
    const inst = activeInstances.find((x) => x.id === id);
    if (!inst) return;
    if (durationSec <= 0) {
      inst.burstUntil = 0;
      return;
    }
    inst.burstUntil = performance.now() + durationSec * 1000;
    ensureLoop();
  }

  function redrawAll() {
    activeInstances.forEach((inst) => {
      if (inst.el.style.display !== 'none') inst.runner.draw(0);
    });
  }

  function attachObservers() {
    if ('IntersectionObserver' in window && activeInstances.length) {
      observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          const inst = activeInstances.find((x) => x.el === entry.target);
          if (inst) {
            inst.visible = entry.isIntersecting;
            if (entry.isIntersecting) inst.runner.draw(0);
          }
        });
      }, { rootMargin: '140px' });
      activeInstances.forEach((inst) => observer.observe(inst.el));
    }
  }

  /* ---------- Theme (Shared LocalStorage Key) ---------- */
  function initTheme() {
    const saved = localStorage.getItem('ee_atlas_theme');
    if (saved === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
    const btn = document.getElementById('theme-toggle');
    const syncIcon = () => {
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';
      btn.textContent = dark ? '☀️' : '🌙';
      btn.setAttribute('aria-label', dark ? '切换浅色模式' : '切换深色模式');
    };
    syncIcon();
    btn.addEventListener('click', () => {
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';
      const next = dark ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('ee_atlas_theme', next);
      Object.values(window.MOBILE_VOLUMES).forEach((v) => v.VIZ.invalidatePalette());
      syncIcon();
      redrawAll();
    });
  }

  /* ---------- KaTeX + Unified Offline Fallback ---------- */
  function texToPrettyHtml(tex) {
    return tex
      .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
      .replace(/\\mathbf\{([^{}]+)\}/g, '<b>$1</b>')
      .replace(/\\mathcal\{L\}/g, 'ℒ')
      .replace(/\\mathcal\{E\}/g, 'ℰ')
      .replace(/\\mathcal\{N\}/g, '𝒩')
      .replace(/\\mathbb\{E\}/g, '𝔼')
      .replace(/\\mathbb\{R\}/g, 'ℝ')
      .replace(/\\hat\{([^}]+)\}/g, '$1̂')
      .replace(/\\tilde\{([^}]+)\}/g, '$1̃')
      .replace(/\\overline\{([^{}]+)\}/g, '<span style="text-decoration:overline">$1</span>')
      .replace(/\\bar\{\\alpha\}_t/g, 'ᾱₜ')
      .replace(/\\text\{([^{}]+)\}/g, '$1')
      .replace(/\\arg\\max/g, 'argmax')
      .replace(/\\arg\\min/g, 'argmin')
      .replace(/\\left|\\right/g, '')
      .replace(/\\int_\{([^}]+)\}\^\{([^}]+)\}/g, '∫<sub>$1</sub><sup>$2</sup> ')
      .replace(/\\int_0\^T/g, '∫<sub>0</sub><sup>T</sup> ')
      .replace(/\\int_a\^x/g, '∫<sub>a</sub><sup>x</sup> ')
      .replace(/\\int/g, '∫')
      .replace(/\\oint/g, '∮')
      .replace(/\\iint/g, '∬')
      .replace(/\\sum_\{([^}]+)\}\^\\infty/g, 'Σ<sub>$1</sub><sup>∞</sup> ')
      .replace(/\\sum_\{([^}]+)\}\^([a-zA-Z0-9]+)/g, 'Σ<sub>$1</sub><sup>$2</sup> ')
      .replace(/\\sum_\{([^}]+)\}/g, 'Σ<sub>$1</sub> ')
      .replace(/\\sum/g, 'Σ')
      .replace(/\\prod_\{([^}]+)\}\^([a-zA-Z0-9]+)/g, 'Π<sub>$1</sub><sup>$2</sup> ')
      .replace(/\\prod_i/g, 'Πᵢ ')
      .replace(/\\prod/g, 'Π')
      .replace(/\\triangleq/g, '≜')
      .replace(/\\log_\{?10\}?/g, 'log₁₀')
      .replace(/\\log_2/g, 'log₂')
      .replace(/\\ln/g, 'ln')
      .replace(/\\log/g, 'log')
      .replace(/\\partial/g, '∂')
      .replace(/\\nabla/g, '∇')
      .replace(/\\top/g, 'ᵀ')
      .replace(/\\parallel/g, ' || ')
      .replace(/\\|/g, '||')
      .replace(/\\mid/g, ' | ')
      .replace(/\\cap/g, ' ∩ ')
      .replace(/\\odot/g, ' ⊙ ')
      .replace(/\\times/g, '×')
      .replace(/\\cdot/g, '·')
      .replace(/\\equiv/g, '≡')
      .replace(/\\implies/g, '⇒')
      .replace(/\\approx/g, '≈')
      .replace(/\\ne/g, '≠')
      .replace(/\\pm/g, '±')
      .replace(/\\le/g, '≤')
      .replace(/\\ge/g, '≥')
      .replace(/\\sim/g, ' ~ ')
      .replace(/\\infty/g, '∞')
      .replace(/\\in/g, '∈')
      .replace(/\\to/g, '→')
      .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
      .replace(/\\varepsilon_0/g, 'ε₀')
      .replace(/\\varepsilon/g, 'ε')
      .replace(/\\mu_0/g, 'μ₀')
      .replace(/\\mu/g, 'μ')
      .replace(/\\hbar/g, 'ℏ')
      .replace(/\\nu_0/g, 'ν₀')
      .replace(/\\nu/g, 'ν')
      .replace(/\\omega_n/g, 'ωₙ')
      .replace(/\\omega_0/g, 'ω₀')
      .replace(/\\omega_s/g, 'ωₛ')
      .replace(/\\omega/g, 'ω')
      .replace(/\\sigma/g, 'σ')
      .replace(/\\zeta/g, 'ζ')
      .replace(/\\theta_([a-z])/g, 'θ<sub>$1</sub>')
      .replace(/\\theta/g, 'θ')
      .replace(/\\varphi/g, 'φ')
      .replace(/\\phi/g, 'φ')
      .replace(/\\psi/g, 'ψ')
      .replace(/\\alpha/g, 'α')
      .replace(/\\beta/g, 'β')
      .replace(/\\eta/g, 'η')
      .replace(/\\epsilon/g, 'ε')
      .replace(/\\gamma/g, 'γ')
      .replace(/\\delta_\{mn\}/g, 'δₘₙ')
      .replace(/\\delta/g, 'δ')
      .replace(/\\Delta/g, 'Δ')
      .replace(/\\Sigma/g, 'Σ')
      .replace(/\\rho/g, 'ρ')
      .replace(/\\pi/g, 'π')
      .replace(/\\tau/g, 'τ')
      .replace(/\\Phi_([A-Z])/g, 'Φ<sub>$1</sub>')
      .replace(/\\lambda/g, 'λ')
      .replace(/\\Gamma/g, 'Γ')
      .replace(/\\angle/g, '∠')
      .replace(/\\sin/g, 'sin')
      .replace(/\\cos/g, 'cos')
      .replace(/\\exp/g, 'exp')
      .replace(/\\max/g, 'max')
      .replace(/\\,|\\;|\\!/g, ' ')
      .replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>')
      .replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>')
      .replace(/\^([0-9a-zA-Z*′']+)/g, '<sup>$1</sup>')
      .replace(/_([0-9a-zA-Z]+)/g, '<sub>$1</sub>')
      .replace(/\{|\}/g, '');
  }

  function renderAllMath() {
    const hasKatex = typeof window.katex !== 'undefined';
    document.querySelectorAll('.math-display').forEach((el) => {
      const tex = el.getAttribute('data-tex');
      const fallback = el.getAttribute('data-fallback');
      if (hasKatex && tex) {
        try {
          window.katex.render(tex, el, { displayMode: true, throwOnError: false });
          return;
        } catch (_) {
          // fall through
        }
      }
      el.innerHTML = `<span class="fallback-math">${fallback || tex}</span>`;
    });

    document.querySelectorAll('.derivation-content').forEach((el) => {
      if (!el.dataset.rawDeriv) el.dataset.rawDeriv = el.innerHTML;
      if (hasKatex && typeof window.renderMathInElement === 'function') {
        el.innerHTML = el.dataset.rawDeriv;
        try {
          window.renderMathInElement(el, {
            delimiters: [
              { left: '$$', right: '$$', display: true },
              { left: '$', right: '$', display: false }
            ],
            throwOnError: false
          });
          return;
        } catch (_) {
          // fall through
        }
      }
      el.innerHTML = el.dataset.rawDeriv.replace(/\$([^$]+)\$/g, (_, m) => `<span style="font-family:var(--font-serif)">${texToPrettyHtml(m)}</span>`);
    });
  }
  window.EE_RENDER_MATH = renderAllMath;

  /* ---------- Bottom Sheet Drawer ---------- */
  const sheetBackdrop = () => document.getElementById('sheet-backdrop');
  const bottomSheet = () => document.getElementById('bottom-sheet');

  function closeBottomSheet() {
    sheetBackdrop().classList.remove('open');
    bottomSheet().classList.remove('open');
  }

  function openBottomSheet(html) {
    const sheet = bottomSheet();
    sheet.innerHTML = `<div class="sheet-handle"></div>${html}`;
    sheetBackdrop().classList.add('open');
    sheet.classList.add('open');
  }

  /* ---------- Navigation & Cross-Volume Portals ---------- */
  function updateBackButton() {
    const btn = document.getElementById('back-float');
    if (state.navHistory.length > 0) {
      const prev = state.navHistory[state.navHistory.length - 1];
      const f = window.MOBILE_VOLUMES[prev.vol]?.DATA.FORMULAS.find((x) => x.id === prev.id);
      const short = f ? f.title.split('（')[0] : '上一公式';
      btn.textContent = `← 返回：${short}`;
      btn.classList.add('visible');
    } else {
      btn.classList.remove('visible');
    }
  }

  function navigateToFormula(targetVol, targetId, fromRef = null) {
    closeBottomSheet();
    if (fromRef && (fromRef.vol !== targetVol || fromRef.id !== targetId)) {
      state.navHistory.push(fromRef);
      updateBackButton();
    }

    const needVolSwitch = state.activeVol !== targetVol;
    const needTabSwitch = state.activeTab !== 'atlas';
    if (needVolSwitch) {
      state.activeVol = targetVol;
      state.activeDomain = 'all';
    }
    state.activeTab = 'atlas';
    state.pendingFocusId = targetId;

    if (needVolSwitch || needTabSwitch) {
      syncHeaderAndNav();
      renderCurrentView();
    } else {
      focusFormulaCard(targetId);
    }
  }

  function focusFormulaCard(targetId) {
    let el = document.getElementById(`card-${targetId}`);
    if (el && el.style.display === 'none') {
      state.activeDomain = 'all';
      document.querySelectorAll('.filter-pill').forEach((p) => p.classList.toggle('active', p.dataset.domain === 'all'));
      applyDomainFilter();
    }
    el = document.getElementById(`card-${targetId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el.classList.remove('pulse-highlight');
      void el.offsetWidth;
      el.classList.add('pulse-highlight');
      const inst = activeInstances.find((x) => x.id === targetId);
      if (inst) inst.runner.draw(0);
    }
  }

  function parsePortalHref(href) {
    const m = href.match(/^\.\/([^#]+)#card-(.+)$/);
    if (!m) return null;
    const vol = FILE_TO_VOL[m[1]];
    if (!vol) return null;
    return { vol, id: m[2] };
  }

  /* ---------- Tab 1: Atlas Cards ---------- */
  function applyDomainFilter() {
    document.querySelectorAll('.formula-card').forEach((card) => {
      const show = state.activeDomain === 'all' || card.dataset.domain === state.activeDomain;
      card.style.display = show ? '' : 'none';
    });
    redrawAll();
  }

  function renderAtlasTab(mainEl) {
    const vol = window.MOBILE_VOLUMES[state.activeVol];
    const meta = VOL_META[state.activeVol];
    const { DOMAINS, FORMULAS, EDGES } = vol.DATA;
    const { VISUALIZERS } = vol.VIZ;

    const byId = Object.fromEntries(FORMULAS.map((f) => [f.id, f]));
    const upstreamMap = Object.fromEntries(FORMULAS.map((f) => [f.id, []]));
    const downstreamMap = Object.fromEntries(FORMULAS.map((f) => [f.id, []]));
    EDGES.forEach((e) => {
      if (upstreamMap[e.to]) upstreamMap[e.to].push(e);
      if (downstreamMap[e.from]) downstreamMap[e.from].push(e);
    });

    const domainCounts = { all: FORMULAS.length };
    FORMULAS.forEach((f) => { domainCounts[f.domain] = (domainCounts[f.domain] || 0) + 1; });

    mainEl.innerHTML = `
      <div class="vol-banner">
        <div class="vol-banner-kicker">${meta.kicker}</div>
        <h1>${meta.title}</h1>
        <p>${meta.desc}</p>
      </div>
      <div class="filter-scroll" id="m-filters">
        <button type="button" class="filter-pill ${state.activeDomain === 'all' ? 'active' : ''}" data-domain="all">全部 (${domainCounts.all})</button>
        ${Object.entries(DOMAINS).map(([k, d]) => `
          <button type="button" class="filter-pill ${state.activeDomain === k ? 'active' : ''}" data-domain="${k}">${d.label} (${domainCounts[k] || 0})</button>
        `).join('')}
      </div>
      <div id="cards-grid" class="cards-stack"></div>
    `;

    mainEl.querySelectorAll('.filter-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        state.activeDomain = pill.dataset.domain;
        mainEl.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        applyDomainFilter();
      });
    });

    const grid = mainEl.querySelector('#cards-grid');
    FORMULAS.forEach((f) => {
      const card = document.createElement('article');
      card.className = `formula-card domain-${f.domain}`;
      card.id = `card-${f.id}`;
      card.dataset.domain = f.domain;
      if (state.activeDomain !== 'all' && state.activeDomain !== f.domain) {
        card.style.display = 'none';
      }

      const dom = DOMAINS[f.domain];
      const ups = upstreamMap[f.id] || [];
      const downs = downstreamMap[f.id] || [];
      const portals = f.portals || [];

      card.innerHTML = `
        <div class="card-accent-bar"></div>
        <div class="card-inner">
          <div class="card-meta-row">
            <span class="domain-badge">${dom.label}</span>
            <span class="year-badge">${f.yearLabel}</span>
            ${f.courses.slice(0, 2).map((c) => `<span class="course-tag">${c}</span>`).join('')}
          </div>
          <h3 class="card-title">${f.title}</h3>
          <div class="card-scientists">${f.scientists}</div>

          <div class="formula-box">
            <div class="math-display" data-tex="${f.latex.replace(/"/g, '&quot;')}" data-fallback="${f.fallbackHtml.replace(/"/g, '&quot;')}"></div>
          </div>

          <div class="plain-box"><strong>💡 大白话：</strong>${f.plainExplain}</div>

          <div class="viz-panel">
            <div class="viz-header">
              <span class="viz-title">🎮 ${f.vizTitle}</span>
              <span class="viz-readout" id="readout-${f.id}">--</span>
            </div>
            <div class="viz-canvas-wrap">
              <canvas class="viz-canvas" id="canvas-${f.id}"></canvas>
            </div>
            <div class="viz-controls" id="controls-${f.id}"></div>
          </div>

          <div class="history-box"><strong>📜 历史现场：</strong>${f.history}</div>

          <details class="derivation-details">
            <summary class="derivation-summary">专业推导与工程意义</summary>
            <div class="derivation-content">${f.derivation}</div>
          </details>

          <div class="lineage-row">
            ${ups.length ? `
              <div class="lineage-group">
                <span class="lineage-label">← 前置：</span>
                ${ups.map((e) => `<button type="button" class="link-chip" data-jump="${e.from}">${byId[e.from].title.split('（')[0]}</button>`).join('')}
              </div>
            ` : ''}
            ${downs.length ? `
              <div class="lineage-group">
                <span class="lineage-label">→ 启发：</span>
                ${downs.map((e) => `<button type="button" class="link-chip" data-jump="${e.to}">${byId[e.to].title.split('（')[0]}</button>`).join('')}
              </div>
            ` : ''}
            ${portals.length ? `
              <div class="lineage-group">
                <span class="lineage-label">↗ 跨卷：</span>
                ${portals.map((p) => `<button type="button" class="link-chip portal" data-portal="${p.href}">${p.label}</button>`).join('')}
              </div>
            ` : ''}
          </div>
        </div>
      `;

      grid.appendChild(card);

      card.querySelectorAll('.link-chip[data-jump]').forEach((chip) => {
        chip.addEventListener('click', () => {
          navigateToFormula(state.activeVol, chip.dataset.jump, { vol: state.activeVol, id: f.id });
        });
      });

      card.querySelectorAll('.link-chip[data-portal]').forEach((chip) => {
        chip.addEventListener('click', () => {
          const dest = parsePortalHref(chip.dataset.portal);
          if (dest) navigateToFormula(dest.vol, dest.id, { vol: state.activeVol, id: f.id });
        });
      });

      const canvas = card.querySelector(`#canvas-${f.id}`);
      const controls = card.querySelector(`#controls-${f.id}`);
      const readout = card.querySelector(`#readout-${f.id}`);
      const vizFn = VISUALIZERS[f.id];
      if (vizFn) {
        const inst = { id: f.id, el: card, runner: null, visible: true, burstUntil: 0 };
        activeInstances.push(inst);
        inst.runner = vizFn(canvas, controls, readout, (sec) => requestBurst(f.id, sec));
        inst.runner.draw(0);
      }
    });

    if (state.pendingFocusId) {
      const targetId = state.pendingFocusId;
      state.pendingFocusId = null;
      setTimeout(() => focusFormulaCard(targetId), 40);
    }
  }

  /* ---------- Shared Node Inspector Bottom Sheet ---------- */
  function openNodeSheet(volKey, formulaId, onHighlight) {
    const vol = window.MOBILE_VOLUMES[volKey];
    const { FORMULAS, EDGES, DOMAINS } = vol.DATA;
    const byId = Object.fromEntries(FORMULAS.map((f) => [f.id, f]));
    const f = byId[formulaId];
    if (!f) return;

    const ups = EDGES.filter((e) => e.to === formulaId);
    const downs = EDGES.filter((e) => e.from === formulaId);
    const dom = DOMAINS[f.domain];

    const html = `
      <div class="card-meta-row" style="margin-bottom:6px">
        <span class="domain-badge" style="background:${dom.color}1A;color:${dom.color};border:1px solid ${dom.color}44">${dom.label}</span>
        <span class="year-badge">${f.yearLabel}</span>
      </div>
      <h3 class="sheet-title">${f.title}</h3>
      <div class="sheet-sub">${f.scientists}</div>
      <div class="plain-box" style="margin-bottom:10px"><strong>💡 大白话：</strong>${f.plainExplain}</div>
      ${ups.length ? `
        <div class="sheet-section">
          <strong style="color:var(--math)">← 前置灵感来源：</strong>
          ${ups.map((e) => `<div>• <b>${byId[e.from].title.split('（')[0]}</b>：${e.note}</div>`).join('')}
        </div>
      ` : ''}
      ${downs.length ? `
        <div class="sheet-section">
          <strong style="color:var(--em)">→ 催生后世成果：</strong>
          ${downs.map((e) => `<div>• <b>${byId[e.to].title.split('（')[0]}</b>：${e.note}</div>`).join('')}
        </div>
      ` : ''}
      <div class="sheet-actions">
        <button type="button" class="btn" id="sheet-close-btn">关闭</button>
        <button type="button" class="btn btn-primary" id="sheet-jump-btn">前往公式与互动实验 →</button>
      </div>
    `;
    openBottomSheet(html);
    document.getElementById('sheet-close-btn').addEventListener('click', () => {
      closeBottomSheet();
      if (onHighlight) onHighlight(null);
    });
    document.getElementById('sheet-jump-btn').addEventListener('click', () => {
      navigateToFormula(volKey, formulaId);
    });
  }

  /* ---------- Tab 2: Mobile Vertical Chronological Timeline (2-Col Staggered DAG) ---------- */
  function renderTimelineTab(mainEl) {
    const vol = window.MOBILE_VOLUMES[state.activeVol];
    const { DOMAINS, FORMULAS, EDGES } = vol.DATA;
    const sorted = [...FORMULAS].sort((a, b) => a.year - b.year);

    const rowStep = 74;
    const topPad = 48;
    const H = topPad + sorted.length * rowStep + 26;
    const W = 380;
    const nodeW = 152, nodeH = 54;

    const pos = {};
    sorted.forEach((f, idx) => {
      const colX = idx % 2 === 0 ? 128 : 292;
      pos[f.id] = { x: colX, y: topPad + idx * rowStep + 26 };
    });

    mainEl.innerHTML = `
      <div class="m-panel">
        <div class="m-panel-head">
          <strong>自上而下编年演化树网（最早 ↑ → 最晚 ↓）</strong><br>
          轻点任意卡片或连线，底部弹出灵感脉络与直达按钮。
        </div>
        <div class="m-tl-wrap" id="m-tl-wrap"></div>
      </div>
    `;

    const wrap = mainEl.querySelector('#m-tl-wrap');
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('class', 'm-tl-svg');

    // Left vertical time spine
    const spineX = 36;
    const spine = document.createElementNS(ns, 'line');
    spine.setAttribute('x1', spineX);
    spine.setAttribute('y1', 26);
    spine.setAttribute('x2', spineX);
    spine.setAttribute('y2', H - 22);
    spine.setAttribute('stroke', '#9CA3AF');
    spine.setAttribute('stroke-width', '2');
    svg.appendChild(spine);

    const topLbl = document.createElementNS(ns, 'text');
    topLbl.setAttribute('x', spineX);
    topLbl.setAttribute('y', 16);
    topLbl.setAttribute('text-anchor', 'middle');
    topLbl.setAttribute('fill', '#71717A');
    topLbl.setAttribute('font-size', '10');
    topLbl.setAttribute('font-weight', '700');
    topLbl.textContent = `早 ${sorted[0].year}`;
    svg.appendChild(topLbl);

    const botLbl = document.createElementNS(ns, 'text');
    botLbl.setAttribute('x', spineX);
    botLbl.setAttribute('y', H - 8);
    botLbl.setAttribute('text-anchor', 'middle');
    botLbl.setAttribute('fill', '#71717A');
    botLbl.setAttribute('font-size', '10');
    botLbl.setAttribute('font-weight', '700');
    botLbl.textContent = `晚 ${sorted[sorted.length - 1].year}`;
    svg.appendChild(botLbl);

    const edgesGroup = document.createElementNS(ns, 'g');
    const nodesGroup = document.createElementNS(ns, 'g');
    const edgeEls = [];
    const nodeEls = {};

    EDGES.forEach((edge) => {
      const p1 = pos[edge.from], p2 = pos[edge.to];
      if (!p1 || !p2) return;
      const sx = p1.x, sy = p1.y + (p2.y >= p1.y ? nodeH / 2 : -nodeH / 2);
      const ex = p2.x, ey = p2.y + (p2.y >= p1.y ? -nodeH / 2 : nodeH / 2);
      const dy = Math.max(24, Math.abs(ey - sy) * 0.45);
      const d = p2.y >= p1.y
        ? `M ${sx} ${sy} C ${sx} ${sy + dy}, ${ex} ${ey - dy}, ${ex} ${ey}`
        : `M ${p1.x - nodeW / 2} ${p1.y} C ${p1.x - nodeW / 2 - 34} ${p1.y}, ${p2.x - nodeW / 2 - 34} ${p2.y}, ${p2.x - nodeW / 2} ${p2.y}`;

      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', d);
      path.setAttribute('class', 'tl-edge');
      if (p2.y < p1.y) path.setAttribute('stroke-dasharray', '4 3');
      edgesGroup.appendChild(path);
      edgeEls.push({ edge, path });
    });

    const highlightNode = (id) => {
      if (!id) {
        edgeEls.forEach(({ path }) => path.classList.remove('dimmed', 'active-in', 'active-out'));
        Object.values(nodeEls).forEach((g) => g.classList.remove('dimmed'));
        return;
      }
      const conn = new Set([id]);
      edgeEls.forEach(({ edge, path }) => {
        path.classList.remove('dimmed', 'active-in', 'active-out');
        if (edge.to === id) { conn.add(edge.from); path.classList.add('active-in'); }
        else if (edge.from === id) { conn.add(edge.to); path.classList.add('active-out'); }
        else path.classList.add('dimmed');
      });
      Object.entries(nodeEls).forEach(([nid, g]) => g.classList.toggle('dimmed', !conn.has(nid)));
    };

    sorted.forEach((f) => {
      const p = pos[f.id];
      const dom = DOMAINS[f.domain];

      // Year tick on spine
      const tickDot = document.createElementNS(ns, 'circle');
      tickDot.setAttribute('cx', spineX);
      tickDot.setAttribute('cy', p.y);
      tickDot.setAttribute('r', '3.5');
      tickDot.setAttribute('fill', dom.color);
      svg.appendChild(tickDot);

      const yrTick = document.createElementNS(ns, 'text');
      yrTick.setAttribute('x', spineX - 7);
      yrTick.setAttribute('y', p.y + 3);
      yrTick.setAttribute('text-anchor', 'end');
      yrTick.setAttribute('fill', '#71717A');
      yrTick.setAttribute('font-size', '9');
      yrTick.setAttribute('font-family', 'monospace');
      yrTick.textContent = String(f.year);
      svg.appendChild(yrTick);

      const g = document.createElementNS(ns, 'g');
      g.setAttribute('class', 'tl-node');
      g.setAttribute('transform', `translate(${p.x - nodeW / 2}, ${p.y - nodeH / 2})`);

      const rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('width', nodeW);
      rect.setAttribute('height', nodeH);
      rect.setAttribute('rx', 10);
      rect.setAttribute('fill', 'var(--bg-elevated)');
      rect.setAttribute('stroke', dom.color);
      rect.setAttribute('stroke-width', '1.8');

      const yr = document.createElementNS(ns, 'text');
      yr.setAttribute('x', 8);
      yr.setAttribute('y', 16);
      yr.setAttribute('fill', dom.color);
      yr.setAttribute('font-size', '9.5');
      yr.setAttribute('font-weight', '700');
      yr.setAttribute('font-family', 'monospace');
      yr.textContent = f.yearLabel;

      const ttl = document.createElementNS(ns, 'text');
      ttl.setAttribute('x', 8);
      ttl.setAttribute('y', 33);
      ttl.setAttribute('fill', 'var(--text)');
      ttl.setAttribute('font-size', '11');
      ttl.setAttribute('font-weight', '700');
      const shortT = f.title.split('（')[0];
      ttl.textContent = shortT.length > 11 ? shortT.slice(0, 10) + '…' : shortT;

      const who = document.createElementNS(ns, 'text');
      who.setAttribute('x', 8);
      who.setAttribute('y', 47);
      who.setAttribute('fill', 'var(--text-muted)');
      who.setAttribute('font-size', '9.5');
      const shortW = f.scientists.split('&')[0].split('/')[0].split('(')[0].trim();
      who.textContent = shortW.length > 14 ? shortW.slice(0, 13) + '…' : shortW;

      g.append(rect, yr, ttl, who);
      g.addEventListener('click', () => {
        highlightNode(f.id);
        openNodeSheet(state.activeVol, f.id, highlightNode);
      });

      nodesGroup.appendChild(g);
      nodeEls[f.id] = g;
    });

    svg.append(edgesGroup, nodesGroup);
    wrap.appendChild(svg);
  }

  /* ---------- Tab 3: Constellation Graph (Mobile Scroll + Tap Bottom Sheet) ---------- */
  function renderGraphTab(mainEl) {
    const vol = window.MOBILE_VOLUMES[state.activeVol];
    const { DOMAINS, FORMULAS, EDGES } = vol.DATA;
    const domOrder = Object.keys(DOMAINS);
    const cols = Object.fromEntries(domOrder.map((k) => [k, []]));
    FORMULAS.forEach((f) => cols[f.domain]?.push(f));

    const maxRows = Math.max(...Object.values(cols).map((a) => a.length));
    const W = 860, H = Math.max(420, 75 + maxRows * 90);
    const colXs = [105, 315, 525, 745];
    const nodeW = 160, nodeH = 48;
    const pos = {};

    domOrder.forEach((domKey, ci) => {
      const list = cols[domKey];
      const step = (H - 80) / Math.max(1, list.length);
      list.forEach((f, ri) => {
        pos[f.id] = { x: colXs[ci], y: 56 + step * (ri + 0.5) };
      });
    });

    mainEl.innerHTML = `
      <div class="m-panel">
        <div class="m-panel-head">
          <strong>灵感星图（左右滑动浏览四大领域，轻点节点弹出故事抽屉）</strong>
        </div>
        <div class="m-graph-scroll" id="m-graph-scroll"></div>
      </div>
    `;

    const scrollEl = mainEl.querySelector('#m-graph-scroll');
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('class', 'graph-svg');

    domOrder.forEach((k, ci) => {
      const t = document.createElementNS(ns, 'text');
      t.setAttribute('x', colXs[ci]);
      t.setAttribute('y', 26);
      t.setAttribute('text-anchor', 'middle');
      t.setAttribute('fill', DOMAINS[k].color);
      t.setAttribute('font-size', '12');
      t.setAttribute('font-weight', '700');
      t.textContent = DOMAINS[k].label;
      svg.appendChild(t);
    });

    const edgesGroup = document.createElementNS(ns, 'g');
    const nodesGroup = document.createElementNS(ns, 'g');
    const edgeEls = [];
    const nodeEls = {};

    EDGES.forEach((edge) => {
      const p1 = pos[edge.from], p2 = pos[edge.to];
      if (!p1 || !p2) return;
      let d = '';
      if (Math.abs(p1.x - p2.x) < 10) {
        const side = p1.x > 450 ? 1 : -1;
        const sx = p1.x + side * (nodeW / 2 - 4);
        const ex = p2.x + side * (nodeW / 2 - 4);
        d = `M ${sx} ${p1.y} C ${sx + side * 40} ${p1.y}, ${ex + side * 40} ${p2.y}, ${ex} ${p2.y}`;
      } else {
        const dir = p2.x > p1.x ? 1 : -1;
        const sx = p1.x + dir * (nodeW / 2);
        const ex = p2.x - dir * (nodeW / 2);
        const mx = (sx + ex) / 2;
        d = `M ${sx} ${p1.y} C ${mx} ${p1.y}, ${mx} ${p2.y}, ${ex} ${p2.y}`;
      }
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', d);
      path.setAttribute('class', 'graph-edge');
      edgesGroup.appendChild(path);
      edgeEls.push({ edge, path });
    });

    const highlightNode = (id) => {
      if (!id) {
        edgeEls.forEach(({ path }) => path.classList.remove('dimmed', 'active-in', 'active-out'));
        Object.values(nodeEls).forEach((g) => g.classList.remove('dimmed'));
        return;
      }
      const conn = new Set([id]);
      edgeEls.forEach(({ edge, path }) => {
        path.classList.remove('dimmed', 'active-in', 'active-out');
        if (edge.to === id) { conn.add(edge.from); path.classList.add('active-in'); }
        else if (edge.from === id) { conn.add(edge.to); path.classList.add('active-out'); }
        else path.classList.add('dimmed');
      });
      Object.entries(nodeEls).forEach(([nid, g]) => g.classList.toggle('dimmed', !conn.has(nid)));
    };

    FORMULAS.forEach((f) => {
      const p = pos[f.id];
      const dom = DOMAINS[f.domain];
      const g = document.createElementNS(ns, 'g');
      g.setAttribute('class', 'graph-node');
      g.setAttribute('transform', `translate(${p.x - nodeW / 2}, ${p.y - nodeH / 2})`);

      const rect = document.createElementNS(ns, 'rect');
      rect.setAttribute('width', nodeW);
      rect.setAttribute('height', nodeH);
      rect.setAttribute('rx', 10);
      rect.setAttribute('fill', 'var(--bg-elevated)');
      rect.setAttribute('stroke', dom.color);
      rect.setAttribute('stroke-width', '1.8');

      const ttl = document.createElementNS(ns, 'text');
      ttl.setAttribute('x', 10);
      ttl.setAttribute('y', 20);
      ttl.setAttribute('fill', 'var(--text)');
      ttl.setAttribute('font-size', '11.5');
      ttl.setAttribute('font-weight', '700');
      const shortT = f.title.split('（')[0];
      ttl.textContent = shortT.length > 11 ? shortT.slice(0, 10) + '…' : shortT;

      const yr = document.createElementNS(ns, 'text');
      yr.setAttribute('x', 10);
      yr.setAttribute('y', 36);
      yr.setAttribute('fill', 'var(--text-muted)');
      yr.setAttribute('font-size', '9.5');
      yr.setAttribute('font-family', 'monospace');
      yr.textContent = f.yearLabel;

      g.append(rect, ttl, yr);
      g.addEventListener('click', () => {
        highlightNode(f.id);
        openNodeSheet(state.activeVol, f.id, highlightNode);
      });
      nodesGroup.appendChild(g);
      nodeEls[f.id] = g;
    });

    svg.append(edgesGroup, nodesGroup);
    scrollEl.appendChild(svg);
  }

  /* ---------- Tab 4: Interactive Labs ---------- */
  function renderLabsTab(mainEl) {
    const vol = window.MOBILE_VOLUMES[state.activeVol];
    const { initLabA, initLabB, initLabC } = vol.LABS;

    mainEl.innerHTML = `
      <div class="vol-banner">
        <div class="vol-banner-kicker">${VOL_META[state.activeVol].shortName} · 专题实验室</div>
        <h1>双引擎互动沙盒实验室</h1>
        <p>所有实验室待机 0% CPU，拖动滑块或点击演示按钮才触发运算与重绘。</p>
      </div>
      <div id="lab-a" class="lab-card"></div>
      <div id="lab-b" class="lab-card"></div>
      ${initLabC ? '<div id="lab-c" class="lab-card"></div>' : ''}
    `;

    const labAEl = mainEl.querySelector('#lab-a');
    const labAInst = { id: 'lab-a', el: labAEl, runner: null, visible: true, burstUntil: 0 };
    activeInstances.push(labAInst);
    labAInst.runner = initLabA(labAEl, (sec) => requestBurst('lab-a', sec));
    labAInst.runner.draw(0);

    const labBEl = mainEl.querySelector('#lab-b');
    const labBRunner = initLabB(labBEl);
    labBRunner.draw(0);
    activeInstances.push({ id: 'lab-b', el: labBEl, runner: labBRunner, visible: true, burstUntil: 0 });

    if (initLabC) {
      const labCEl = mainEl.querySelector('#lab-c');
      const labCRunner = initLabC(labCEl);
      labCRunner.draw(0);
      activeInstances.push({ id: 'lab-c', el: labCEl, runner: labCRunner, visible: true, burstUntil: 0 });
    }
  }

  /* ---------- Global Cross-Volume Search ---------- */
  function initSearch() {
    const toggleBtn = document.getElementById('search-toggle');
    const drawer = document.getElementById('search-drawer');
    const input = document.getElementById('search-input');
    const resultsEl = document.getElementById('search-results');

    const renderHits = () => {
      const q = input.value.trim().toLowerCase();
      if (!q) {
        resultsEl.innerHTML = '';
        resultsEl.style.display = 'none';
        return;
      }
      const hits = [];
      ['vol1', 'vol2', 'vol3'].forEach((vk) => {
        window.MOBILE_VOLUMES[vk].DATA.FORMULAS.forEach((f) => {
          const hay = `${f.title} ${f.scientists} ${f.courses.join(' ')} ${f.plainExplain}`.toLowerCase();
          if (hay.includes(q)) hits.push({ vol: vk, f });
        });
      });

      resultsEl.style.display = 'block';
      if (!hits.length) {
        resultsEl.innerHTML = '<div style="padding:12px;font-size:0.84rem;color:var(--text-muted)">没有匹配公式，试试英文名、科学家或课程名</div>';
        return;
      }
      resultsEl.innerHTML = hits.slice(0, 12).map(({ vol, f }) => `
        <button type="button" class="search-result-item" data-vol="${vol}" data-id="${f.id}">
          <strong>${f.title}</strong>
          <span class="search-result-meta">${VOL_META[vol].shortName} · ${f.yearLabel} · ${f.courses[0] || ''}</span>
        </button>
      `).join('');

      resultsEl.querySelectorAll('.search-result-item').forEach((btn) => {
        btn.addEventListener('click', () => {
          drawer.classList.remove('open');
          input.value = '';
          resultsEl.style.display = 'none';
          navigateToFormula(btn.dataset.vol, btn.dataset.id);
        });
      });
    };

    toggleBtn.addEventListener('click', () => {
      drawer.classList.toggle('open');
      if (drawer.classList.contains('open')) input.focus();
    });
    input.addEventListener('input', renderHits);
  }

  /* ---------- Render Orchestrator ---------- */
  function syncHeaderAndNav() {
    document.querySelectorAll('.vol-seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.vol === state.activeVol);
    });
    document.querySelectorAll('.bnav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
    });
  }

  function renderCurrentView() {
    clearMountedInstances();
    const mainEl = document.getElementById('app-main');
    mainEl.innerHTML = '';

    if (state.activeTab === 'atlas') renderAtlasTab(mainEl);
    else if (state.activeTab === 'timeline') renderTimelineTab(mainEl);
    else if (state.activeTab === 'graph') renderGraphTab(mainEl);
    else if (state.activeTab === 'labs') renderLabsTab(mainEl);

    renderAllMath();
    attachObservers();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function initControls() {
    document.querySelectorAll('.vol-seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.activeVol === btn.dataset.vol) return;
        state.activeVol = btn.dataset.vol;
        state.activeDomain = 'all';
        syncHeaderAndNav();
        renderCurrentView();
      });
    });

    document.querySelectorAll('.bnav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.activeTab === btn.dataset.tab) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        state.activeTab = btn.dataset.tab;
        syncHeaderAndNav();
        renderCurrentView();
      });
    });

    sheetBackdrop().addEventListener('click', closeBottomSheet);

    document.getElementById('back-float').addEventListener('click', () => {
      const prev = state.navHistory.pop();
      updateBackButton();
      if (prev) navigateToFormula(prev.vol, prev.id, null);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        activeInstances.forEach((inst) => { inst.burstUntil = 0; });
        stopLoop();
      }
    });

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        Object.values(window.MOBILE_VOLUMES).forEach((v) => v.VIZ.invalidateCanvasSizes());
        redrawAll();
      }, 150);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initSearch();
    initControls();
    syncHeaderAndNav();
    renderCurrentView();
  });
})();
