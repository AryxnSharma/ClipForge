import { useEffect } from 'react';

const APP_MARKUP = `<div class="app">
  <!-- TOP BAR -->
  <div class="topbar">
    <div class="brand"><span class="dot"></span><div>Clipforge<small>Thumbnail Studio</small></div></div>
    <div class="divider-v"></div>
    <div class="canvas-size-select">
      <select id="sizePreset">
        <option value="1280x720">YouTube Thumbnail · 16:9</option>
        <option value="1080x1080">Square Post · 1:1</option>
        <option value="1080x1350">Portrait Post · 4:5</option>
        <option value="1080x1920">Reel / Story · 9:16</option>
        <option value="1200x630">Link Banner · 1.91:1</option>
        <option value="1920x1080">Full HD · 16:9</option>
        <option value="2560x1440">2K · 16:9</option>
        <option value="1280x1280">Square HD · 1:1</option>
        <option value="1600x900">Wide Banner · 16:9</option>
        <option value="custom">Custom size…</option>
      </select>
      <input class="num-input" type="number" id="customW" placeholder="W" style="display:none;" min="100" max="6000">
      <input class="num-input" type="number" id="customH" placeholder="H" style="display:none;" min="100" max="6000">
      <label class="ratio-lock" id="ratioLockWrap" style="display:none;">
        <input type="checkbox" id="ratioLock"> Lock ratio
      </label>
      <button class="mini-btn" id="applyCustom" style="display:none;padding:7px 10px;">Apply</button>
    </div>
    <div class="topbar-spacer"></div>
    <button class="icon-btn mobile-only" id="panelToggle" title="Panels">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/></svg>
    </button>
    <button class="icon-btn" id="undoBtn" title="Undo (Ctrl+Z)">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10h10a5 5 0 0 1 5 5v0a5 5 0 0 1-5 5H8"/><path d="M3 10l5-5M3 10l5 5"/></svg>
    </button>
    <button class="icon-btn" id="redoBtn" title="Redo (Ctrl+Y)">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10H11a5 5 0 0 0-5 5v0a5 5 0 0 0 5 5h5"/><path d="M21 10l-5-5M21 10l-5 5"/></svg>
    </button>
    <div class="divider-v"></div>
    <button class="btn-primary" id="exportBtn">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v13"/><path d="M7 11l5 5 5-5"/><path d="M4 20h16"/></svg>
      <span class="label-full">Export</span>
    </button>
  </div>

  <!-- BODY -->
  <div class="body-row">
    <!-- LEFT TOOL RAIL -->
    <div class="left-rail">
      <button class="tool-btn" id="toolText">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M8 6v14M16 6v14M6 20h4M14 20h4"/></svg>
        Text
      </button>
      <div style="position:relative;">
        <button class="tool-btn" id="toolShape">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="8" rx="1.5"/><circle cx="17" cy="7" r="4.2"/><path d="M4 21l6-11 6 11z"/></svg>
          Shape
        </button>
        <div class="shape-menu" id="shapeMenu">
          <button data-shape="rect" title="Rectangle"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="6" width="16" height="12" rx="1.5"/></svg></button>
          <button data-shape="ellipse" title="Ellipse"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="12" rx="9" ry="6.5"/></svg></button>
          <button data-shape="triangle" title="Triangle"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 4l9 16H3z"/></svg></button>
          <button data-shape="arrow" title="Arrow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 12h13M12 6l7 6-7 6"/></svg></button>
          <button data-shape="line" title="Line"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20L20 4"/></svg></button>
          <button data-shape="star" title="Star"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.7 7-6.3-3.9-6.3 3.9 1.7-7L2 9.2l7.1-.6z"/></svg></button>
        </div>
      </div>
      <label class="tool-btn" for="imgUpload" style="cursor:pointer;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.7"/><path d="M21 15l-5-5L5 21"/></svg>
        Image
      </label>
      <input type="file" id="imgUpload" accept="image/*">
      <input type="file" id="fontUpload" accept=".ttf,.otf,.woff,.woff2,.ttc,font/ttf,font/otf,font/woff,font/woff2" multiple hidden>
      <div style="position:relative;">
        <button class="tool-btn" id="toolEmoji">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01"/></svg>
          Sticker
        </button>
        <div class="emoji-menu" id="emojiMenu"></div>
      </div>
      <div class="rail-sep"></div>
      <button class="tool-btn" id="toolBgFill">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 8-8 8-8-8z"/></svg>
        Fill BG
      </button>
      <button class="tool-btn" id="toolDuplicate">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V5a1 1 0 0 1 1-1h11"/></svg>
        Duplicate
      </button>
      <button class="tool-btn" id="toolDelete">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m-8 0l1 13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1l1-13"/></svg>
        Delete
      </button>
      <div class="rail-sep"></div>
      <button class="tool-btn" id="toolGrid">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>
        Grid
      </button>
    </div>

    <!-- STAGE -->
    <div class="stage" id="stage">
      <div class="canvas-shell" id="canvasShell">
        <canvas id="mainCanvas"></canvas>
        <canvas id="overlayCanvas"></canvas>
        <div class="drop-hint" id="dropHint">Drop image to add layer</div>
      </div>
      <div class="zoom-hud">
        <button id="zoomOut">−</button>
        <span id="zoomLabel">100%</span>
        <button id="zoomIn">+</button>
        <div class="hud-sep"></div>
        <button id="zoomFit" style="width:auto;padding:0 6px;">Fit</button>
        <div class="hud-sep"></div>
        <div class="hud-icon" id="hudGrid" title="Grid">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>
        </div>
        <div class="hud-icon" id="hudThirds" title="Rule of thirds">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="1"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18" opacity="0.5"/></svg>
        </div>
        <div class="hud-icon active" id="hudSnap" title="Snap guides">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h4M16 12h4M12 4v4M12 16v4"/><circle cx="12" cy="12" r="2"/></svg>
        </div>
      </div>
    </div>

    <!-- RIGHT PANEL -->
    <div class="panel-backdrop" id="panelBackdrop"></div>
    <div class="right-panel" id="rightPanel">
      <div class="panel-tabs">
        <div class="panel-tab active" data-tab="layers">Layers</div>
        <div class="panel-tab" data-tab="props">Edit</div>
        <div class="panel-tab" data-tab="canvas">Canvas</div>
        <div class="panel-close" id="panelClose">✕</div>
      </div>
      <div class="panel-section" id="layersTab"></div>
      <div class="panel-section" id="propsTab" style="display:none;"></div>
      <div class="panel-section" id="canvasTab" style="display:none;"></div>
    </div>
  </div>
</div>
<div class="toast" id="toast"></div>
<input type="file" id="cfProjectInput" accept=".clipforge,.json,application/json" style="display:none">
<div class="cf-palette-backdrop" id="cfPaletteBackdrop">
  <div class="cf-palette" role="dialog" aria-label="Command palette">
    <input id="cfPaletteInput" placeholder="Search commands…  (Esc to close)" autocomplete="off">
    <div class="cf-cmd-list" id="cfCmdList"></div>
  </div>
</div>`;

export default function App() {
  useEffect(() => {
    let cancelled = false;
    import('./app.js').then(() => {
      if (cancelled) return;
    });
    return () => { cancelled = true; };
  }, []);

  return <div dangerouslySetInnerHTML={{ __html: APP_MARKUP }} />;
}
