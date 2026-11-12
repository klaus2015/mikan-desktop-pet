/* Mikan -pixel rig for an orange tabby.
 * Art space: 90x90 viewBox, 1 unit = 1 art pixel, rendered at 4x.
 * Every part is authored in ABSOLUTE viewBox coordinates so that
 * clip-paths, rotation origins and stretch origins all share one frame.
 */
(function () {
  const PAL = {
    outline: '#3B2418',
    fur:     '#F2A25C',
    furDk:   '#DC833A',
    furLt:   '#FFC78E',
    stripe:  '#BC5F22',
    cream:   '#FFF2E0',
    creamDk: '#EFD9BC',
    nose:    '#EE8C8C',
    earIn:   '#F7B2A2',
    iris:    '#7CBF63',
    irisDk:  '#5E9E48',
    pupil:   '#2B2118',
    white:   '#FFFFFF',
    blush:   '#F49B8B',
    pink:    '#F7A0B4',
    bark:    '#8A5A38',
    barkDk:  '#6B4326',
    leaf:    '#6FA84B',
    leafDk:  '#568A39',
    leafLt:  '#8DC468',
    paper:   '#FFFFFF',
    paperLn: '#D8DEE6',
    key:     '#3A3F4A',
    keyTop:  '#59606E',
  };

  // ---------------------------------------------------------------- raster

  function merge(runs) {
    const out = [];
    const byKey = new Map();
    for (const r of runs) {
      const k = r.x + ':' + r.w;
      const prev = byKey.get(k);
      if (prev && prev.y + prev.h === r.y) prev.h += r.h;
      else {
        const nr = { x: r.x, y: r.y, w: r.w, h: r.h };
        out.push(nr);
        byKey.set(k, nr);
      }
    }
    return out.sort((a, b) => a.y - b.y || a.x - b.x);
  }

  function blob(cx, cy, rx, ry, n) {
    n = n || 2;
    const runs = [];
    const y0 = Math.round(cy - ry);
    const y1 = Math.round(cy + ry);
    for (let y = y0; y < y1; y++) {
      const t = Math.abs((y + 0.5 - cy) / ry);
      if (t > 1) continue;
      const w = rx * Math.pow(1 - Math.pow(t, n), 1 / n);
      const x0 = Math.round(cx - w);
      const x1 = Math.round(cx + w);
      if (x1 > x0) runs.push({ x: x0, y: y, w: x1 - x0, h: 1 });
    }
    return merge(runs);
  }

  function seatBlob(cx, cy, rx, ry, n, floor) {
    return blob(cx, cy, rx, ry, n).filter((r) => r.y < floor);
  }

  // Upward-pointing triangle: narrow at the top, full width at the base.
  function tri(xCenter, yTop, w, h) {
    const runs = [];
    for (let i = 0; i < h; i++) {
      const ww = Math.max(1, Math.round((w * (i + 1)) / h));
      runs.push({ x: Math.round(xCenter - ww / 2), y: yTop + i, w: ww, h: 1 });
    }
    return merge(runs);
  }

  function pathFrom(runs) {
    let d = '';
    for (const r of runs) d += `M${r.x} ${r.y}h${r.w}v${r.h}h${-r.w}Z`;
    return d;
  }

  function toSvg(runs, fill, opacity) {
    let s = '';
    const op = opacity === undefined ? '' : ` opacity="${opacity}"`;
    for (const r of runs) {
      s += `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${fill}"${op}/>`;
    }
    return s;
  }

  function dilate(runs, pad) {
    if (pad <= 0) return runs;
    const set = new Set();
    for (const r of runs) {
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) set.add(x + ',' + y);
      }
    }
    const grown = new Set();
    for (const k of set) {
      const p = k.split(',');
      const x = +p[0];
      const y = +p[1];
      for (let dy = -pad; dy <= pad; dy++) {
        for (let dx = -pad; dx <= pad; dx++) {
          if (dx * dx + dy * dy <= pad * pad + pad) grown.add(x + dx + ',' + (y + dy));
        }
      }
    }
    const rows = new Map();
    for (const k of grown) {
      const p = k.split(',');
      const y = +p[1];
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push(+p[0]);
    }
    const out = [];
    for (const [y, xs] of rows) {
      xs.sort((a, b) => a - b);
      let start = xs[0];
      let prev = xs[0];
      for (let i = 1; i <= xs.length; i++) {
        const cur = xs[i];
        if (cur !== prev + 1) {
          out.push({ x: start, y: y, w: prev - start + 1, h: 1 });
          start = cur;
        }
        prev = cur;
      }
    }
    return merge(out);
  }

  // ---------------------------------------------------------------- geometry

  const G = {
    cx: 45,
    ground: 79,
    bodyY: -19,
    bodyRx: 16.5,
    bodyRy: 13,
    headY: -44,
    headRx: 14.5,
    headRy: 13,
    pawX: 7.5,
    pawY: -2.5,
    haunchX: 13,
    haunchY: -5,
    tailX: 9,
    tailY: -9,
  };

  const BODY = { x: G.cx, y: G.ground + G.bodyY };
  const HEAD = { x: G.cx, y: G.ground + G.headY };

  // The rig is authored full size, then uniformly scaled about the ground
  // point. That buys headroom above the cat for the tree and for hops
  // without re-authoring every pixel.
  const BASE_SCALE = 0.72;
  const HEAD_SCREEN = { x: G.cx, y: G.ground + (HEAD.y - G.ground) * BASE_SCALE };

  // ---------------------------------------------------------------- pieces

  function buildBody() {
    const sil = seatBlob(BODY.x, BODY.y, G.bodyRx, G.bodyRy, 2.4, G.ground - 2.5);
    let s = toSvg(dilate(sil, 1), PAL.outline);
    s += toSvg(sil, PAL.fur);
    s += `<g clip-path="url(#clip-body)">`;
    s += `<rect x="${BODY.x + 3}" y="${BODY.y - 12}" width="13" height="26" fill="${PAL.furDk}" opacity="0.42"/>`;
    s += toSvg(blob(BODY.x, BODY.y + 3.5, 8, 9.5, 2.6), PAL.cream);
    for (let i = 0; i < 3; i++) {
      const y = BODY.y - 7 + i * 6;
      s += `<rect x="${BODY.x - 13}" y="${y}" width="5" height="2" fill="${PAL.stripe}"/>`;
      s += `<rect x="${BODY.x - 12}" y="${y + 2}" width="4" height="1" fill="${PAL.stripe}"/>`;
      s += `<rect x="${BODY.x + 8}" y="${y}" width="5" height="2" fill="${PAL.stripe}"/>`;
      s += `<rect x="${BODY.x + 8}" y="${y + 2}" width="4" height="1" fill="${PAL.stripe}"/>`;
    }
    s += `</g>`;
    return { svg: s, sil };
  }

  function buildHaunch(side) {
    const cx = BODY.x + side * G.haunchX;
    const cy = G.ground + G.haunchY;
    const sil = seatBlob(cx, cy, 7, 8, 2.2, G.ground);
    const id = side < 0 ? 'L' : 'R';
    let s = `<g clip-path="url(#clip-body)">`;
    s += toSvg(sil, PAL.furDk);
    s += toSvg(blob(cx, cy + 1.5, 4.8, 5, 2.4), PAL.fur);
    s += `</g>`;
    s += `<rect x="${cx - 3}" y="${cy + 5}" width="2" height="1" fill="${PAL.outline}" opacity="0.35"/>`;
    s += `<rect x="${cx + 1}" y="${cy + 5}" width="2" height="1" fill="${PAL.outline}" opacity="0.35"/>`;
    return { svg: s, sil };
  }

  function buildPaw(side) {
    const cx = BODY.x + side * G.pawX;
    const cy = BODY.y + 11.5;
    const sil = seatBlob(cx, cy, 4.6, 5.6, 3, G.ground);
    const id = side < 0 ? 'L' : 'R';
    let s = `<g clip-path="url(#clip-body)">`;
    s += toSvg(dilate(sil, 1), PAL.furDk);
    s += toSvg(sil, PAL.cream);
    s += toSvg(seatBlob(cx, cy + 1.4, 3.2, 3.2, 2.6, G.ground), PAL.white);
    s += `</g>`;
    s += `<rect x="${cx - 1}" y="${cy + 2.6}" width="1" height="1" fill="${PAL.furDk}" opacity="0.55"/>`;
    s += `<rect x="${cx + 1}" y="${cy + 2.6}" width="1" height="1" fill="${PAL.furDk}" opacity="0.55"/>`;
    return { svg: s, sil };
  }

  function buildEar(side) {
    const cx = HEAD.x + side * 9;
    const yTop = HEAD.y - 21;
    let s = '';
    const outer = tri(cx, yTop, 11, 12);
    s += toSvg(dilate(outer, 1), PAL.outline);
    s += toSvg(outer, PAL.fur);
    s += toSvg(tri(cx, yTop + 4, 6, 8), PAL.earIn);
    s += toSvg(tri(cx, yTop + 8, 3, 4), PAL.furDk);
    return s;
  }

  function buildHead() {
    const sil = blob(HEAD.x, HEAD.y, G.headRx, G.headRy, 2.7);
    let s = toSvg(dilate(sil, 1), PAL.outline);
    s += toSvg(sil, PAL.fur);
    s += `<g clip-path="url(#clip-head)">`;
    s += `<rect x="${HEAD.x - 13}" y="${HEAD.y - 13}" width="26" height="4" fill="${PAL.furLt}" opacity="0.5"/>`;
    s += `<rect x="${HEAD.x + 8}" y="${HEAD.y - 6}" width="7" height="18" fill="${PAL.furDk}" opacity="0.38"/>`;
    // tabby M
    s += `<rect x="${HEAD.x - 6}" y="${HEAD.y - 12}" width="2" height="5" fill="${PAL.stripe}"/>`;
    s += `<rect x="${HEAD.x - 1}" y="${HEAD.y - 13}" width="2" height="6" fill="${PAL.stripe}"/>`;
    s += `<rect x="${HEAD.x + 4}" y="${HEAD.y - 12}" width="2" height="5" fill="${PAL.stripe}"/>`;
    s += `<rect x="${HEAD.x - 10}" y="${HEAD.y - 9}" width="3" height="2" fill="${PAL.stripe}"/>`;
    s += `<rect x="${HEAD.x + 7}" y="${HEAD.y - 9}" width="3" height="2" fill="${PAL.stripe}"/>`;
    // cheeks
    s += `<rect x="${HEAD.x - 12}" y="${HEAD.y + 1}" width="4" height="2" fill="${PAL.stripe}"/>`;
    s += `<rect x="${HEAD.x - 11}" y="${HEAD.y + 4}" width="3" height="1" fill="${PAL.stripe}"/>`;
    s += `<rect x="${HEAD.x + 8}" y="${HEAD.y + 1}" width="4" height="2" fill="${PAL.stripe}"/>`;
    s += `<rect x="${HEAD.x + 8}" y="${HEAD.y + 4}" width="3" height="1" fill="${PAL.stripe}"/>`;
    // muzzle
    s += toSvg(blob(HEAD.x, HEAD.y + 6, 7.6, 4.8, 2.8), PAL.cream);
    s += `</g>`;
    // nose + mouth outside the clip so nothing clips them
    s += `<rect x="${HEAD.x - 1}" y="${HEAD.y + 3}" width="3" height="2" fill="${PAL.nose}"/>`;
    s += `<rect x="${HEAD.x - 1}" y="${HEAD.y + 5}" width="1" height="1" fill="${PAL.outline}" opacity="0.7"/>`;
    s += `<rect x="${HEAD.x + 1}" y="${HEAD.y + 5}" width="1" height="1" fill="${PAL.outline}" opacity="0.7"/>`;
    s += `<rect x="${HEAD.x - 2}" y="${HEAD.y + 6}" width="1" height="1" fill="${PAL.outline}" opacity="0.5"/>`;
    s += `<rect x="${HEAD.x + 2}" y="${HEAD.y + 6}" width="1" height="1" fill="${PAL.outline}" opacity="0.5"/>`;
    for (let i = 0; i < 3; i++) {
      const y = HEAD.y + 4 + i * 2;
      const len = 5 - i;
      s += `<rect x="${HEAD.x - 8 - len}" y="${y}" width="${len}" height="1" fill="${PAL.outline}" opacity="0.45"/>`;
      s += `<rect x="${HEAD.x + 8}" y="${y}" width="${len}" height="1" fill="${PAL.outline}" opacity="0.45"/>`;
    }
    // soft outline on top of everything
    s += `<path d="${pathFrom(dilate(sil, 1))}" fill="none" stroke="${PAL.outline}" stroke-width="0" opacity="0"/>`;
    return { svg: s, sil };
  }

  function buildFace() {
    let s = '';
    for (const side of [-1, 1]) {
      const id = side < 0 ? 'L' : 'R';
      const ex = Math.round(HEAD.x + side * 6);
      const ey = Math.round(HEAD.y - 2.5);
      s += `<g id="eye${id}" class="eye">`;
      s += toSvg(blob(ex, ey, 2.9, 3.4, 2.1), PAL.pupil);
      s += `<g id="pupil${id}">`;
      s += toSvg(blob(ex, ey + 0.3, 2.3, 2.9, 2.1), PAL.iris);
      s += toSvg(blob(ex, ey + 0.5, 1.3, 2.2, 2), PAL.irisDk);
      s += `</g>`;
      s += `<rect x="${ex - 2}" y="${ey - 2}" width="1" height="1" fill="${PAL.white}"/>`;
      s += `</g>`;
      s += `<g id="eye${id}Shut" opacity="0">`;
      s += `<rect x="${ex - 3}" y="${ey}" width="6" height="1" fill="${PAL.pupil}"/>`;
      s += `<rect x="${ex - 2}" y="${ey + 1}" width="4" height="1" fill="${PAL.pupil}"/>`;
      s += `</g>`;
      s += `<g id="blush${id}" opacity="0">`;
      s += toSvg(blob(HEAD.x + side * 9.8, HEAD.y + 5, 2.7, 1.4, 2), PAL.blush);
      s += `</g>`;
    }
    return s;
  }

  const TAIL_SEGMENTS = 13;

  function buildTail() {
    let s = '';
    for (let i = 0; i < TAIL_SEGMENTS; i++) {
      const core = i === TAIL_SEGMENTS - 1 ? PAL.cream : i % 3 === 2 ? PAL.stripe : PAL.fur;
      s += `<g id="tailSeg${i}">`;
      s += `<rect x="-3" y="-3" width="6" height="6" fill="${PAL.outline}"/>`;
      s += `<rect x="-2" y="-2" width="4" height="4" fill="${core}"/>`;
      s += `</g>`;
    }
    return s;
  }

  // ---------------------------------------------------------------- assemble

  function build(scene, defs) {
    const body = buildBody();
    const hl = buildHaunch(-1);
    const hr = buildHaunch(1);
    const pl = buildPaw(-1);
    const pr = buildPaw(1);
    const head = buildHead();

    const clips = [`<clipPath id="clip-body"><path d="${pathFrom(body.sil)}"/></clipPath>`,
      `<clipPath id="clip-head"><path d="${pathFrom(head.sil)}"/></clipPath>`,
      `<clipPath id="clip-haunchL"><path d="${pathFrom(hl.sil)}"/></clipPath>`,
      `<clipPath id="clip-haunchR"><path d="${pathFrom(hr.sil)}"/></clipPath>`,
      `<clipPath id="clip-pawL"><path d="${pathFrom(pl.sil)}"/></clipPath>`,
      `<clipPath id="clip-pawR"><path d="${pathFrom(pr.sil)}"/></clipPath>`].join('');
    defs.innerHTML = clips;

    scene.innerHTML = `
      <g id="tailG">${buildTail()}</g>
      <g id="bodyW">
        <g id="haunchL">${hl.svg}</g>
        <g id="haunchR">${hr.svg}</g>
        <g id="bodyG">${body.svg}</g>
        <g id="pawL">${pl.svg}</g>
        <g id="pawR">${pr.svg}</g>
      </g>
      <g id="headW">
        <g id="earL">${buildEar(-1)}</g>
        <g id="earR">${buildEar(1)}</g>
        <g id="headG">${head.svg}</g>
        <g id="faceG">${buildFace()}</g>
      </g>
    `;
  }

  window.MikanArtPixel = {
    PIXEL: true,
    PAL,
    G,
    BODY,
    HEAD,
    BASE_SCALE,
    HEAD_SCREEN,
    TAIL_SEGMENTS,
    build,
    blob,
    dilate,
    toSvg,
    merge,
    tri,
    pathFrom,
  };
})();
