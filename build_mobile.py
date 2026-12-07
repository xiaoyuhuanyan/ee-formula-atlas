"""Read-only bundler that packages Vol. 1, Vol. 2, and Vol. 3 from ../src/ into mobile/index.html."""

from pathlib import Path

MOBILE_DIR = Path(__file__).resolve().parent
SRC_DIR = MOBILE_DIR.parent / "src"
OUT_FILE = MOBILE_DIR / "index.html"

HTML_SHELL = """<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-title" content="EE公式图谱" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="theme-color" content="#090D1E" />
  <link rel="manifest" href="./manifest.json?v=2" />
  <link rel="icon" href="./icon.svg?v=2" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="./icon-192.png?v=2" />
  <meta name="description" content="电气工程、量子信息与人工智能公式演化图谱（43个核心公式 × 43个互动实验画布 × 7个实验室），手机端三卷合一单文件版。" />
  <title>EE & AI 公式图谱 · 手机三卷合一版</title>
  <style>
/*__MOBILE_STYLES__*/
  </style>
</head>
<body>
  <header class="app-topbar">
    <div class="topbar-row">
      <div class="app-brand">
        <span class="brand-mark" style="background:#090D1E;overflow:hidden;padding:0"><img src="./icon-192.png?v=2" alt="Logo" style="width:100%;height:100%;object-fit:cover;display:block" /></span>
        <span>EE 公式演化图谱 · 手机版</span>
      </div>
      <div class="topbar-actions">
        <button id="search-toggle" type="button" class="icon-btn" aria-label="全三卷搜索">🔍 搜公式</button>
        <button id="theme-toggle" type="button" class="icon-btn" aria-label="切换主题">🌙</button>
      </div>
    </div>

    <div class="vol-seg" role="tablist" aria-label="卷册切换">
      <button type="button" class="vol-seg-btn active" data-vol="vol1">卷一 · 电气 (19)</button>
      <button type="button" class="vol-seg-btn" data-vol="vol2">卷二 · 量子 (12)</button>
      <button type="button" class="vol-seg-btn" data-vol="vol3">卷三 · AI (12)</button>
    </div>

    <div id="search-drawer" class="search-drawer">
      <input id="search-input" class="search-input-mobile" type="search" placeholder="跨三卷搜索中文名、英文名、科学家或课程..." />
      <div id="search-results" class="search-results" style="display:none"></div>
    </div>
  </header>

  <main id="app-main" class="app-main"></main>

  <button id="back-float" type="button" class="back-float">← 返回上一公式</button>

  <div id="sheet-backdrop" class="sheet-backdrop"></div>
  <aside id="bottom-sheet" class="bottom-sheet" aria-live="polite"></aside>

  <nav class="bottom-nav" aria-label="底部功能栏">
    <button type="button" class="bnav-btn active" data-tab="atlas">
      <span class="bnav-icon">📐</span>
      <span>公式</span>
    </button>
    <button type="button" class="bnav-btn" data-tab="timeline">
      <span class="bnav-icon">⏳</span>
      <span>时间轴</span>
    </button>
    <button type="button" class="bnav-btn" data-tab="graph">
      <span class="bnav-icon">🕸️</span>
      <span>星图</span>
    </button>
    <button type="button" class="bnav-btn" data-tab="labs">
      <span class="bnav-icon">🔬</span>
      <span>实验室</span>
    </button>
  </nav>

  <script>
/*__MOBILE_SCRIPTS__*/
  </script>
  <script>
    // Register Offline PWA Service Worker (https / localhost only; never errors on file://)
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {});
      });
    }

    // Non-blocking optional KaTeX enhancement (never blocks offline/WeChat load)
    window.addEventListener('load', function () {
      var css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css';
      css.crossOrigin = 'anonymous';
      document.head.appendChild(css);

      var s1 = document.createElement('script');
      s1.src = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js';
      s1.crossOrigin = 'anonymous';
      s1.onload = function () {
        if (window.EE_RENDER_MATH) window.EE_RENDER_MATH();
        var s2 = document.createElement('script');
        s2.src = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js';
        s2.crossOrigin = 'anonymous';
        s2.onload = function () {
          if (window.EE_RENDER_MATH) window.EE_RENDER_MATH();
        };
        document.body.appendChild(s2);
      };
      document.body.appendChild(s1);
    });
  </script>
</body>
</html>
"""

VOLUME_SPECS = [
    ("vol1", ("data.js", "visualizers.js", "labs.js")),
    ("vol2", ("vol2_data.js", "vol2_visualizers.js", "vol2_labs.js")),
    ("vol3", ("vol3_data.js", "vol3_visualizers.js", "vol3_labs.js"))
]


def safe_js(path: Path) -> str:
    return path.read_text(encoding="utf-8").replace("</script>", "<\\/script>")


def build():
    styles = (MOBILE_DIR / "mobile.css").read_text(encoding="utf-8")
    parts = ["window.MOBILE_VOLUMES = {};"]

    for vol_key, files in VOLUME_SPECS:
        parts.append(f"// === {vol_key} (read-only snapshot from ../src/) ===")
        parts.append("(function () {")
        for fname in files:
            parts.append(safe_js(SRC_DIR / fname))
        parts.append(
            f"  window.MOBILE_VOLUMES['{vol_key}'] = {{ DATA: window.EE_DATA, VIZ: window.EE_VIZ, LABS: window.EE_LABS }};"
        )
        parts.append("})();")

    parts.append("// === mobile_app.js ===")
    parts.append(safe_js(MOBILE_DIR / "mobile_app.js"))

    scripts = "\n\n".join(parts)
    html = HTML_SHELL.replace("/*__MOBILE_STYLES__*/", styles).replace("/*__MOBILE_SCRIPTS__*/", scripts)
    OUT_FILE.write_text(html, encoding="utf-8")
    print(f"Built {OUT_FILE} ({OUT_FILE.stat().st_size:,} bytes)")


if __name__ == "__main__":
    build()
