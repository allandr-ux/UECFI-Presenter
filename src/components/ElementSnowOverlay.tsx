import React, { useEffect, useRef } from 'react';

interface ElementSnowOverlayProps {
  stageRef: React.RefObject<HTMLDivElement | null>;
  enabled: boolean;
  paused?: boolean;
  intensity?: number;
  snowColor?: string;
  shadowColor?: string;
  rebuildKey?: string;
}

interface Flake {
  x: number;
  y: number;
  vy: number;
  ph: number;
  r: number;
  skipObstacles: number;
  insideObstacle: boolean;
}

function pickSkipObstacles(): number {
  const roll = Math.random();
  if (roll < 0.45) return 0;
  if (roll < 0.78) return 1;
  if (roll < 0.92) return 2;
  return 99;
}

/**
 * Cellular snow simulation adapted from the Snowhead widget:
 * rasterizes slide text elements ([data-snow-obstacle="text"]) into a 2D collision grid so
 * snowflakes fall, pass through some upper text to reach lower text, and pile up on letters.
 * Images, shapes, and other non-text items are ignored.
 */
export const ElementSnowOverlay: React.FC<ElementSnowOverlayProps> = ({
  stageRef,
  enabled,
  paused = false,
  intensity = 1,
  snowColor = '#ffffff',
  shadowColor = '#8ea3bf',
  rebuildKey = ''
}) => {
  const pileCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const flakesCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const stage = stageRef.current;
    const pileCanvas = pileCanvasRef.current;
    const flakesCanvas = flakesCanvasRef.current;
    if (!stage || !pileCanvas || !flakesCanvas) return;

    let disposed = false;
    let rafId = 0;
    let rebuildTimer = 0;

    let W = 1;
    let H = 1;
    let CELL = 2;
    let cols = 1;
    let rows = 1;
    let grid = new Uint8Array(1);
    let depth = new Uint8Array(1);
    let maxD = 5;
    let flakes: Flake[] = [];
    let snowCount = 0;
    let dirty = false;
    const amount = Math.max(1, Math.min(10, 5 * Math.max(0.4, Math.min(1.8, intensity))));

    const pctx = pileCanvas.getContext('2d');
    const fctx = flakesCanvas.getContext('2d');
    if (!pctx || !fctx) return;

    const occ = (x: number, y: number): number => {
      if (x < 0 || x >= cols) return 1;
      if (y >= rows || y < 0) return 0;
      return grid[y * cols + x];
    };

    const spawn = (rate: number) => {
      let n = rate / 4;
      while (n > 0) {
        if (Math.random() < n) {
          flakes.push({
            x: Math.random() * W,
            y: -2,
            vy: (0.7 + Math.random() * 0.8) * (H / 540),
            ph: Math.random() * Math.PI * 2,
            r: (0.9 + Math.random() * 1.6) * Math.max(0.75, H / 540),
            skipObstacles: pickSkipObstacles(),
            insideObstacle: false
          });
        }
        n -= 1;
      }
    };

    const settle = (cx: number, cy: number) => {
      if (cy + 1 >= rows) return;
      const bi = (cy + 1) * cols + cx;
      const d = grid[bi] === 1 ? 1 : depth[bi] + 1;
      if (d > maxD) return;
      grid[cy * cols + cx] = 2;
      depth[cy * cols + cx] = d;
      snowCount++;
      pctx.fillStyle = snowColor;
      pctx.beginPath();
      pctx.arc(cx * CELL + CELL * 0.5, cy * CELL + CELL * 0.5, CELL * 0.95, 0, Math.PI * 2);
      pctx.fill();
    };

    const step = (draw: boolean) => {
      const keep: Flake[] = [];
      const swayScale = Math.max(0.6, H / 540);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.ph += 0.035;
        let nx = f.x + Math.sin(f.ph) * 0.35 * swayScale;
        let ny = f.y + f.vy;
        let cx = Math.floor(nx / CELL);
        let cy = Math.floor(ny / CELL);
        if (cy >= rows || nx < 0 || nx >= W) continue;
        if (f.skipObstacles > 0) {
          const hit = cy >= 0 && occ(cx, cy) !== 0;
          if (hit) {
            f.insideObstacle = true;
          } else if (f.insideObstacle) {
            f.insideObstacle = false;
            f.skipObstacles -= 1;
          }
          f.x = nx;
          f.y = ny;
          keep.push(f);
          continue;
        }
        if (cy >= 0 && occ(cx, cy)) {
          cx = Math.floor(f.x / CELL);
          cy = Math.floor(f.y / CELL);
          nx = f.x;
          ny = f.y;
          if (occ(cx, cy)) continue;
        }
        f.x = nx;
        f.y = ny;
        if (cy >= 0 && cy + 1 < rows && occ(cx, cy + 1)) {
          const dir = Math.random() < 0.5 ? -1 : 1;
          const support = (occ(cx - 1, cy + 1) ? 1 : 0) + (occ(cx + 1, cy + 1) ? 1 : 0);
          const canA = !occ(cx + dir, cy + 1) && !occ(cx + dir, cy);
          const canB = !occ(cx - dir, cy + 1) && !occ(cx - dir, cy);
          if ((canA || canB) && !(support >= 1 && Math.random() < 0.5)) {
            f.x += (canA ? dir : -dir) * CELL;
          } else {
            settle(cx, cy);
            continue;
          }
        }
        keep.push(f);
      }
      flakes = keep;
      if (draw) {
        fctx.clearRect(0, 0, W, H);
        fctx.fillStyle = snowColor;
        for (let j = 0; j < keep.length; j++) {
          const q = keep[j];
          fctx.beginPath();
          fctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
          fctx.fill();
        }
      }
    };

    const redraw = () => {
      pctx.clearRect(0, 0, W, H);
      pctx.fillStyle = snowColor;
      pctx.beginPath();
      const rad = CELL * 0.95;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          if (grid[y * cols + x] === 2) {
            const px = x * CELL + CELL * 0.5;
            const py = y * CELL + CELL * 0.5;
            pctx.moveTo(px + rad, py);
            pctx.arc(px, py, rad, 0, Math.PI * 2);
          }
        }
      }
      pctx.fill();
      dirty = false;
    };

    const brush = (px: number, py: number) => {
      const R = Math.max(16, Math.round(22 * (H / 540)));
      const c0 = Math.max(0, Math.floor((px - R) / CELL));
      const c1 = Math.min(cols - 1, Math.ceil((px + R) / CELL));
      const r0 = Math.max(0, Math.floor((py - R) / CELL));
      const r1 = Math.min(rows - 1, Math.ceil((py + R) / CELL));
      for (let y = r0; y <= r1; y++) {
        for (let x = c0; x <= c1; x++) {
          const i = y * cols + x;
          if (grid[i] !== 2) continue;
          const dx = x * CELL - px;
          const dy = y * CELL - py;
          if (dx * dx + dy * dy > R * R) continue;
          grid[i] = 0;
          depth[i] = 0;
          snowCount--;
          dirty = true;
          if (Math.random() < 0.35) {
            flakes.push({
              x: x * CELL + CELL * 0.5 + (dx > 0 ? 1 : -1) * (2 + Math.random() * 4),
              y: y * CELL,
              vy: (1.4 + Math.random()) * (H / 540),
              ph: Math.random() * Math.PI * 2,
              r: (0.9 + Math.random()) * Math.max(0.75, H / 540),
              skipObstacles: 0,
              insideObstacle: false
            });
          }
        }
      }
    };

    const build = () => {
      if (disposed) return;
      const sr = stage.getBoundingClientRect();
      W = Math.max(1, Math.round(stage.clientWidth || sr.width));
      H = Math.max(1, Math.round(stage.clientHeight || sr.height));
      if (W <= 1 || H <= 1) return;

      const scaleX = sr.width > 0 ? sr.width / W : 1;
      const scaleY = sr.height > 0 ? sr.height / H : 1;

      CELL = Math.max(2, Math.round(W / 480));
      cols = Math.max(1, Math.ceil(W / CELL));
      rows = Math.max(1, Math.ceil(H / CELL));

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      [pileCanvas, flakesCanvas].forEach((c) => {
        c.width = W * dpr;
        c.height = H * dpr;
        const ctx = c.getContext('2d');
        ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
      });

      const oc = document.createElement('canvas');
      oc.width = cols;
      oc.height = rows;
      const o = oc.getContext('2d');
      if (!o) return;
      o.fillStyle = '#000000';

      const obstacles = stage.querySelectorAll<HTMLElement>('[data-snow-obstacle="text"]');
      obstacles.forEach((elNode) => {
        const er = elNode.getBoundingClientRect();
        if (er.width <= 0 || er.height <= 0) return;

        const rx = (er.left - sr.left) / (scaleX * CELL);
        const ry = (er.top - sr.top) / (scaleY * CELL);
        const rw = er.width / (scaleX * CELL);
        const rh = er.height / (scaleY * CELL);

        const tw = document.createTreeWalker(elNode, NodeFilter.SHOW_TEXT, null);
        const rg = document.createRange();
        let node: Node | null;
        let drewGlyphs = false;

        while ((node = tw.nextNode())) {
          const parent = node.parentElement;
          if (!parent) continue;
          const cs = getComputedStyle(parent);
          const fs = (parseFloat(cs.fontSize) || 24) / CELL;
          if (fs <= 0) continue;
          o.font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
          o.textBaseline = 'alphabetic';
          const mm = o.measureText('Hg');
          const asc = mm.fontBoundingBoxAscent || fs * 0.8;
          const desc = mm.fontBoundingBoxDescent || fs * 0.2;
          const upper = cs.textTransform === 'uppercase';
          const lower = cs.textTransform === 'lowercase';

          const txt = node.nodeValue || '';
          for (let i = 0; i < txt.length; i++) {
            let ch = txt[i];
            if (/\s/.test(ch)) continue;
            rg.setStart(node, i);
            rg.setEnd(node, i + 1);
            const rects = rg.getClientRects();
            if (!rects.length) continue;
            const r = rects[0];
            if (upper) ch = ch.toUpperCase();
            else if (lower) ch = ch.toLowerCase();
            const lh = r.height / (scaleY * CELL);
            const base = (r.top - sr.top) / (scaleY * CELL) + (lh - (asc + desc)) / 2 + asc;
            o.fillText(ch, (r.left - sr.left) / (scaleX * CELL), base);
            drewGlyphs = true;
          }
        }

        if (!drewGlyphs) {
          o.fillRect(rx, ry, rw, rh);
        }
      });

      const imgData = o.getImageData(0, 0, cols, rows).data;
      grid = new Uint8Array(cols * rows);
      for (let k = 0; k < grid.length; k++) {
        if (imgData[k * 4 + 3] > 110) {
          grid[k] = 1;
        }
      }
      depth = new Uint8Array(grid.length);
      maxD = Math.max(3, Math.round((H * 0.018) / CELL));
      flakes = [];
      snowCount = 0;
      pctx.clearRect(0, 0, W, H);
      fctx.clearRect(0, 0, W, H);
    };

    const startLoop = () => {
      cancelAnimationFrame(rafId);
      if (paused) return;
      const frame = () => {
        if (disposed || document.hidden) {
          rafId = 0;
          return;
        }
        if (snowCount < cols * rows * 0.12) {
          spawn(amount);
        }
        step(true);
        if (dirty) redraw();
        rafId = requestAnimationFrame(frame);
      };
      rafId = requestAnimationFrame(frame);
    };

    const scheduleRebuild = () => {
      window.clearTimeout(rebuildTimer);
      rebuildTimer = window.setTimeout(() => {
        if (!disposed) {
          build();
          startLoop();
        }
      }, 180);
    };

    build();
    startLoop();

    let lastWidth = stage.clientWidth;
    let lastHeight = stage.clientHeight;
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (stage.clientWidth !== lastWidth || stage.clientHeight !== lastHeight) {
              lastWidth = stage.clientWidth;
              lastHeight = stage.clientHeight;
              scheduleRebuild();
            }
          })
        : null;
    resizeObserver?.observe(stage);

    const onVisibility = () => {
      if (!document.hidden && !paused && !rafId) {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onPointerMove = (e: PointerEvent) => {
      if (paused) return;
      const sr = stage.getBoundingClientRect();
      if (sr.width <= 0 || sr.height <= 0) return;
      const scaleX = sr.width / W;
      const scaleY = sr.height / H;
      brush((e.clientX - sr.left) / scaleX, (e.clientY - sr.top) / scaleY);
    };
    stage.addEventListener('pointermove', onPointerMove);

    let fontsReadyCancelled = false;
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!fontsReadyCancelled && !disposed) {
          scheduleRebuild();
        }
      });
    }

    return () => {
      disposed = true;
      fontsReadyCancelled = true;
      window.clearTimeout(rebuildTimer);
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      stage.removeEventListener('pointermove', onPointerMove);
    };
  }, [enabled, paused, intensity, snowColor, rebuildKey, stageRef]);

  if (!enabled) return null;

  return (
    <>
      <canvas
        ref={pileCanvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 900,
          filter: `drop-shadow(0 1px 1px ${shadowColor})`
        }}
      />
      <canvas
        ref={flakesCanvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 901,
          filter: `drop-shadow(0 1px 1px ${shadowColor})`
        }}
      />
    </>
  );
};
