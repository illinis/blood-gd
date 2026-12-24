// Bed and actors share Blood's 15-unit bilinear height field. Camera motion
// translates the cached projected relief without moving the sand underneath it.
const Terrain = (() => {
  const base = 24576, cols = 161, rows = 121, step = 15;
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

  // Follow low sunlight across successive ridgelines. A steep windward
  // face gets a bright rim and casts a long shadow down the slip face.
  function shade(state, portrait) {
    const sx = portrait ? -.39 : 1;
    const length = Math.sqrt(1 + sx * sx);
    const fall = .26 * step * length;
    minH = Infinity;
    maxH = -Infinity;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const p = y * cols + x, i = base + p, h = state[i];
        minH = Math.min(minH, h);
        maxH = Math.max(maxH, h);
        if (!y || !x || x === cols - 1 || y === rows - 1) {
          horizon[p] = h;
          light[p] = 9;
          continue;
        }
        const prev = p - cols;
        const ridge = portrait ? .61 * horizon[prev] + .39 * horizon[prev + 1] : horizon[prev - 1];
        horizon[p] = Math.max(h, ridge - fall);
        const dx = (state[i + 1] - state[i - 1]) / (2 * step);
        const dy = (state[i + cols] - state[i - cols]) / (2 * step);
        const slope = (dx * sx + dy) / length;
        const shadow = Math.min(1, (horizon[p] - h) * .22);
        const relief = Math.max(-3, Math.min(3.8, h * (h < 0 ? .16 : .027)));
        const rim = Math.max(0, Math.min(2, (2*h - state[i-1] - state[i+1]) * .09));
        light[p] = 9 + relief + rim + Math.max(-5, Math.min(6, slope * 16)) - shadow * 4.4;
      }
    }
  }

  // Cool rock in shadow, wind-scoured ochre, then pale sandstone.
  const colors = [
    0x453535, 0x513b36, 0x5c443b, 0x6d5041, 0x795941, 0x886548,
    0x956f4d, 0xa07c56, 0xae895f, 0xba9165, 0xc39b70, 0xcda474,
    0xd5ae7a, 0xdeb783, 0xe5bf8c, 0xeac694, 0xf1cd9d, 0xf7d6aa,
    0xf6dbb3, 0xfbe3bf, 0xffedce
  ].map(c => ((c & 255) << 16) | (c & 65280) | (c >>> 16));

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
      let first = Math.max(0, Math.floor((-1199 - wx) / dx) + 1);
      let end = Math.min(width, Math.ceil((1199 - wx) / dx));
      if (portrait) {
        first = Math.max(first, Math.floor((-899 - wy) / dy) + 1);
        end = Math.min(end, Math.ceil((899 - wy) / dy));
      } else {
        if (Math.abs(wy) >= 899) continue;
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
        const edge = Math.min((1199 - Math.abs(wx)) / 245, (899 - Math.abs(wy)) / 325);
        const alpha = edge >= 1 ? 255 : 255 * edge * edge * (3 - 2 * edge);
        const ink = (alpha << 24) | colors[Math.max(0, Math.min(colors.length - 1, tone | 0))];
        for (let row = from; row <= screen && row < height; row++) data[row * width + x] = ink;
      }
    }
    s.ctx.putImageData(s.pixels, 0, 0);
    s.version = state[38];
    s.seed = state[24];
    s.state = state;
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
    const changed = s.version !== state[38] || s.seed !== state[24] || s.state !== state;
    if (changed) shade(state, portrait);
    if (moved) {
      s.left = Math.round(((width - w * stride) * .5 - cx) / stride) * stride;
      s.top = Math.round(((height - h * stride) * .5 - cy) / stride) * stride;
    }
    if (moved || changed) paint(s, state);
    ctx.drawImage(s.canvas, Math.round(cx + s.left), Math.round(cy + s.top), w * stride, h * stride);
  }
  return {height, pick, draw};
})();
