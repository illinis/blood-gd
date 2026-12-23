// Blood supplies elevations in screen pixels on a 5-unit square ground grid.
// The painter and the actors sample the same bilinear surface.
const Terrain = (() => {
  const base = 4096, cols = 161, rows = 121, step = 5;
  const light = new Float32Array(cols * rows);
  const horizon = new Float32Array(cols * rows);
  let surface;

  function sample(field, i, u, v) {
    const a = field[i] + u * (field[i + 1] - field[i]);
    const b = field[i + cols] + u * (field[i + cols + 1] - field[i + cols]);
    return a + v * (b - a);
  }

  function height(state, x, y) {
    const u = Math.min(cols - 1, Math.max(0, (x + 400) / step));
    const v = Math.min(rows - 1, Math.max(0, (y + 300) / step));
    const i = Math.min(cols - 2, Math.floor(u)), j = Math.min(rows - 2, Math.floor(v));
    return sample(state, base + j * cols + i, u - i, v - j);
  }

  // Trace sunlight from the upper left. Each row inherits the highest
  // obstruction on the previous row, reduced by the slope of the sun ray.
  // This casts shadows across low ground beyond each dune's lee face.
  function shade(state, portrait) {
    const sx = portrait ? -.39 : 1;
    const length = Math.sqrt(1 + sx * sx);
    const fall = .22 * step * length;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const p = y * cols + x, i = base + p, h = state[i];
        if (!y || !x || x === cols - 1 || y === rows - 1) {
          horizon[p] = h;
          light[p] = 7;
          continue;
        }
        const prev = p - cols;
        const ridge = portrait ? .61 * horizon[prev] + .39 * horizon[prev + 1] : horizon[prev - 1];
        horizon[p] = Math.max(h, ridge - fall);
        const dx = (state[i + 1] - state[i - 1]) / (2 * step);
        const dy = (state[i + cols] - state[i - cols]) / (2 * step);
        const slope = (dx * sx + dy) / length;
        const shadow = Math.min(1, (horizon[p] - h) * .85);
        const relief = Math.min(1.25, h * (h < 0 ? .21 : .065));
        light[p] = 7 + relief + Math.max(-3.6, Math.min(5, slope * 13)) - shadow * 3;
      }
    }
  }

  // Discrete pigment values keep the lighting legible at sprite resolution.
  const colors = [
    0x281925, 0x361b23, 0x432021, 0x562622, 0x662e24, 0x793726,
    0x874027, 0x93482a, 0x9f502b, 0xae5b2e, 0xbd6733, 0xd1773a,
    0xdf8846, 0xee9a55, 0xffb66a,
  ];

  function noise(x, y) {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function grain(x, y) {
    const fleck = noise(x, y);
    const streak = y + .31 * x + 2.7 * Math.sin(x * .078 + y * .019)
      + 1.1 * Math.sin(x * .023 - y * .16);
    const patch = Math.sin(x * .035 + y * .037) + Math.cos(y * .079 - x * .028);
    const ripple = Math.sin(streak * 1.19 + patch) * Math.max(0, .45 + patch * .54);
    const grit = noise(Math.floor(x / 3), Math.floor(streak / 1.8)) - .5;
    const speck = fleck < .015 ? -1.8 : fleck > .992 ? 1.4 : 0;
    return .48 + .22 * patch + ripple + .86 * grit + .54 * (fleck - .5) + speck;
  }

  // Cache the inverse camera projection, wind ripples and grain. Only the
  // height and the illumination change when Blood advances the sand.
  function prepare(width, height, cx, cy, portrait) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(width, height);
    const n = width * height;
    const grid = new Uint16Array(n), u = new Float32Array(n), v = new Float32Array(n);
    const texture = new Float32Array(n), alpha = new Uint8Array(n);
    const det = .27 * .27 + .963 * .963;
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        const px = col - cx, py = row - cy;
        const x = portrait ? (.27 * px - .963 * py / .66) / det : px;
        const y = portrait ? (.963 * px + .27 * py / .66) / det : py * 2;
        // Fade gradually into the illustrated terrain at the four margins.
        const margin = Math.min((399 - Math.abs(x)) / 134, (299 - Math.abs(y)) / 129,
          Math.min(col, width - col) / (width * .16));
        if (margin <= 0) continue;
        const p = row * width + col, fade = Math.min(1, margin);
        const gx = (x + 400) / step, gy = (y + 300) / step;
        grid[p] = Math.floor(gy) * cols + Math.floor(gx);
        u[p] = gx - Math.floor(gx);
        v[p] = gy - Math.floor(gy);
        texture[p] = grain(px, py);
        alpha[p] = 244 * fade * fade * (3 - 2 * fade);
      }
    }
    return {canvas, ctx, width, height, cx, cy, portrait, pixels, grid, u, v, texture, alpha};
  }

  function paint(s, state) {
    shade(state, s.portrait);
    const {grid, u, v, texture, alpha, width, height} = s;
    const rgba = s.pixels.data;
    rgba.fill(0);
    // Sweep the field from far to near. Painting the vertical span between
    // samples closes steep slopes and lets a near ridge hide the one behind.
    for (let x = 0; x < width; x++) {
      let previous = -1;
      for (let y = 0, p = x; y < height; y++, p += width) {
        if (!alpha[p]) continue;
        const h = sample(state, base + grid[p], u[p], v[p]);
        const screen = Math.round(y - h);
        const tone = sample(light, grid[p], u[p], v[p]) + texture[p];
        const rgb = colors[Math.max(0, Math.min(colors.length - 1, Math.floor(tone)))];
        const from = previous < 0 ? screen : Math.min(screen, previous + 1);
        for (let row = Math.max(0, from); row <= screen && row < height; row++) {
          const dst = 4 * (row * width + x);
          rgba[dst] = rgb >> 16;
          rgba[dst + 1] = (rgb >> 8) & 255;
          rgba[dst + 2] = rgb & 255;
          rgba[dst + 3] = alpha[p];
        }
        previous = screen;
      }
    }
    s.ctx.putImageData(s.pixels, 0, 0);
    s.version = state[38];
    s.seed = state[24];
    s.state = state;
  }

  function draw(ctx, state, cx, cy, portrait) {
    const {width, height} = ctx.canvas;
    if (!surface || surface.width !== width || surface.height !== height ||
        surface.cx !== cx || surface.cy !== cy || surface.portrait !== portrait) {
      surface = prepare(width, height, cx, cy, portrait);
    }
    // Deployment starts a new field at version 1 in the same shared buffer.
    if (surface.version !== state[38] || surface.seed !== state[24] || surface.state !== state) {
      paint(surface, state);
    }
    ctx.drawImage(surface.canvas, 0, 0);
  }
  return {height, draw};
})();
