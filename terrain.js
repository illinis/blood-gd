// Bed and actors share Blood's 30-unit bilinear height field. Camera motion
// translates the cached projected relief without moving the sand underneath it.
const Terrain = (() => {
  const base = 24576, cols = 161, rows = 121, step = 30;
  const light = new Float32Array(cols * rows);
  const horizon = new Float32Array(cols * rows);
  const det = .27 * .27 + .963 * .963;
  let surface, minH, maxH;

  function sample(field, i, u, v) {
    const a = field[i] + u * (field[i + 1] - field[i]);
    const b = field[i + cols] + u * (field[i + cols + 1] - field[i + cols]);
    return a + v * (b - a);
  }

  function height(state, x, y) {
    const u = Math.min(cols - 1, Math.max(0, x / step + 80));
    const v = Math.min(rows - 1, Math.max(0, y / step + 60));
    const i = Math.min(cols - 2, Math.floor(u)), j = Math.min(rows - 2, Math.floor(v));
    return sample(state, base + j * cols + i, u - i, v - j);
  }

  function ground(x, y, portrait) {
    return portrait ? [(.27 * x - .963 * y / .66) / det, (.963 * x + .27 * y / .66) / det] : [x, y * 2];
  }

  // A cliff can cross one view ray multiple times. March in from the camera
  // to find the nearest crossing, then refine that intersection for dragging.
  function pick(state, sx, sy, portrait) {
    const above = z => {
      const [x, y] = ground(sx, sy + z, portrait);
      return z > height(state, x, y);
    };
    let near = (maxH ?? 256) + 1;
    while (near >= (minH ?? -48) && above(near - 3)) near -= 3;
    let far = near - 3;
    for (let i = 0; i < 8; i++) {
      const mid = (near + far) * .5;
      if (above(mid)) near = mid;
      else far = mid;
    }
    return ground(sx, sy + (near + far) * .5, portrait);
  }

  // Trace the same sun as the soldiers' shadows, in ground coordinates.
  // Step along the dominant axis and interpolate between the two up-sun
  // neighbours so that the horizon moves continuously with the light.
  function shade(state, portrait) {
    const sun = Lighting.sun(state);
    const altitude = Math.max(0, Math.sin(state[39] * Math.PI * 2));
    const [sx, sy] = ground(sun.x, sun.y, portrait);
    const east = sx < 0 ? -1 : 1, south = sy < 0 ? -1 : 1;
    const axial = Math.max(Math.abs(sx), Math.abs(sy)), length = Math.hypot(sx, sy);
    const alongY = Math.abs(sy) >= Math.abs(sx);
    const forward = alongY ? cols * south : east, side = alongY ? east : cols * south;
    const fraction = Math.min(Math.abs(sx), Math.abs(sy)) / axial;
    const fall = (.23 + .62 * altitude) * step * length / axial;
    const contrast = 1 - state[35] * .18 - state[36] * .25;
    minH = Infinity;
    maxH = -Infinity;
    for (let y = south > 0 ? 0 : rows - 1; y >= 0 && y < rows; y += south) {
      for (let x = east > 0 ? 0 : cols - 1; x >= 0 && x < cols; x += east) {
        const p = y * cols + x, i = base + p, h = state[i];
        minH = Math.min(minH, h);
        maxH = Math.max(maxH, h);
        if (!y || !x || x === cols - 1 || y === rows - 1) {
          horizon[p] = h;
          light[p] = 9;
          continue;
        }
        const prev = p - forward;
        const ridge = horizon[prev] + fraction * (horizon[prev - side] - horizon[prev]);
        horizon[p] = Math.max(h, ridge - fall);
        const dx = (state[i + 1] - state[i - 1]) / (2 * step);
        const dy = (state[i + cols] - state[i - cols]) / (2 * step);
        const slope = (dx * sx + dy * sy) / (length * Math.sqrt(1 + dx*dx + dy*dy));
        const shadow = Math.min(1, (horizon[p] - h) * .13);
        const relief = Math.max(-2.5, Math.min(3.6, h * (h < 0 ? .12 : .025)));
        const rim = Math.max(0, Math.min(1.5, (2*h - state[i-1] - state[i+1]) * .08));
        const direct = Math.max(-5, Math.min(6, slope * (14 - 3 * altitude)));
        light[p] = 9 + altitude + relief + contrast * (rim + direct - shadow * 3.7);
      }
    }
  }

  // Cool rock in shadow, wind-scoured ochre, then pale sandstone.
  const palette = [
    0x453535, 0x513b36, 0x5c443b, 0x6d5041, 0x795941, 0x886548,
    0x956f4d, 0xa07c56, 0xae895f, 0xba9165, 0xc39b70, 0xcda474,
    0xd5ae7a, 0xdeb783, 0xe5bf8c, 0xeac694, 0xf1cd9d, 0xf7d6aa,
    0xf6dbb3, 0xfbe3bf, 0xffedce
  ];
  // Finer steps keep broad, slowly moving penumbras from flashing between
  // the palette stops. Prepack the interpolated colours in canvas order.
  const colors = Uint32Array.from({length: (palette.length - 1) * 4 + 1}, (_, n) => {
    const i = n >> 2, a = palette[i], b = palette[i + 1] ?? a, t = (n & 3) * .25;
    const mix = shift => Math.round(((a >> shift) & 255) * (1-t) + ((b >> shift) & 255) * t);
    return (mix(0) << 16) | (mix(8) << 8) | mix(16);
  });

  // World-anchored wind ripples. All wave numbers close on a 512-unit
  // seam, so the pattern tiles even as the camera crosses a tile edge.
  const texture = new Float32Array(512 * 512);
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    const fleck = ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    const a = x * Math.PI / 256, b = y * Math.PI / 256;
    const patch = Math.sin(a + 4*b) + .68*Math.cos(5*b - 2*a);
    const bend = 1.4*Math.sin(4*a + 2*b) + .9*Math.sin(3*a - 8*b);
    const ripple = Math.sin(21*a + 72*b + 1.7*bend + patch);
    const ridge = Math.max(0, ripple) ** 3 * Math.max(0, .55 + patch);
    const speck = fleck < .017 ? -2.6 : fleck > .994 ? 2.1 : 0;
    texture[y * 512 + x] = .41*patch + ridge + .95*fleck + speck;
  }

  function prepare(width, height, stride, portrait) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(width, height);
    const data = new Uint32Array(pixels.data.buffer);
    return {canvas, ctx, width, height, stride, portrait, pixels, data, previous:new Int32Array(width)};
  }

  // In landscape a whole scanline shares a grid row. Interpolate its
  // heights and brightness once per grid point instead of once per pixel.
  const levels = new Float64Array(cols), tones = new Float64Array(cols);
  function scanline(state, worldY) {
    const gy = worldY / step + 60, row = (gy | 0) * cols;
    const v = gy - (gy | 0);
    for (let x = 0; x < cols; x++) {
      const i = row + x;
      levels[x] = state[base+i] + v * (state[base+i+cols] - state[base+i]);
      tones[x] = light[i] + v * (light[i+cols] - light[i]);
    }
  }

  function paint(s, state) {
    const {width, height, portrait, stride, previous, data, left, top} = s;
    data.fill(0);
    previous.fill(-1);
    const ux = portrait ? .27 / det : 1, uy = portrait ? .963 / det : 0;
    const vx = portrait ? -.963 / .66 / det : 0, vy = portrait ? .27 / .66 / det : 2;
    const dx = stride * ux, dy = stride * uy, invStride = 1 / stride;
    // Traverse from far to near and fill vertical spans between samples.
    // Extend the sweep beyond the viewport so high ridges never pop in
    // at the lower edge of the camera when it follows a soldier.
    const last = height + Math.ceil(maxH / stride);
    for (let y = Math.floor(minH / stride); y < last; y++) {
      const py = top + y * stride;
      let wx = left * ux + py * vx, wy = left * uy + py * vy;
      // Clip the scanline against the bed, especially the empty corners
      // beyond the rotated map on a phone.
      let first = Math.max(0, Math.floor((-2399 - wx) / dx) + 1);
      let end = Math.min(width, Math.ceil((2399 - wx) / dx));
      if (portrait) {
        first = Math.max(first, Math.floor((-1799 - wy) / dy) + 1);
        end = Math.min(end, Math.ceil((1799 - wy) / dy));
      } else {
        if (Math.abs(wy) >= 1799) continue;
        scanline(state, wy);
      }
      wx += first * dx;
      wy += first * dy;
      const ripple = (py & 511) * 512;
      for (let x = first; x < end; x++, wx += dx, wy += dy) {
        const gx = wx / step + 80, col = gx | 0, u = gx - col;
        let h, brightness;
        if (portrait) {
          const gy = wy / step + 60, v = gy - (gy | 0);
          const i = (gy | 0) * cols + col;
          h = sample(state, base + i, u, v);
          brightness = sample(light, i, u, v);
        } else {
          h = levels[col] + u * (levels[col+1] - levels[col]);
          brightness = tones[col] + u * (tones[col+1] - tones[col]);
        }
        const screen = Math.floor(y + .5 - h * invStride);
        const from = Math.max(0, previous[x] < 0 ? screen : Math.min(screen, previous[x] + 1));
        previous[x] = screen;
        if (screen < 0 || from >= height) continue;
        const tone = brightness + texture[ripple + ((left+x*stride) & 511)];
        const edge = Math.min((2399 - Math.abs(wx)) / 245, (1799 - Math.abs(wy)) / 325);
        const alpha = edge >= 1 ? 255 : 255 * edge * edge * (3 - 2 * edge);
        const ink = (alpha << 24) | colors[Math.max(0, Math.min(colors.length - 1, (tone * 4 - 1.5) | 0))];
        for (let row = from; row <= screen && row < height; row++) data[row * width + x] = ink;
      }
    }
    s.ctx.putImageData(s.pixels, 0, 0);
    s.version = state[38];
    s.sun = state[39];
    s.storm = state[34];
    s.seed = state[24];
    s.state = state;
  }

  // Follow Blood's four scour patches (column, row, radius, age). Sand
  // lifts out of each hollow, skims the bed and settles on the new bank.
  // Stable phases keep a paused or panned view of the gust identical.
  const grains = Array.from({length:128}, (_, n) => ({
    offset: n * .618034 % 1,
    speed: (.72 + n * .391 % .53) / 30,
    lane: .27 * (Math.sin(n * 1.84) + Math.cos(n * 4.13)),
    lift: 3 + n * 7 % 12
  }));
  function drift(ctx, state, cx, cy, portrait) {
    if (!state[35] || reduceMotion) return;
    ctx.save();
    ctx.fillStyle = '#ffe2a9';
    for (let p = 6; p < 22; p += 4) {
      const size = state[p+2], age = state[p+3];
      if (!size || age <= 0) continue;
      const t = age / (8 * size), radius = step * size;
      const power = state[35] * Math.sin(t * Math.PI) ** 2;
      const originX = (state[p] - 80) * step + t * radius * .42 * state[51];
      const originY = (state[p+1] - 60) * step;
      for (const g of grains) {
        const u = (g.offset + p * .31 + state[26] * g.speed) % 1;
        const arc = 4 * u * (1-u);
        const x = originX + radius * state[51] * (u * 1.6 - .31 + g.lane * g.lane);
        const y = originY + radius * g.lane + 6 * Math.sin(u * 5 + g.lift);
        const z = height(state, x, y) + g.lift * arc;
        const sx = Math.round(cx + (portrait ? x*.27 + y*.963 : x));
        const sy = Math.round(cy + (portrait ? (-x*.963 + y*.27)*.66 : y*.5) - z);
        ctx.globalAlpha = power * arc * .53;
        ctx.fillRect(sx, sy, portrait ? 1 : 3, portrait ? 2 : 1);
        ctx.globalAlpha = power * arc * .07;
        ctx.fillRect(sx - 4, sy - 1, 9, 3);
      }
    }
    ctx.restore();
  }

  function draw(ctx, state, cx, cy, portrait) {
    const {width, height} = ctx.canvas;
    // A small overscan border lets the camera pan independently of the
    // 10 Hz simulation. Distant views render fewer samples per world unit.
    const stride = Math.max(1, Math.ceil(Math.sqrt(width * height / 255000)));
    const w = Math.ceil(width / stride / 32) * 32 + 32;
    const h = Math.ceil(height / stride / 32) * 32 + 32;
    if (!surface || surface.width !== w || surface.height !== h ||
        surface.stride !== stride || surface.portrait !== portrait) {
      surface = prepare(w, h, stride, portrait);
    }
    const s = surface;
    const moved = !(s.left <= -cx && s.top <= -cy &&
      s.left + w * stride >= width - cx && s.top + h * stride >= height - cy);
    // Re-light a new starting time or storm setting even before the bed
    // starts ticking. In battle each bed update includes the sun's motion.
    const changed = s.version !== state[38] || s.seed !== state[24] || s.state !== state ||
      s.storm !== state[34] || Math.abs(s.sun - state[39]) >= 1/360;
    if (changed) shade(state, portrait);
    if (moved) {
      s.left = Math.round(((width - w * stride) * .5 - cx) / stride) * stride;
      s.top = Math.round(((height - h * stride) * .5 - cy) / stride) * stride;
    }
    if (moved || changed) paint(s, state);
    ctx.drawImage(s.canvas, Math.round(cx + s.left), Math.round(cy + s.top), w * stride, h * stride);
    drift(ctx, state, cx, cy, portrait);
  }
  return {height, pick, draw};
})();
