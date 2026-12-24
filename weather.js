// A world-anchored storm seen through three depths of dust. Each layer
// travels with the simulated wind, with parallax as the camera moves.
const Weather = (() => {
  let seed = 7149;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // Periodic value noise at six scales. Advecting a precomputed tile keeps
  // the cost of the rolling clouds independent of the actor count.
  const tile = new Float32Array(512 * 512);
  for (let side = 8, gain = .76; side <= 256; side *= 2, gain *= .56) {
    const lattice = Float32Array.from({length:side*side}, () => random()*2 - 1);
    for (let y = 0; y < 512; y++) {
      const v = y * side / 512, j = Math.floor(v), b = v - j, dy = b*b*(3-2*b);
      const lo = j*side, hi = ((j+1) % side)*side;
      for (let x = 0; x < 512; x++) {
        const u = x * side / 512, i = Math.floor(u), a = u - i, dx = a*a*(3-2*a);
        const k = (i+1) % side;
        const p = lattice[lo+i] + dx*(lattice[lo+k] - lattice[lo+i]);
        const q = lattice[hi+i] + dx*(lattice[hi+k] - lattice[hi+i]);
        tile[y*512+x] += gain * (p + dy*(q-p));
      }
    }
  }

  // The same sampler runs on the main thread for the initial view and in a
  // worker for animation. Sharing the same noise tile preserves the pattern.
  function cloudField(tile) {
    function noise(x, y) {
      const i = Math.floor(x), j = Math.floor(y), a = i & 511, b = (i+1) & 511;
      const c = (j & 511)*512, d = ((j+1) & 511)*512;
      const p = tile[c+a] + (x-i)*(tile[c+b] - tile[c+a]);
      const q = tile[d+a] + (x-i)*(tile[d+b] - tile[d+a]);
      return p + (y-j)*(q-p);
    }

    const sat = a => Math.min(1, Math.max(0, a));
    let density, streak, pixels;

    function opacityAt(row, x, width) {
      const u = Math.min(width - 1, Math.max(0, x)), i = Math.floor(u);
      const a = density[row+i], b = density[row+Math.min(width-1,i+1)];
      return a + (u-i)*(b-a);
    }

    function clouds(width, height, wind, darkness, strength, panX, panY, sunX) {
      // Limit the cost even on ultra-wide monitors; upsample in the same
      // pixel-art style as the battlefield when compositing the atmosphere.
      const scale = Math.min(1, 192 / Math.sqrt(width * height));
      const w = Math.ceil(scale * width), h = Math.ceil(scale * height);
      if (!pixels || pixels.width !== w || pixels.height !== h) {
        pixels = new ImageData(w, h);
        density = new Float32Array(w*h);
        streak = new Float32Array(w*h);
      }
      const bytes = pixels.data;
      const daylight = 1 - darkness;
      for (let y = 0, p = 0; y < h; y++) {
        const v = y - h*.5;
        for (let x = 0; x < w; x++, p++) {
          const u = x - w*.5;
          // Distant air, the rolling front and low scouring winds. Displace
          // the face of the front with a slower, coarser field of eddies.
          const a = u - wind*41 - panX*.095;
          const b = v + wind*5 - panY*.095;
          const curl = noise(a*.82, b*.95);
          const bank = noise(a + curl*19 - wind*7, b*1.35 + curl*26 - wind*4);
          const billow = noise(a*2.2 + curl*25 + wind*11, b*2.7 + bank*22);
          const front = Math.sin((a+b*.32)*.019 + 1.8*curl);
          const body = .29 + .40*front + .37*curl + .55*bank + .33*billow;
          density[p] = sat(body);
          const nearX = u - wind*117 - panX*.23;
          const nearY = v + u*.115 - panY*.23 - panX*.026;
          const wake = noise(nearX*.58, nearY*2.1 + wind*2.4);
          const grit = noise(nearX, nearY*8 + wake*24);
          streak[p] = sat(wake*.69 + grit*.44 + .04);
        }
      }

      // Read the optical density toward the sun. Lit leading edges and
      // self-shadowed interiors give advancing columns a sense of volume.
      const nearX = sunX*5, farX = sunX*16;
      for (let y = 0, p = 0; y < h; y++) {
        const dy = y/h - .5;
        const nearRow = Math.max(0,y-3)*w, farRow = Math.max(0,y-9)*w;
        for (let x = 0; x < w; x++, p++) {
          const dx = x/w - .5;
          const body = density[p], spark = streak[p];
          const near = opacityAt(nearRow, x+nearX, w);
          const far = opacityAt(farRow, x+farX, w);
          const light = sat(.67 + .19*body - .48*near - .32*far + spark*.78);
          const rim = sat((dx*dx + dy*dy)*3.65);
          // Keep drifting banks dense at the periphery and let the ground
          // and troop silhouettes show through the thinner centre.
          const opacity = .065 + body*(.39 + .36*rim) + spark*.21 + rim*.062;
          bytes[p*4]   = 19 + light*69 + daylight*(96 + light*73);
          bytes[p*4+1] = 22 + light*75 + daylight*(54 + light*68);
          bytes[p*4+2] = 37 + light*86 + daylight*(6 + light*48);
          bytes[p*4+3] = 255 * strength * Math.min(.80, opacity);
        }
      }
      return pixels;
    }
    return {clouds, noise, sat};
  }

  const {clouds, noise, sat} = cloudField(tile);
  const fog = document.createElement('canvas');
  const brush = fog.getContext('2d');
  let lastCloudTime = -Infinity, lastX, lastY, lastDark, lastStrength, lastWidth, lastHeight;
  let lastSeed, lastFrozen, lastSun, pending = false, discard = false;

  function display(pixels) {
    if (fog.width !== pixels.width) fog.width = pixels.width;
    if (fog.height !== pixels.height) fog.height = pixels.height;
    brush.putImageData(pixels, 0, 0);
  }

  // A Blob keeps the game usable from file://. Browsers that disallow
  // workers retain the regular synchronous renderer.
  function startWorker() {
    if (typeof Worker !== 'function') return null;
    let url;
    try {
      const source = cloudField.toString() + `
        let field;
        onmessage = ({data}) => {
          if (!field) field = cloudField(data);
          else postMessage(field.clouds(...data));
        };`;
      url = URL.createObjectURL(new Blob([source], {type:'text/javascript'}));
      const worker = new Worker(url);
      worker.onmessage = ({data}) => {
        pending = false;
        if (!discard) display(data);
      };
      worker.onerror = () => {
        worker.terminate();
        painter = null;
        pending = false;
        lastCloudTime = -Infinity;
      };
      worker.postMessage(tile);
      return worker;
    } catch {
      return null;
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  }
  let painter = startWorker();

  // Drifting sheets of coarse and fine sand at the full weather resolution.
  // Paint each tile once. Offsetting the layers at different rates gives the
  // grit a direction without thousands of new random samples every frame.
  function sandSheet(spacing,coarse) {
    const sheet=document.createElement('canvas');
    sheet.width=sheet.height=384;
    const g=sheet.getContext('2d');
    const tones=['#542919','#ffe4a6','#f4b669','#281623'];
    for(let n=0;n<384*384/spacing;n++) {
      const x=Math.floor(random()*384),y=Math.floor(random()*384);
      const gust=noise(x*.6,y*3+x*.48);
      g.globalAlpha=sat(.26+.5*random()+gust*.33);
      g.fillStyle=tones[n%4];
      g.fillRect(x,y,coarse && n%3===0?2:1,1);
    }
    return sheet;
  }
  const sheets=[sandSheet(19,false),sandSheet(62,true)];

  function airborne(ctx,w,h,wind,panX,panY,strength,darkness) {
    for(let i=0;i<sheets.length;i++) {
      const speed=i?310:124;
      const drift=wind*speed+panX*(i ? .8 : .45);
      const lift=-wind*speed*.155+panY*(i ? .8 : .45)+Math.sin(wind*3+i)*4;
      ctx.globalAlpha=strength*(i ? .63 : .42)*(1-darkness*.48);
      for(let y=(Math.floor(lift)%384+384)%384-384;y<h;y+=384) {
        for(let x=(Math.floor(drift)%384+384)%384-384;x<w;x+=384) {
          ctx.drawImage(sheets[i],x,y);
        }
      }
    }
    ctx.globalAlpha=1;
  }

  const grains = Array.from({length:1150}, (_,i) => ({
    phase:random(), lane:random(), speed:190+random()*302,
    length:i%27===0 ? 12+Math.floor(random()*21) : 1+Math.floor(random()**3*6),
    step:6+Math.floor(random()*5), opacity:.21+random()*.49
  }));
  const sun = [[255,226,163],[239,169,88],[103,50,28],[254,197,116]];
  const moon = [[144,159,184],[82,95,122],[14,16,30],[90,105,128]];

  function draw(canvas, seconds, reducedMotion, intensity=1, darkness=0, direction=1, panX=0, panY=0) {
    const {width:w,height:h} = canvas;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0,0,w,h);
    if (intensity < .1 || !w || !h) return;
    const t = reducedMotion ? 0 : seconds;
    const wind = t + .17*Math.sin(t*1.65) + .22*Math.sin(t*.75);
    // The cloud sheet mirrors with the wind. Its sun stays over the same
    // side of the dunes whichever way the storm is heading.
    const sunX = Math.cos(state[39]*Math.PI*2) * (direction < 0 ? -1 : 1);
    ctx.save();
    if (direction < 0) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      panX = -panX;
    }
    // Never queue an animation backlog. New views and the first frozen frame
    // are rendered immediately, discarding any old image still in flight.
    const frozen = reducedMotion || phase==='paused' || dialogs.some(d=>d.open);
    const changed = lastSeed !== state[24] || lastWidth !== w || lastHeight !== h || frozen !== lastFrozen;
    const update = Math.abs(t - lastCloudTime) >= 1/32 || lastX !== panX || lastY !== panY ||
      (lastCloudTime===t && (lastSun !== sunX || lastDark !== darkness || lastStrength !== intensity));
    if (changed || (update && (!pending || frozen))) {
      const args = [w, h, wind, darkness, intensity, panX, panY, sunX];
      if (painter && !changed && !frozen) {
        pending = true;
        discard = false;
        painter.postMessage(args);
      } else {
        discard = pending;
        display(clouds(...args));
      }
      lastSeed = state[24];
      lastFrozen = frozen;
      lastCloudTime = t;
      lastSun = sunX;
      lastDark = darkness;
      lastStrength = intensity;
      lastWidth = w;
      lastHeight = h;
      lastX = panX;
      lastY = panY;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(fog, 0, 0, w, h);
    airborne(ctx,w,h,wind,panX,panY,intensity,darkness);
    const ink = sun.map((color,i) => {
      const rgb = color.map((ch,j) => Math.round(ch+(moon[i][j]-ch)*darkness));
      return 'rgb('+rgb.join(',')+')';
    });

    // Fast grit very close to the lens. Wrap the travel lanes at both
    // boundaries so a long camera pan never runs out of visible particles.
    const count = Math.min(grains.length, Math.ceil(w*h/385));
    for (let i = 0; i < count; i++) {
      const g = grains[i];
      const u = g.phase + (wind*g.speed + panX*.83)/(w+72);
      const x = Math.floor((u-Math.floor(u))*(w+72));
      const v = g.lane + (panY*.83 - (x-w/2-panX*.83)/g.step + Math.sin(t*3+g.phase*32)*5)/(h+12);
      const y = Math.floor((v-Math.floor(v))*(h+12))-10;
      ctx.fillStyle = ink[i%4];
      const opacity = g.opacity*intensity*(g.length>7 ? .65 : 1);
      for (let k = 0; k < g.length; k += g.step) {
        ctx.globalAlpha = opacity*(1-k/g.length);
        const n = Math.min(g.step,g.length-k);
        ctx.fillRect(x-k-n,y+k/g.step,n,i%31===0 ? 2 : 1);
      }
    }
    ctx.restore();
  }
  const flakes=Array.from({length:700},()=>({
    x:random(),y:random(),fall:12+random()*28,depth:.24+random()*.74,phase:random()*6.28
  }));
  function snow(canvas,seconds,reducedMotion,night,panX,panY) {
    const {width:w,height:h}=canvas, g=canvas.getContext('2d');
    const t=reducedMotion?0:seconds;
    g.clearRect(0,0,w,h);
    g.fillStyle='#f0f7fc';
    const wind=24*t+Math.sin(t*.83)*13+Math.sin(t*.47)*18;
    const count=Math.min(flakes.length,Math.ceil(w*h/975));
    for(let n=0;n<count;n++){
      const f=flakes[n],z=f.depth;
      const u=f.x+((wind+panX)*z+Math.sin(t+f.phase)*6)/w;
      const v=f.y+((t*f.fall+panY)*z+Math.cos(t*.7+f.phase)*5)/h;
      const size=z>.87?2:1;
      g.globalAlpha=(.16+z*.47)*(1-night*.46);
      g.fillRect(Math.floor((u-Math.floor(u))*w),Math.floor((v-Math.floor(v))*h),size,size);
    }
    g.globalAlpha=1;
  }
  return {draw,snow};
})();
