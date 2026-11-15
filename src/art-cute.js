/* Mikan 闂?reference-matched chibi rig.
 *
 * Proportions are taken from measurements of shots/image_*.png, normalized by
 * the cat's total height H (ear tip to ground):
 *
 *   head width   0.64 H        head height  0.42 H
 *   eye centres  0.76 down the head           eye separation 0.21 H
 *   eye (iris)   0.12 H tall                  muzzle top flush with eye bottom
 *   body width   0.63 H at the hips
 *
 * So: a big striped dome of a head with a small face low on it, a pear body,
 * and a thick banded tail with a cream tip.
 */
(function () {
  const BASE_PAL = {
    outline: '#D9803A',
    outlineDk: '#C4702C',
    fur:     '#F5A34C',
    furDk:   '#E8913C',
    furLt:   '#FBC079',
    stripe:  '#D07C2E',
    stripeDk:'#C4702C',
    cream:   '#FDF4E8',
    creamDk: '#EFDCC6',
    tan:     '#F0D6BC',
    nose:    '#F08C8C',
    mouth:   '#5A2E22',
    tongue:  '#EF7E7E',
    earIn:   '#F7B3B3',
    white:   '#FFFFFF',
    blush:   '#F9A08E',
    pad:     '#F6C9C4',
    pink:    '#F7A0B4',
    bark:    '#A87850',
    barkDk:  '#86593A',
    leaf:    '#7FBD5C',
    leafDk:  '#5F9B43',
    leafLt:  '#A3D67F',
    paper:   '#FFFFFF',
    paperLn: '#DCE3EC',
    key:     '#3A3F4A',
    keyTop:  '#59606E',
    zzz:     '#9AA9C0',
    // accent = the "point" colour on colour-pointed breeds (mask, ears, tail)
    accent:  '#D07C2E',
    accentDk:'#C4702C',
  };

  /* Breeds share one skeleton 闂?they differ only in palette, silhouette and
   * in how the coat is patterned. `pattern: 'stripes'` draws tabby bars;
   * `'points'` draws a colour mask on the head plus dark ears and tail. */
  const BREEDS = {
    tabby: {
      pattern: 'stripes',
      fluff: false,
      eye: 'amber',
      geo: 'smooth',
    },
    ragdoll: {
      pattern: 'points',
      fluff: true,
      eye: 'gold',
      geo: 'fluff',
      pal: {
        outline:  '#8A6248',
        outlineDk:'#6E4A32',
        fur:      '#FDF3E7',   // cream coat, sampled from the reference
        furDk:    '#EFE1CE',
        furLt:    '#FFFCF7',
        cream:    '#FFFFFF',
        // the reference's chest is a warm cream, not white: a pure-white belly
        // ellipse reads as a pasted-on highlight
        creamWarm: '#FCF0E4',
        creamDk:  '#F3E9DC',
        tan:      '#EADCCB',
        accent:   '#C89C78',   // the tan-brown points
        accentDk: '#AF8560',
        earEdge:  '#78543C',   // reference ears: dark edge, pink centre
        stripe:   '#C89C78',
        stripeDk: '#AF8560',
        nose:     '#F09A9A',
        earIn:    '#F0B4AC',
        mouth:    '#4A2A22',
        blush:    '#F7A9A0',
      },
    },
  };

  const EYES = {
    amber:  { iris: '#F3B540', irisShade: '#DA8D2A', pupil: '#241812' },
    copper: { iris: '#D98B45', irisShade: '#B06420', pupil: '#241812' },
    green:  { iris: '#9BC46B', irisShade: '#6E9E48', pupil: '#241812' },
    gold:   { iris: '#E0A850', irisShade: '#BE8636', pupil: '#2A1A12' },
    bean:   { iris: '#241812', irisShade: '#241812', pupil: '#241812' },
  };

  const params = new URLSearchParams(location.search);
  let BREED, PATTERN, FLUFF, PAL, EYE, BEAN, GEO_CUR;

  /** Re-resolve every breed-dependent constant. Safe to call at runtime: the
   *  next build() call repaints with the new coat. */
  function configure(breedName) {
    BREED = BREEDS[breedName] || BREEDS.tabby;
    PATTERN = BREED.pattern;
    FLUFF = !!BREED.fluff;
    PAL = Object.assign({}, BASE_PAL, BREED.pal || {});
    EYE = EYES[params.get('eyes')] || EYES[BREED.eye] || EYES.amber;
    BEAN = EYE === EYES.bean;
    GEO_CUR = GEO[BREED.geo || 'smooth'] || GEO.smooth;
    HEAD_RX = GEO_CUR.headRX;
    HEAD_RY = GEO_CUR.headRY;
    HEAD_K = GEO_CUR.headK;
    HEAD_KB = GEO_CUR.headKB;
    TAIL_OFFSET = 30 + (GEO_CUR.tailAngleOff || 0);
    TAIL_CURVE_CUR = GEO_CUR.tailCurve || [-0.28, -0.34];
    TAIL_LEN_CUR = GEO_CUR.tailLen || 10.5;
    TAIL_Y_OFF = GEO_CUR.tailYOff || 0;
    TAIL_X_OFF = GEO_CUR.tailXOff || 0;
    checkFrozenGEO();
  }

  /* Mikan's geometry is the approved design and is not supposed to change.
   * Twice now a sweep aimed at the ragdoll used a regex with no breed anchor and
   * rewrote the smooth line too 闂?the second time it moved Mikan's eyes 35px up
   * onto the forehead stripes and nobody noticed for five rounds. This complains
   * loudly if anything drifts, so a bad bulk edit is caught the moment the art
   * is built rather than in a screenshot a week later.
   *
   * If a change to Mikan is genuinely intended, edit APPROVED_MIKAN and the
   * blocking comment above GEO together. */
  const APPROVED_MIKAN = {
    headRX: 21.0, eyeDX: 6.8, eyeDY: -1.0, headRY: 17.5, headK: 0.60, headKB: 0.66,
    sh: 9.4, hip: 15.4, top: 52.5, haunch: 13.0, haunchR: 6.6,
    haunchShadeX: 4.6, haunchShadeY: 4.3,
  };

  function checkFrozenGEO() {
    const drift = [];
    for (const k in APPROVED_MIKAN) {
      const want = APPROVED_MIKAN[k];
      const got = GEO.smooth[k];
      if (got === undefined ? want !== undefined : Math.abs(got - want) > 1e-9) {
        drift.push(`${k}: ${got} (approved ${want})`);
      }
    }
    for (const k in GEO.smooth) {
      if (!(k in APPROVED_MIKAN)) drift.push(`${k}: ${GEO.smooth[k]} (new key)`);
    }
    if (!drift.length) return;
    const msg = `[art] MIKAN GEOMETRY DRIFTED - ${drift.join(', ')}`;
    if (typeof console !== 'undefined' && console.error) console.error(msg);
    const api = typeof window !== 'undefined' && window.mikanAPI;
    if (api && api.reportArt) api.reportArt(msg);
    // Visible in the window too, so a screenshot carries the evidence.
    if (typeof document !== 'undefined' && document.body) {
      document.body.dataset.geoDrift = '1';
    }
    if (typeof console !== 'undefined' && console.error) console.error(msg);
    // Show it in the window too, so a screenshot carries the evidence.
    if (typeof document !== 'undefined' && document.body) {
      document.body.dataset.geoDrift = '1';
    }
  }

  /* Traced from the reference by tools/trace_body.py. Radius in art
   * units per 2 degrees about the body centre, 0 deg = +x, clockwise in
   * screen space (y is down). A hand-painted fur edge cannot be
   * reproduced by parameterised tufts, so where this is trustworthy the
   * body follows it verbatim. Regenerate rather than hand-edit. */
  /* Traced from the reference by tools/trace_head.py - crown and ear
   * region, radius in art units per 2 degrees about the head centre.
   * Regenerate rather than hand-edit. */
  const TRACED_HEAD = {
    cx: 45.00, cy: 38.50, from: 210, to: 330,
    r: [
    40.89, 41.81, 42.06, 42.31, 42.56, 42.56, 42.39, 41.64, 40.81, 39.72,
    38.39, 37.89, 37.47, 37.39, 37.39, 37.64, 37.80, 37.89, 39.05, 39.30,
    39.39, 39.47, 40.22, 40.47, 40.47, 40.31, 40.22, 40.22, 46.23, 46.23,
    45.48, 44.90, 44.14, 43.64, 43.23, 42.64, 42.31, 41.97, 41.81, 41.47,
    41.14, 40.97, 40.81, 40.64, 40.56, 40.56, 40.56, 40.56, 40.64, 40.97,
    41.14, 41.47, 41.64, 41.81, 42.31, 42.64, 43.23, 43.64, 44.14, 44.81,
    45.48, 46.06, 46.06, 41.56, 40.89, 39.55, 37.97, 35.63, 33.05, 31.71,
    29.87, 27.70, 27.62, 25.20, 24.62, 24.37, 23.70, 23.12, 23.03, 22.53,
    21.70, 21.70, 22.45, 22.95, 23.95, 24.12, 24.12, 24.03, 24.03, 25.12,
    25.12, 25.12, 25.20, 25.20, 24.95, 24.70, 24.62, 24.45, 24.45, 25.70,
    25.70, 25.45, 25.37, 25.37, 24.45, 24.03, 24.03, 24.03, 25.20, 25.37,
    25.45, 25.45, 26.54, 27.45, 28.54, 29.71, 30.96, 32.13, 32.96, 33.55,
    33.55, 33.05, 31.88, 30.29, 28.54, 27.12, 25.20, 24.03, 23.70, 23.62,
    23.62, 23.62, 23.70, 23.62, 23.62, 23.62, 23.62, 23.62, 23.53, 23.53,
    23.53, 23.62, 24.03, 25.28, 26.95, 28.54, 30.21, 31.88, 32.80, 32.80,
    32.46, 31.63, 30.54, 29.37, 28.29, 27.12, 26.04, 25.03, 25.03, 24.70,
    24.28, 24.20, 24.20, 23.20, 23.20, 23.62, 24.37, 24.37, 24.37, 24.87,
    24.87, 24.53, 24.53, 24.78, 24.95, 24.95, 24.95, 24.78, 25.03, 36.13,
    ],
  };

  const TRACED_BODY = {
    cx: 48.55, cy: 62.52, from: 45, to: 185,
    r: [
    27.54, 27.04, 26.45, 25.95, 25.87, 25.45, 25.03, 24.45, 23.78, 23.28,
    22.53, 21.61, 21.61, 21.61, 22.78, 23.03, 25.87, 25.87, 25.87, 24.95,
    24.20, 23.45, 22.61, 21.78, 21.36, 20.78, 20.36, 19.78, 19.36, 19.11,
    18.69, 18.36, 18.19, 17.94, 17.86, 17.61, 17.36, 17.19, 17.02, 16.86,
    16.77, 16.69, 16.61, 16.52, 16.52, 16.52, 16.52, 16.52, 16.61, 16.69,
    16.77, 16.86, 17.02, 17.19, 17.19, 17.61, 17.69, 17.94, 18.19, 18.53,
    19.11, 19.53, 19.94, 20.44, 20.95, 21.36, 22.03, 22.53, 23.12, 23.95,
    24.95, 25.79, 27.04, 28.04, 29.29, 30.71, 30.71, 30.71, 30.12, 30.04,
    30.04, 30.12, 29.96, 29.96, 29.62, 29.21, 29.12, 28.71, 28.54, 27.79,
    27.29, 27.29, 27.29, 27.20, 27.04, 26.87, 26.37, 26.37, 26.37, 26.37,
    26.54, 26.79, 26.79, 27.37, 27.70, 28.46, 28.87, 29.12, 33.96, 34.88,
    37.39, 38.72, 39.30, 40.06, 40.56, 42.81, 43.23, 43.48, 43.64, 45.23,
    46.40, 48.23, 51.65, 54.83, 54.99, 54.99, 54.99, 52.74, 50.32, 48.23,
    47.98, 47.90, 47.90, 47.73, 47.48, 47.48, 47.48, 48.23, 50.24, 52.16,
    53.41, 53.41, 53.41, 49.74, 44.90, 43.48, 41.97, 39.64, 39.55, 39.14,
    38.47, 36.88, 36.47, 35.80, 34.46, 32.46, 31.71, 30.79, 30.79, 30.79,
    37.80, 41.14, 42.48, 44.31, 44.31, 44.31, 43.48, 43.06, 42.23, 40.89,
    38.55, 33.71, 31.96, 30.79, 30.04, 29.29, 28.79, 28.21, 28.12, 28.04,
    ],
  };

  /* Smooth body contour defined by hand-placed control points
   * matched to the reference painting. Used when useRefContour is set. */
  const REF_BODY_D = "M45.00 16.00 C46.83 16.00 54.42 16.92 56.00 17.50 C57.58 18.08 62.92 21.88 64.00 23.00 C65.08 24.12 68.33 29.67 69.00 31.00 C69.67 32.33 71.67 37.67 72.00 39.00 C72.33 40.33 73.17 45.75 73.00 47.00 C72.83 48.25 70.08 52.83 70.00 54.00 C69.92 55.17 71.75 59.92 72.00 61.00 C72.25 62.08 73.33 66.00 73.00 67.00 C72.67 68.00 69.25 72.12 68.00 73.00 C66.75 73.88 59.92 77.00 58.00 77.50 C56.08 78.00 47.17 79.00 45.00 79.00 C42.83 79.00 33.92 78.00 32.00 77.50 C30.08 77.00 23.25 73.88 22.00 73.00 C20.75 72.12 17.33 68.00 17.00 67.00 C16.67 66.00 17.75 62.08 18.00 61.00 C18.25 59.92 20.08 55.17 20.00 54.00 C19.92 52.83 17.17 48.25 17.00 47.00 C16.83 45.75 17.67 40.33 18.00 39.00 C18.33 37.67 20.33 32.33 21.00 31.00 C21.67 29.67 24.92 24.12 26.00 23.00 C27.08 21.88 32.42 18.08 34.00 17.50 C35.58 16.92 43.17 16.00 45.00 16.00 Z";
  const REF_BODY_SAMPLES = [[45.00, 16.00], [45.93, 16.04], [47.27, 16.15], [48.87, 16.32], [50.59, 16.53], [52.31, 16.77], [53.87, 17.02], [55.15, 17.27], [56.00, 17.50], [56.75, 17.86], [57.76, 18.45], [58.94, 19.20], [60.19, 20.05], [61.41, 20.92], [62.52, 21.75], [63.41, 22.47], [64.00, 23.00], [64.50, 23.61], [65.14, 24.54], [65.88, 25.67], [66.65, 26.92], [67.41, 28.18], [68.09, 29.35], [68.64, 30.32], [69.00, 31.00], [69.31, 31.67], [69.70, 32.62], [70.16, 33.77], [70.63, 35.00], [71.08, 36.23], [71.49, 37.38], [71.80, 38.33], [72.00, 39.00], [72.14, 39.67], [72.32, 40.64], [72.51, 41.79], [72.69, 43.03], [72.85, 44.27], [72.96, 45.41], [73.02, 46.35], [73.00, 47.00], [72.83, 47.61], [72.47, 48.46], [72.00, 49.46], [71.47, 50.53], [70.94, 51.60], [70.48, 52.59], [70.14, 53.41], [70.00, 54.00], [70.05, 54.59], [70.24, 55.44], [70.53, 56.44], [70.88, 57.53], [71.24, 58.62], [71.57, 59.62], [71.84, 60.44], [72.00, 61.00], [72.13, 61.53], [72.31, 62.25], [72.51, 63.11], [72.72, 64.03], [72.89, 64.95], [73.02, 65.79], [73.06, 66.50], [73.00, 67.00], [72.74, 67.51], [72.26, 68.24], [71.60, 69.11], [70.84, 70.05], [70.04, 70.98], [69.26, 71.83], [68.56, 72.53], [68.00, 73.00], [67.29, 73.43], [66.18, 74.00], [64.79, 74.68], [63.25, 75.39], [61.68, 76.09], [60.20, 76.71], [58.93, 77.20], [58.00, 77.50], [56.98, 77.71], [55.46, 77.95], [53.62, 78.19], [51.59, 78.44], [49.56, 78.66], [47.68, 78.84], [46.10, 78.96], [45.00, 79.00], [43.90, 78.96], [42.32, 78.84], [40.44, 78.66], [38.41, 78.44], [36.38, 78.19], [34.54, 77.95], [33.02, 77.71], [32.00, 77.50], [31.07, 77.20], [29.80, 76.71], [28.32, 76.09], [26.75, 75.39], [25.21, 74.68], [23.82, 74.00], [22.71, 73.43], [22.00, 73.00], [21.44, 72.53], [20.74, 71.83], [19.96, 70.98], [19.16, 70.05], [18.40, 69.11], [17.74, 68.24], [17.26, 67.51], [17.00, 67.00], [16.94, 66.50], [16.98, 65.79], [17.11, 64.95], [17.28, 64.03], [17.49, 63.11], [17.69, 62.25], [17.87, 61.53], [18.00, 61.00], [18.16, 60.44], [18.43, 59.62], [18.76, 58.62], [19.12, 57.53], [19.47, 56.44], [19.76, 55.44], [19.95, 54.59], [20.00, 54.00], [19.86, 53.41], [19.52, 52.59], [19.06, 51.60], [18.53, 50.53], [18.00, 49.46], [17.53, 48.46], [17.17, 47.61], [17.00, 47.00], [16.98, 46.35], [17.04, 45.41], [17.15, 44.27], [17.31, 43.03], [17.49, 41.79], [17.68, 40.64], [17.86, 39.67], [18.00, 39.00], [18.20, 38.33], [18.51, 37.38], [18.92, 36.23], [19.37, 35.00], [19.84, 33.77], [20.29, 32.62], [20.69, 31.67], [21.00, 31.00], [21.36, 30.32], [21.91, 29.35], [22.59, 28.18], [23.35, 26.92], [24.12, 25.67], [24.86, 24.54], [25.50, 23.61], [26.00, 23.00], [26.59, 22.47], [27.48, 21.75], [28.59, 20.92], [29.81, 20.05], [31.06, 19.20], [32.24, 18.45], [33.25, 17.86], [34.00, 17.50], [34.85, 17.27], [36.13, 17.02], [37.69, 16.77], [39.41, 16.53], [41.13, 16.32], [42.73, 16.15], [44.07, 16.04], [45.00, 16.00]];

  function tracedRadius(tr, deg) {
    const f = (((deg - 0) % 360) + 360) % 360;
    const x = (f / 360) * tr.r.length;
    const i0 = Math.floor(x) % tr.r.length;
    const i1 = (i0 + 1) % tr.r.length;
    const u = x - Math.floor(x);
    return tr.r[i0] * (1 - u) + tr.r[i1] * u;
  }

  // ---------------------------------------------------------------- geometry

  const G = {
    cx: 45,
    ground: 79,
    bodyY: -11,
    headY: -40.5,      // head centre (45, 38.5)
    pawX: 5.8,
    pawY: -2.4,
    tailX: 10.0,
    tailY: -11.0,
  };

  /* Per-breed silhouette. `smooth` is byte-for-byte the original tabby
   * geometry; `fluff` is the long-haired variant. Anything that derives from
   * the head curve (ear anchors, cheek fringe) follows automatically, but the
   * hand-placed stripes/mask/muzzle are authored against HEAD_RX/HEAD_RY and
   * were retuned for the fluffier head.
   *
   * ---- MIKAN (smooth) IS FROZEN ------------------------------------------
   * These numbers are the approved design. Do NOT retune them while working on
   * the ragdoll: the eye pair has already been dragged from eyeDY -1.0 to -6.8
   * twice by sweeps whose regex matched the whole GEO table instead of just the
   * fluff line, which pushed Mikan's eyes up onto the forehead stripes.
   *
   * APPROVED VALUES (asserted at startup, see checkFrozenGEO below):
   *   headRX 21.0   headRY 17.5   headK 0.60   headKB 0.66   eyeDX 6.8
   *   eyeDY -1.0    sh 9.4        hip 15.4     top 52.5      haunch 13.0
   *   haunchR 6.6   haunchShadeX 4.6           haunchShadeY 4.3
   *
   * When editing the fluff line, anchor the pattern to it, e.g.
   *   -replace '(fluff:\s*\{[^}]*?)eyeDY: -?[0-9.]+', '$1eyeDY: -6.7'
   * never a bare 'eyeDY: -?[0-9.]+'.
   * -----------------------------------------------------------------------*/
  const GEO = {
    smooth: { headRX: 21.0, eyeDX: 6.8, eyeDY: -1.0, headRY: 17.5, headK: 0.60, headKB: 0.66,
              sh: 9.4, hip: 15.4, top: 52.5, haunch: 13.0, haunchR: 6.6,
              haunchShadeX: 4.6, haunchShadeY: 4.3 },
    fluff:  { headRX: 24.5, pawX: 7.0, pawRX: 5.2, pawRY: 3.5, headRY: 22.5, eyeDX: 8.4, eyeDY: -4.6, headK: 0.62, headKB: 0.80,
              // Body profile traced from the reference (shots/image_468075105331563.png):
              // a full barrel, widest at the chest, waist slightly in, hips and
              // seated thighs bulging again, base flat 闂?NOT a pear. sh is the
              // shoulder half-width, waist/hip/baseHalf are the half-widths at
              // ~50%, ~75% and the very bottom of the body, all in art units.
              // Widths scaled x1.17 so the cat fills the frame like the reference
              // (the first pass came out too narrow: asp 0.84 vs the ref's 0.98).
              sh: 19.5, waist: 26.5, hip: 24.5, baseHalf: 19.0, top: 40.0, haunch: 19.5, haunchR: 8.6,
              haunchShadeX: 6.0, haunchShadeY: 5.4, bottomInset: 6.0, bellyLift: 1.0, muzzleDY: 5.5,
              earScale: 1.25, earWide: 0.15, earOuter: 11.0, tailAngleOff: -28,
              earBand: 1.0, eyelid: 0.9, furSmooth: 0, furWave: 0, tailTufts: 0, earTufts: 0, haunchFurAmp: 0, haunchFurCyc: 4, maskOp: 0.78, maskStrength: 1.1, tailYOff: 2.0, tailXOff: 5.0, earSkirtFlare: 3.2, earPatchW: 5.5, earPatchH: 13, furTex: 0, bodyFurAmp: 2.5, bodyFurCycles: 18, bodyFurPhase: 0, tuftDroop: 0.15, tuftRise: 0.40, tuftFall: 0.18, tuftVar: 0.0, maskSlant: 28, tracedBody: null, tracedHead: null, tailOverlap: 0, fringe: 0, bodyTex: 0.18,
              furAmp: 2.5, furCycles: 18, tailLen: 12.0, tailCurve: [-0.42, -0.18], outlineW: 1.0, tailR0: 4.2, tailTaper: 1.2, tailRoot: 0.55, tailWaist: 0.0, tailWaistAt: 0.20, tailTipAt: 0.72, tailTipRag: 1.0, tailTipTeeth: 4, tailRimFrom: 0.30, tailRim: 0.35, tailSegs: 20 },
  };

  const BODY = { x: G.cx, y: G.ground + G.bodyY };
  const HEAD = { x: G.cx, y: G.ground + G.headY };
  let HEAD_RX = 21.0;
  let HEAD_RY = 17.5;
  let HEAD_K = 0.60;
  let HEAD_KB = 0.66;
  const EYE_POS = { dx: 6.8, y: HEAD.y - 1.0, gaze: 0.8 };
  let TAIL_OFFSET = 30;
  let TAIL_CURVE_CUR = [-0.28, -0.34];
  let TAIL_LEN_CUR = 10.5;
  let TAIL_Y_OFF = 0;
  let TAIL_X_OFF = 0;
  const BASE_SCALE = 0.72;
  const HEAD_SCREEN = { x: G.cx, y: G.ground + (HEAD.y - G.ground) * BASE_SCALE };

  // resolve the breed now that GEO and the mutable head dimensions exist
  configure(params.get('breed') || 'tabby');

  // ---------------------------------------------------------------- helpers

  const n = (v) => (Math.round(v * 100) / 100).toString();
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function squircle(cx, cy, rx, ry, k, kb) {
    if (kb === undefined) kb = k;
    const T = `${n(cx)} ${n(cy - ry)}`;
    const R = `${n(cx + rx)} ${n(cy)}`;
    const B = `${n(cx)} ${n(cy + ry)}`;
    const L = `${n(cx - rx)} ${n(cy)}`;
    return (
      `M${T} C${n(cx + rx * k)} ${n(cy - ry)} ${n(cx + rx)} ${n(cy - ry * k)} ${R} ` +
      `C${n(cx + rx)} ${n(cy + ry * kb)} ${n(cx + rx * kb)} ${n(cy + ry)} ${B} ` +
      `C${n(cx - rx * kb)} ${n(cy + ry)} ${n(cx - rx)} ${n(cy + ry * kb)} ${L} ` +
      `C${n(cx - rx)} ${n(cy - ry * k)} ${n(cx - rx * k)} ${n(cy - ry)} ${T}Z`
    );
  }

  /* Sample the torso's cubic chain so the fur outline can follow the real
   * silhouette instead of an ellipse that only roughly fits it. */
  function bodySamples(per) {
    const x = G.cx;
    const sh = GEO_CUR.sh;
    const hip = GEO_CUR.hip;
    const top = GEO_CUR.top;
    const ground = 79;
    const bIn = GEO_CUR.bottomInset === undefined ? 7.2 : GEO_CUR.bottomInset;
    const lift = GEO_CUR.bellyLift === undefined ? 0 : GEO_CUR.bellyLift;
    const inner = hip - bIn;
    const segs = [
      [[x - sh, top + 6], [x - sh, top + 1], [x - sh + 3, top], [x, top]],
      [[x, top], [x + sh - 3, top], [x + sh, top + 1], [x + sh, top + 6]],
      [[x + sh, top + 6], [x + sh + 4, top + 14], [x + hip + 2, top + 20], [x + hip, ground - 8]],
      [[x + hip, ground - 8], [x + hip, ground - 2], [x + hip - 5, ground], [x + hip - bIn, ground]],
      // belly arc between the paws (matches bodyPath's Q, otherwise the fluffy
      // silhouette keeps a ruler-straight underside)
      [[x + inner, ground], [x + inner * 0.42, ground - lift], [x - inner * 0.42, ground - lift], [x - inner, ground]],
      [[x - hip + bIn, ground], [x - hip + 5, ground], [x - hip, ground - 2], [x - hip, ground - 8]],
      [[x - hip, ground - 8], [x - hip - 2, top + 20], [x - sh - 4, top + 14], [x - sh, top + 6]],
    ];
    const out = [];
    for (const [p0, p1, p2, p3] of segs) {
      for (let i = 0; i < per; i++) {
        const t = i / per;
        const u = 1 - t;
        out.push([
          u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
          u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
        ]);
      }
    }
    return out;
  }

  function ellipseSamples(cx, cy, rx, ry, per) {
    const out = [];
    for (let i = 0; i < per; i++) {
      const a = (i / per) * Math.PI * 2;
      out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
    }
    return out;
  }


  /* Sample the very same cubic squircle() draws, so a fur outline can be built
   * on top of it without drifting away from the geometry the ears and the
   * clips are anchored to. */
  function squircleSamples(cx, cy, rx, ry, k, kb, per) {
    const T = [cx, cy - ry];
    const R = [cx + rx, cy];
    const B = [cx, cy + ry];
    const L = [cx - rx, cy];
    const segs = [
      [T, [cx + rx * k, cy - ry], [cx + rx, cy - ry * k], R],
      [R, [cx + rx, cy + ry * kb], [cx + rx * kb, cy + ry], B],
      [B, [cx - rx * kb, cy + ry], [cx - rx, cy + ry * kb], L],
      [L, [cx - rx, cy - ry * k], [cx - rx * k, cy - ry], T],
    ];
    const out = [];
    for (const [p0, p1, p2, p3] of segs) {
      for (let i = 0; i < per; i++) {
        const t = i / per;
        const u = 1 - t;
        out.push([
          u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
          u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
        ]);
      }
    }
    return out;
  }

  /* Silhouette fur: DISCRETE TUFTS, not a sine ripple.
   *
   * An even-amplitude ripple reads as a crinkled/folded edge, which is what the
   * previous version looked like. Real long fur is a row of pointed clumps with
   * smooth valleys between them, and the clumps differ in size. So each tuft is
   * drawn as: valley on the base curve -> straight out to a point -> smooth
   * quadratic back down to the next valley.
   *
   * `cycles` is reused as the tuft count; `amp` is how far the points stick out.
   */
  /* Soft wave outline: a smooth radial ripple with no corners.
   *
   * The tuft version below makes pointed clumps, which is what the earlier
   * references asked for. This one is a plain sine pushed out from the base
   * curve, sampled densely enough that the polyline reads as a curve. Used when
   * GEO_CUR.furWave is on: half the height and twice the frequency of the tufts,
   * so the silhouette breathes instead of bristling. */
  function waveOutline(samples, cx, cy, rx, ry, amp, cycles, smoothBottom, phase) {
    const N = samples.length;
    const cyclesN = Math.max(6, cycles);
    const ph = phase || 0;
    const steps = Math.max(160, Math.round(cyclesN * 6));
    const out = [];
    for (let k = 0; k < steps; k++) {
      const u = k / steps;
      const idx = u * N;
      const i0 = Math.floor(idx) % N;
      const i1 = (i0 + 1) % N;
      const f = idx - Math.floor(idx);
      const bx = samples[i0][0] * (1 - f) + samples[i1][0] * f;
      const by = samples[i0][1] * (1 - f) + samples[i1][1] * f;
      const dx = bx - cx;
      const dy = by - cy;
      const len = Math.hypot(dx, dy) || 1;
      const below = clamp((by - cy) / ry, -1, 1) * 0.5 + 0.5;
      let w = 0.30 + 0.70 * below;
      if (smoothBottom && below > 0.72) w *= 1 - ((below - 0.72) / 0.28) * 0.9;
      const ripple = Math.sin(2 * Math.PI * (cyclesN * u + ph)) * amp * w;
      out.push([bx + (dx / len) * ripple, by + (dy / len) * ripple]);
    }
    let d = 'M' + n(out[0][0]) + ' ' + n(out[0][1]);
    for (let k = 1; k < out.length; k++) d += ' L' + n(out[k][0]) + ' ' + n(out[k][1]);
    return d + ' Z';
  }

  function furOutline(samples, cx, cy, rx, ry, amp, cycles, smoothBottom, phase, traced) {
    const N = samples.length;
    const TUFTS = Math.max(8, Math.round(cycles));
    const per = N / TUFTS;
    const ph = phase || 0;   // in tuft units: aligns the clumps with the reference

    const weightAt = (x, y) => {
      const below = clamp((y - cy) / ry, -1, 1) * 0.5 + 0.5;   // 0 top -> 1 bottom
      let w = 0.28 + 0.72 * below;
      // taper the ripple where the head meets the chest so no "collar" appears
      if (smoothBottom && below > 0.72) w *= 1 - (below - 0.72) / 0.28 * 0.85;
      return w;
    };

    // point on the base curve, pushed outward from the centre by `amount`
    const at = (idx, amount) => {
      const i = ((Math.round(idx) % N) + N) % N;
      const [x, y] = samples[i];
      const dx = x - cx;
      const dy = y - cy;
      const len = Math.hypot(dx, dy) || 1;
      return [x + (dx / len) * amount, y + (dy / len) * amount];
    };
    /* Traced outline: where the reference's own outline is available for this
     * angle, follow IT instead of the synthetic clump. A hand-painted fur edge
     * cannot be reproduced by parameterised sines, and 80% of the residual
     * pixel error lived exactly on these edges, so the traced radius wins
     * whenever it is trustworthy. Outside that arc the clump machinery runs as
     * before, and the two meet at a seam.
     */
    const atTraced = (idx) => {
      const tr = traced === undefined ? GEO_CUR.tracedBody : traced;
      if (!tr) return null;
      const i = ((Math.round(idx) % N) + N) % N;
      const [x, y] = samples[i];
      // The radius table was measured about the REFERENCE body centre, so both
      // the angle and the placed point have to use that centre, not the one the
      // base curve happens to be built around.
      const deg = ((Math.atan2(y - tr.cy, x - tr.cx) * 180) / Math.PI + 360) % 360;
      if (deg < tr.from || deg > tr.to) return null;
      const r = tracedRadius(tr, deg);
      return [tr.cx + Math.cos((deg * Math.PI) / 180) * r,
              tr.cy + Math.sin((deg * Math.PI) / 180) * r];
    };
    const weightOf = (idx) => {
      const i = ((Math.round(idx) % N) + N) % N;
      return weightAt(samples[i][0], samples[i][1]);
    };

    let d = '';
    const vary = GEO_CUR.tuftVar === undefined ? 0.55 : GEO_CUR.tuftVar;
    for (let k = 0; k < TUFTS; k++) {
      const i0 = (k + ph) * per;          // valley before the tuft
      const i1 = (k + ph + 0.5) * per;    // the point
      const i2 = (k + ph + 1) * per;      // valley after
      const j1 = Math.abs(Math.sin(k * 2.399 + 0.7));
      const j2 = Math.abs(Math.sin(k * 5.113 + 1.9));
      // `tuftVar` blends the original single-sine length pattern (0) toward a
      // two-sine one (1). The single sine is kept as the default because its
      // particular sequence of long and short clumps happens to line up with the
      // reference; replacing it outright measured 0.3% worse.
      const jitter = (1 - vary) * (0.62 + 0.55 * j1)
        + vary * (0.95 + 0.9 * ((0.55 * j1 + 0.45 * j2) - 0.5));
      const lift = amp * weightOf(i1) * Math.max(0.15, jitter);
      // The valleys cut INWARD. Pushing the points out alone swells the whole
      // silhouette (and the bounding box, which shrinks the cat); carving the
      // valleys in gives the same visual relief at the same mean radius, which
      // is how the reference's clumps overlap like shingles.
      const dip = lift * (GEO_CUR.tuftDroop === undefined ? 0.45 : GEO_CUR.tuftDroop);
      const v0 = at(i0, -dip);
      const tip = at(i1, lift);
      const v2 = at(i2, -dip);
      // Both sides of a clump are CURVED. A straight L up to the point plus a
      // curve back turns the silhouette into a sawblade; the reference's fur is
      // a row of overlapping teardrops with concave valleys.
      //
      // The two control points set how WIDE the clump is: `tuftRise` is how far
      // up the period the rising side starts bending (closer to 0.5 = steeper,
      // narrower strand) and `tuftFall` how soon after the point it comes back
      // down. The reference's clumps are thin and elongated, so both want to be
      // near the point rather than near the valleys.
      const riseF = GEO_CUR.tuftRise === undefined ? 0.34 : GEO_CUR.tuftRise;
      const fallF = GEO_CUR.tuftFall === undefined ? 0.30 : GEO_CUR.tuftFall;
      const tv0 = atTraced(i0);
      const tv2 = atTraced(i2);
      const tv1 = atTraced(i1);
      if (tv0 && tv1 && tv2) {
        // fully inside the traced arc: follow the reference exactly
        if (k === 0) d += `M${n(tv0[0])} ${n(tv0[1])} `;
        d += `L${n(tv1[0])} ${n(tv1[1])} `;
        d += `L${n(tv2[0])} ${n(tv2[1])} `;
        continue;
      }
      const rise = at(i0 + per * riseF, lift * 0.62);
      const sh = at(i1 + per * fallF, lift * 0.40);
      if (k === 0) d += `M${n(v0[0])} ${n(v0[1])} `;
      d += `Q${n(rise[0])} ${n(rise[1])} ${n(tip[0])} ${n(tip[1])} `;
      d += `Q${n(sh[0])} ${n(sh[1])} ${n(v2[0])} ${n(v2[1])} `;
    }
    return d + 'Z';
  }

  // Computed on demand: OUT cannot be a module-level const because configure()
  // runs before this point in the file, and reading it then throws (TDZ).
  function outAttr() {
    const w = GEO_CUR && GEO_CUR.outlineW !== undefined ? GEO_CUR.outlineW : 0.8;
    return `stroke="${PAL.outline}" stroke-width="${w}" stroke-linejoin="round" paint-order="stroke"`;
  }

  function path(d, fill, outlined, extra) {
    return `<path d="${d}" fill="${fill}" ${outlined ? outAttr() : ''} ${extra || ''}/>`;
  }

  function ellipse(cx, cy, rx, ry, fill, outlined, extra) {
    return `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}" ${outlined ? outAttr() : ''} ${extra || ''}/>`;
  }

  function stroke(d, color, w, extra) {
    return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra || ''}/>`;
  }

  // ---------------------------------------------------------------- pieces

  // Torso: a narrow pear. The width at the bottom comes from the two haunch
  // lobes, NOT from the torso itself (that is what the reference does).
  function bodyPath() {
    const bx = G.cx;
    const sh = GEO_CUR.sh;
    const hip = GEO_CUR.hip;
    const top = GEO_CUR.top;
    const ground = 79;
    const bIn = GEO_CUR.bottomInset === undefined ? 7.2 : GEO_CUR.bottomInset;
    return (
      `M${n(bx - sh)} ${n(top + 6)} ` +
      `C${n(bx - sh)} ${n(top + 1)} ${n(bx - sh + 3)} ${n(top)} ${n(bx)} ${n(top)} ` +
      `C${n(bx + sh - 3)} ${n(top)} ${n(bx + sh)} ${n(top + 1)} ${n(bx + sh)} ${n(top + 6)} ` +
      `C${n(bx + sh + 4)} ${n(top + 14)} ${n(bx + hip + 2)} ${n(top + 20)} ${n(bx + hip)} ${n(ground - 8)} ` +
      `C${n(bx + hip)} ${n(ground - 2)} ${n(bx + hip - 5)} ${n(ground)} ${n(bx + hip - bIn)} ${n(ground)} ` +
      // curved underside: the fur drapes between the paws instead of ending on
      // a flat ruler-straight line
      `Q${n(bx)} ${n(ground - (GEO_CUR.bellyLift === undefined ? 0 : GEO_CUR.bellyLift))} ${n(bx - hip + bIn)} ${n(ground)} ` +
      `C${n(bx - hip + 5)} ${n(ground)} ${n(bx - hip)} ${n(ground - 2)} ${n(bx - hip)} ${n(ground - 8)} ` +
      `C${n(bx - hip - 2)} ${n(top + 20)} ${n(bx - sh - 4)} ${n(top + 14)} ${n(bx - sh)} ${n(top + 6)} Z`
    );
  }

  function buildBody(d) {
    let s = path(d, PAL.fur, true);
    s += `<g clip-path="url(#clip-body)">`;
    s += ellipse(BODY.x + 8, BODY.y + 1, 8, 12, PAL.furDk, false, 'opacity="0.16"');
    // fine fringe inside the outline, one strand per clump
    if (FLUFF && (GEO_CUR.fringe || 0) > 0) {
      s += furFringe(bodySamples(9), G.cx, 64, 16, 15,
        GEO_CUR.bodyFurCycles || 16, 5.0, PAL.accentDk, 0.8, GEO_CUR.fringe * 0.45);
    }
    // cream belly 闂?wider and taller for the fluffy breed so it reads as a
    // big soft chest rather than a small patch
    const bellyRX = FLUFF ? 9.5 : 7.0;
    const bellyRY = FLUFF ? 11.5 : 9.6;
    s += ellipse(BODY.x, BODY.y + (FLUFF ? 4.5 : 3.0), bellyRX, bellyRY, FLUFF ? PAL.creamWarm : PAL.cream);
    // long interior fur strands: the reference's body is brushed all over in
    // long arcs. These sit inside the clip so they cannot disturb the
    // silhouette 闂?the tuft-size experiment that DID move the outline measured
    // much worse because the tufts then failed to line up with the reference's.
    if (FLUFF) {
      const bOp = GEO_CUR.bodyTex === undefined ? 0 : GEO_CUR.bodyTex;
      if (bOp > 0) {
        for (let i = 0; i < 9; i++) {
          const f = i / 8;
          const sx = BODY.x - 14 + f * 11;
          const sy = BODY.y - 10 + f * 3.5;
          const ln = 11 + ((i * 0.53) % 1) * 6;
          s += stroke(
            `M${n(sx)} ${n(sy)} ` +
            `Q${n(sx - 1.6)} ${n(sy + ln * 0.5)} ${n(sx - 0.6)} ${n(sy + ln)}`,
            PAL.furDk, 0.9, `opacity="${bOp}"`
          );
          s += stroke(
            `M${n(2 * BODY.x - sx)} ${n(sy)} ` +
            `Q${n(2 * BODY.x - sx + 1.6)} ${n(sy + ln * 0.5)} ${n(2 * BODY.x - sx + 0.6)} ${n(sy + ln)}`,
            PAL.furDk, 0.9, `opacity="${bOp}"`
          );
        }
      }
    }
    // flank stripes 闂?colour-pointed breeds have none
    if (PATTERN !== 'points') {
      for (let i = 0; i < 3; i++) {
        const y = 55 + i * 5.2;
        const x0 = BODY.x - 13.2 + i * 0.5;
        s += stroke(`M${n(x0)} ${n(y)} Q${n(x0 + 2.4)} ${n(y + 1.3)} ${n(x0 + 3.9)} ${n(y + 3.2)}`, PAL.stripe, 1.5);
        s += stroke(`M${n(2 * BODY.x - x0)} ${n(y)} Q${n(2 * BODY.x - x0 - 2.4)} ${n(y + 1.3)} ${n(2 * BODY.x - x0 - 3.9)} ${n(y + 3.2)}`, PAL.stripe, 1.5);
      }
    }
    // soft shadow where each haunch tucks under the torso (no hard line)
    s += ellipse(BODY.x - 11.6, 70.4, 5.0, 6.2, PAL.furDk, false, 'opacity="0.22"');
    s += ellipse(BODY.x + 11.6, 70.4, 5.0, 6.2, PAL.furDk, false, 'opacity="0.22"');
    // long-haired breeds get visible fur strands on the chest and flanks
    if (FLUFF) {
      const strands = [
        [-5, 52, -6.5, 60, -5.5, 66],
        [-2, 50, -3, 59, -2, 67],
        [2, 50, 3, 59, 2, 67],
        [5, 52, 6.5, 60, 5.5, 66],
        [-9, 56, -10.5, 63, -9.5, 69],
        [9, 56, 10.5, 63, 9.5, 69],
      ];
      for (const [x0, y0, x1, y1, x2, y2] of strands) {
        s += stroke(
          `M${n(BODY.x + x0)} ${n(y0)} Q${n(BODY.x + x1)} ${n(y1)} ${n(BODY.x + x2)} ${n(y2)}`,
          PAL.creamDk, 0.7, 'opacity="0.5"'
        );
      }
    }
    s += `</g>`;
    return s;
  }

  /* Long-haired chest: a scalloped ruff hanging under the chin. It lives in
   * the head layer so it overlaps the chest instead of being clipped away by
   * the torso outline; scallops are what read as fur at this size. */
  /* Long-haired cheek fur: a soft scalloped fringe that follows the head
   * contour and pushes out only a little. Big spikes read as sawteeth. */
  function buildTufts() {
    let s = '';
    for (const side of [-1, 1]) {
      const pts = [-2.6, 0.8, 4.2, 7.6, 11.0].map((dy) => headSurfaceAt(side, HEAD.y + dy));
      let wave = `M${n(pts[0].x)} ${n(pts[0].y)}`;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        wave += ` Q${n((a.x + b.x) / 2 + side * 1.5)} ${n((a.y + b.y) / 2)} ${n(b.x)} ${n(b.y)}`;
      }
      const last = pts[pts.length - 1];
      const first = pts[0];
      const closed = `${wave} L${n(last.x - side * 5)} ${n(last.y)} L${n(first.x - side * 5)} ${n(first.y)} Z`;
      s += path(closed, PAL.fur, false);
      s += `<path d="${wave}" fill="none" stroke="${PAL.outline}" stroke-width="0.75" stroke-linecap="round"/>`;
    }
    return s;
  }

  /* Long-haired chest: the reference keeps the chest the same cream as the
   * body and only suggests fur with line work. A filled shape just reads as a
   * bib, so this is strands, not a blob. */
  /* Chest ruff: a filled, scalloped bib that hangs from the chin onto the
   * chest. It covers the head's bottom outline so head and body read as one
   * continuous fluffy mass, the way the reference does. */
  function buildRuff() {
    const cx = HEAD.x;
    const topY = HEAD.y + 11.5;
    const w = 17.5;
    // The scallops have to reach BELOW the head's own bottom outline
    // (HEAD.y + HEAD_RY), otherwise that outline shows as a hard horizontal
    // line straight across the chest.
    const reach = Math.max(0, HEAD.y + GEO_CUR.headRY + 3.5 - (topY + 1.5));
    // scalloped bottom edge: alternating bumps read as fur tufts
    let d = `M${n(cx - w)} ${n(topY)} `;
    const bumps = 5;
    for (let i = 0; i < bumps; i++) {
      const x0 = cx - w + (2 * w / bumps) * i;
      const x1 = x0 + (2 * w / bumps);
      // A quadratic only reaches about half way to its control point, so the
      // control has to be well over twice the required depth. Both the tips and
      // the valleys have to clear the head's outline 闂?if the valleys spring
      // back up, the outline shows through the gaps.
      const valley = reach * 1.05;
      const depth = (i % 2 === 0) ? reach * 2.4 : reach * 2.15;
      d += `Q${n((x0 + x1) / 2)} ${n(topY + depth)} ${n(x1)} ${n(topY + valley)} `;
    }
    // close back up along the top (hidden under the chin)
    d += `L${n(cx + w)} ${n(topY - 4)} L${n(cx - w)} ${n(topY - 4)} Z`;
    let s = path(d, PAL.fur, false);
    // a few inner strand lines for texture
    for (const dx of [-6, -2, 2, 6]) {
      s += stroke(
        `M${n(cx + dx)} ${n(topY + 1)} Q${n(cx + dx * 1.2)} ${n(topY + 4)} ${n(cx + dx * 0.9)} ${n(topY + 6.5)}`,
        PAL.creamDk, 0.7, 'opacity="0.5"'
      );
    }
    return s;
  }

  // The haunches sit BEHIND the torso: they only bulge out at the bottom
  // corners, and a fold line on the torso reads as where they tuck under.
  function buildHaunch(side) {
    const cx = BODY.x + side * GEO_CUR.haunch;
    const cy = 71.6;
    const hr = GEO_CUR.haunchR;
    const shape = FLUFF
      ? furOutline(ellipseSamples(cx, cy, hr, hr * 0.955, 22), cx, cy, hr, hr * 0.955, 1.15, 6)
      : null;
    let s = FLUFF ? path(shape, PAL.fur, true) : ellipse(cx, cy, hr, hr * 0.955, PAL.fur, true);
    s += ellipse(cx - side * 0.6, cy + 0.9, GEO_CUR.haunchShadeX, GEO_CUR.haunchShadeY, PAL.furDk, false, 'opacity="0.28"');
    return s;
  }

  function buildHaunchStub() {
    return '';   // kept so old call sites stay valid
  }

  // A raised front leg: the rig redraws this path from the shoulder to the
  // paw each frame, so the paw never floats on its own during grooming.
  function buildArm(side) {
    const id = side < 0 ? 'L' : 'R';
    return `<path id="arm${id}Out" fill="none" stroke="${PAL.outline}" stroke-width="4.3" stroke-linecap="round" opacity="0"/>` +
      `<path id="arm${id}" fill="none" stroke="${PAL.fur}" stroke-width="3.1" stroke-linecap="round" opacity="0"/>`;
  }

  function buildPaw(side) {
    // the reference's front paws are big rounded pads, not small white eggs
    const pdx = GEO_CUR.pawX === undefined ? G.pawX : GEO_CUR.pawX;
    const prx = GEO_CUR.pawRX || 4.3;
    const pry = GEO_CUR.pawRY || 2.9;
    const cx = BODY.x + side * pdx;
    const cy = G.ground - pry * 0.62;
    let s = ellipse(cx, cy, prx, pry, FLUFF ? PAL.fur : PAL.cream, true);
    if (FLUFF) {
      // Two ARCS instead of straight dividers: the toe separation reads as soft
      // fur creases rather than scratches, and they bow toward the middle the
      // way toes actually split.
      const toe = prx * 0.34;
      const arc = (tx) => `M${n(tx)} ${n(cy - pry * 0.62)} ` +
        `Q${n(tx + (tx < cx ? 0.55 : -0.55))} ${n(cy + pry * 0.05)} ${n(tx)} ${n(cy + pry * 0.72)}`;
      s += stroke(arc(cx - toe), PAL.creamDk, 0.62, 'stroke-linecap="round"');
      s += stroke(arc(cx + toe), PAL.creamDk, 0.62, 'stroke-linecap="round"');
      // Paw pad: one soft pink ellipse sitting low on the paw, plus two small
      // toe beans above it.
      const padRX = prx * 0.30;
      const padRY = pry * 0.26;
      s += ellipse(cx, cy + pry * 0.36, padRX, padRY, PAL.pad, false, 'opacity="0.85"');
      s += ellipse(cx - prx * 0.42, cy + pry * 0.02, padRX * 0.48, padRY * 0.48, PAL.pad, false, 'opacity="0.7"');
      s += ellipse(cx + prx * 0.42, cy + pry * 0.02, padRX * 0.48, padRY * 0.48, PAL.pad, false, 'opacity="0.7"');
    } else {
      const toe = prx * 0.26;
      s += stroke(`M${n(cx - toe)} ${n(cy + 0.1)} L${n(cx - toe)} ${n(cy + pry * 0.5)}`, PAL.creamDk, 0.65);
      s += stroke(`M${n(cx + toe)} ${n(cy + 0.1)} L${n(cx + toe)} ${n(cy + pry * 0.5)}`, PAL.creamDk, 0.65);
    }
    return s;
  }

  // --- head surface sampling -------------------------------------------------
  // The head's top corners are a cubic; solve it for the point at a given y so
  // the ear anchors land exactly on the silhouette (that is what removes the
  // seam 闂?the ear's stroke starts on the outline, not inside the fur).
  function headCornerPoint(side, t) {
    const k = 0.60;
    const P0 = { x: HEAD.x, y: HEAD.y - HEAD_RY };
    const P1 = { x: HEAD.x + side * HEAD_RX * k, y: HEAD.y - HEAD_RY };
    const P2 = { x: HEAD.x + side * HEAD_RX, y: HEAD.y - HEAD_RY * k };
    const P3 = { x: HEAD.x + side * HEAD_RX, y: HEAD.y };
    const u = 1 - t;
    return {
      x: u * u * u * P0.x + 3 * u * u * t * P1.x + 3 * u * t * t * P2.x + t * t * t * P3.x,
      y: u * u * u * P0.y + 3 * u * u * t * P1.y + 3 * u * t * t * P2.y + t * t * t * P3.y,
    };
  }

  function headSurfaceAt(side, yTarget) {
    let best = null;
    let bd = 1e9;
    for (let i = 0; i <= 80; i++) {
      const p = headCornerPoint(side, i / 80);
      const d = Math.abs(p.y - yTarget);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  // Ear: two arcs meeting at a sharp apex. Both anchors sit on the head's
  // surface so the outline reads as continuous.
  function earGeom(side) {
    // the long-haired breed has noticeably bigger, wider-set ears
    const es = GEO_CUR.earScale || 1;
    const ew = GEO_CUR.earWide || 0;
    const outer = headSurfaceAt(side, HEAD.y - (GEO_CUR.earOuter === undefined ? 10.9 : GEO_CUR.earOuter) * es);
    const inner = headSurfaceAt(side, HEAD.y - 16.1 * es);
    const tip = {
      x: HEAD.x + side * (12.6 * es + ew),
      y: HEAD.y - 21.8 * es,
    };
    return { outer, inner, tip };
  }

  // Both edges are arcs (quadratics) and the apex is rounded off with a short
  // fillet 闂?the reference's ears are soft-tipped, not spikes.
  function earEdges(side, shrink) {
    const g = earGeom(side);
    const s = shrink || 1;
    const c = HEAD;                        // shrink toward the crown anchor
    const px = (p) => ({ x: c.x + (p.x - c.x) * s, y: c.y + (p.y - c.y) * s });
    const o = px(g.outer);
    const i = px(g.inner);
    const t = px(g.tip);
    const mid = { x: (o.x + t.x) / 2, y: (o.y + t.y) / 2 };
    const mid2 = { x: (i.x + t.x) / 2, y: (i.y + t.y) / 2 };
    // bow outward on the outer edge, gentle inward curve on the inner edge
    const c1 = { x: mid.x + side * 1.7, y: mid.y - 0.4 };
    const c2 = { x: mid2.x + side * 0.3, y: mid2.y - 1.0 };

    // apex fillet: stop each edge short of the tip and bridge them with a curve
    const fil = 1.9 * s;
    const nz = (v) => {
      const l = Math.hypot(v.x, v.y) || 1;
      return { x: v.x / l, y: v.y / l };
    };
    const d1 = nz({ x: c1.x - t.x, y: c1.y - t.y });
    const d2 = nz({ x: c2.x - t.x, y: c2.y - t.y });
    const a = { x: t.x + d1.x * fil, y: t.y + d1.y * fil };
    const b = { x: t.x + d2.x * fil, y: t.y + d2.y * fil };
    return { o, i, t, c1, c2, a, b, fil };
  }

  // One consistent outline used by the fill, the stroke and the pink inset.
  function earOutline(side, shrink) {
    const { o, i, c1, c2, t, a, b } = earEdges(side, shrink);
    return `M${n(o.x)} ${n(o.y)} Q${n(c1.x)} ${n(c1.y)} ${n(a.x)} ${n(a.y)} ` +
      `Q${n(t.x)} ${n(t.y)} ${n(b.x)} ${n(b.y)} ` +
      `Q${n(c2.x)} ${n(c2.y)} ${n(i.x)} ${n(i.y)}`;
  }

  function earFillPath(side) {
    const { o, i } = earEdges(side);
    // The skirt runs down into the skull to hide the head's own outline where
    // the ear sits. It was straight-sided, and rotating the ear slid it off the
    // head's outline, which then showed as a SECOND thin line beside the ear's
    // rim. Flaring both bottom corners away from the ear covers the whole range
    // of ear rotation instead of exactly the neutral pose.
    // The furred breed needs the deeper, flared skirt to hide the head's outline
    // as the ear moves; the tabby's ear art was tuned against the plain skirt,
    // so it keeps it.
    const deep = FLUFF ? 15 : 9;
    const flare = !FLUFF ? 0
      : (GEO_CUR.earSkirtFlare === undefined ? 6.0 : GEO_CUR.earSkirtFlare);
    const iOut = i.x + (i.x >= o.x ? flare : -flare);
    const oOut = o.x + (o.x >= i.x ? flare : -flare);
    return `${earOutline(side)} L${n(iOut)} ${n(i.y + deep)} L${n(oOut)} ${n(o.y + deep)} Z`;
  }

  function earEdgePath(side) {
    return earOutline(side);
  }

  /* The reference's dark brown is a THICK BAND along the ear's outer edge only.
   * A uniform stroke puts just as much dark on the inner edge, where the
   * reference has cream 闂?which is why widening the stroke always measured
   * worse. This builds just the outer band: the outer curve, out and back,
   * offset inward by `w`. */
  function earOuterBand(side, w) {
    const { o, c1, a } = earEdges(side);
    // Offsetting the endpoints and the control point by one vector only
    // approximates a true inset: on the tight bend near the ear's tip the band
    // crossed back OUTSIDE the outline and showed as a second, thinner line
    // beside the rim. The band is clipped to the ear instead of inset further,
    // which fixes the overshoot without thinning the ear's dark outer edge.
    const m = w;
    const sh = (p) => ({ x: p.x - side * m, y: p.y + m * 0.45 });
    const a2 = sh(a), c12 = sh(c1), o2 = sh(o);
    return `M${n(o.x)} ${n(o.y)} ` +
      `Q${n(c1.x)} ${n(c1.y)} ${n(a.x)} ${n(a.y)} ` +
      `L${n(a2.x)} ${n(a2.y)} ` +
      `Q${n(c12.x)} ${n(c12.y)} ${n(o2.x)} ${n(o2.y)} Z`;
  }

  // Pink inner: the ear outline shrunk about the EAR's own centroid (shrinking
  // about the head centre used to drag it down inside the skull, where the
  // forehead stripes then painted over it).
  function earInnerPath(side, scale) {
    const { o, i, t, c1, c2, a, b } = earEdges(side);
    const cx = (o.x + i.x + t.x) / 3;
    const cy = (o.y + i.y + t.y) / 3;
    const k = scale === undefined ? 0.66 : scale;
    const P = (q) => ({ x: cx + (q.x - cx) * k, y: cy + (q.y - cy) * k });
    const o2 = P(o), i2 = P(i), t2 = P(t), c12 = P(c1), c22 = P(c2), a2 = P(a), b2 = P(b);
    const mid = { x: (o2.x + i2.x) / 2, y: (o2.y + i2.y) / 2 + 0.8 };
    return `M${n(o2.x)} ${n(o2.y)} Q${n(c12.x)} ${n(c12.y)} ${n(a2.x)} ${n(a2.y)} ` +
      `Q${n(t2.x)} ${n(t2.y + 0.8)} ${n(b2.x)} ${n(b2.y)} ` +
      `Q${n(c22.x)} ${n(c22.y)} ${n(i2.x)} ${n(i2.y)} ` +
      `Q${n(mid.x)} ${n(mid.y)} ${n(o2.x)} ${n(o2.y)} Z`;
  }

  function buildEar(side) {
    const outer = PATTERN === 'points' ? PAL.fur : PAL.fur;
    let s = `<path d="${earFillPath(side)}" fill="${outer}"/>`;
    if (PATTERN === 'points') {
      s += `<path d="${earOutline(side)}" fill="none" stroke="${PAL.earEdge || PAL.accent}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`;
      s += `<path d="${earInnerPath(side, 0.78)}" fill="${PAL.fur}"/>`;
      s += `<path d="${earInnerPath(side, 0.78)}" fill="${PAL.earIn}"/>`;
      // White fur wisps inside the ear: the reference has a large pale area in
      // the upper ear, not thin lines. Draw it as a filled shape (the inner ear
      // shrunk further) in a near-white cream, so it reads as light fur catching
      // the light rather than as strokes.
      if (GEO_CUR.earWisps === undefined ? 1 : GEO_CUR.earWisps) {
        s += `<path d="${earInnerPath(side, 0.52)}" fill="#FFF5EC" opacity="0.7"/>`;
      }
      // extra weight on the OUTER edge only, where the reference is darkest
      const bw = GEO_CUR.earBand === undefined ? 0 : GEO_CUR.earBand;
      if (bw > 0) s += `<g clip-path="url(#clip-ear-${side > 0 ? 'r' : 'l'})"><path d="${earOuterBand(side, bw)}" fill="${PAL.earEdge || PAL.accent}"/></g>`;
    } else {
      s += `<path d="${earInnerPath(side)}" fill="${PAL.earIn}"/>`;
    }
    s += `<path d="${earEdgePath(side)}" fill="none" stroke="${PAL.outline}" stroke-width="0.8" stroke-linecap="round"/>`;
    // Two small wispy tufts at the tip only; the ear's own edge stays smooth.
    // Drawn as pointed leaves rather than lobes: a rounded bump up there read as
    // a hook, because the ear comes to a point and a lobe cannot.
    if (PATTERN === 'points' && (GEO_CUR.earTufts === undefined ? 2 : GEO_CUR.earTufts) > 0) {
      const g2 = earGeom(side);
      const tn = GEO_CUR.earTufts === undefined ? 2 : GEO_CUR.earTufts;
      const tl = GEO_CUR.earTuftH === undefined ? 1.7 : GEO_CUR.earTuftH;
      const tw = GEO_CUR.earTuftW === undefined ? 2.6 : GEO_CUR.earTuftW;
      for (let k = 0; k < tn; k++) {
        const f = tn === 1 ? 0.5 : k / (tn - 1);
        const bx = g2.tip.x + side * (f - 0.5) * tw;
        const by = g2.tip.y + 2.1;
        const ang = -Math.PI / 2 + side * (f - 0.5) * 0.62;
        const px = Math.cos(ang), py = Math.sin(ang);
        const tx = -py, ty = px;
        const L = 2.7 + tl;
        const hw = 1.05;
        const p0 = [bx - tx * hw, by - ty * hw];
        const p1 = [bx + tx * hw, by + ty * hw];
        const tp = [bx + px * L, by + py * L];
        const d = `M${n(p0[0])} ${n(p0[1])} ` +
          `Q${n(tp[0] + tx * hw * 1.5)} ${n(tp[1] + ty * hw * 1.5)} ${n(tp[0])} ${n(tp[1])} ` +
          `Q${n(tp[0] - tx * hw * 1.5)} ${n(tp[1] - ty * hw * 1.5)} ${n(p1[0])} ${n(p1[1])} Z`;
        s += path(d, PAL.earEdge || PAL.accent, false);
        s += stroke(d, PAL.outline, GEO_CUR.outlineW === undefined ? 1.0 : GEO_CUR.outlineW, 'stroke-linejoin="round"');
      }
    }
    return s;
  }

  /* Colour-point mask: soft, feathered tan that melts into the cream fur.
   * The reference has NO hard edge 闂?the colour fades gradually, especially
   * around the eyes and cheeks. Built from overlapping translucent layers. */
  function buildMask() {
    const x = (dx) => n(HEAD.x + dx);
    const y = (dy) => n(HEAD.y + dy);
    let s = `<g clip-path="url(#clip-head)">`;

    // Layer 1: the inverted-V mask. The reference has a continuous dark tan
    // mass that runs from the crown down each side of the face, wrapping around
    // the eyes, with a cream blaze wedge between them that narrows toward the
    // nose. Built as overlapping ellipses at high opacity so they read as one
    // solid shape rather than scattered dots.
    const capOp = GEO_CUR.maskOp === undefined ? 0.5 : GEO_CUR.maskOp;
    const capSl = (GEO_CUR.maskSlant === undefined ? 0 : GEO_CUR.maskSlant);
    const strength = GEO_CUR.maskStrength === undefined ? 1 : GEO_CUR.maskStrength;
    for (const side of [-1, 1]) {
      // [dx, dy, rx, ry, weight] - weight scales opacity
      const lobes = [
        // crown: wide, connects across the top
        [7.0, -14.0, 9.0, 5.5, 1.00],
        // upper cheek: the main mass beside the eye
        [10.5, -8.0, 7.5, 5.5, 0.95],
        // eye wrap: darker, tighter around the eye
        [8.5, -3.0, 7.0, 5.0, 0.90],
        // lower cheek: fades toward the muzzle
        [6.0, 1.0, 5.0, 3.5, 0.55],
      ];
      for (let li = 0; li < lobes.length; li++) {
        const [lx, ly, lrx, lry, lw] = lobes[li];
        const ecx = HEAD.x + side * lx;
        const ecy = HEAD.y + ly;
        const rot = capSl ? ` transform="rotate(${n(capSl * side)} ${n(ecx)} ${n(ecy)})"` : '';
        // eye-wrap lobe uses the darker accent for depth
        const col = li === 2 ? PAL.accentDk : PAL.accent;
        s += ellipse(ecx, ecy, lrx * strength, lry * strength, col, false,
          `opacity="${n(Math.min(1, capOp * lw * 1.3))}"${rot}`);
      }
    }
    // Crown bridge: connects the two sides across the top so the mask reads as
    // one continuous shape, not two separate patches.
    s += ellipse(HEAD.x, HEAD.y - 15.5, 6.0 * strength, 3.5 * strength, PAL.accent, false,
      `opacity="${n(capOp * 0.7)}"`);

    // Feathered lower edge of the cap: alternating scallops that dip below the
    // solid band so the boundary breaks up instead of forming an arc.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const sx = HEAD.x + side * (4 + i * 3.4);
        const sy = HEAD.y - 4.2 + i * 0.9;
        s += ellipse(sx, sy, 2.4, 2.0, PAL.accent, false, 'opacity="0.20"');
      }
    }

    // Layer 2: feathered fringe 闂?a wide translucent haze under and beside the
    // cap so it melts into the cream instead of ending on a line. In the
    // reference the tan also wraps AROUND each eye and runs down beside the
    // muzzle, so those two bands are part of the same wash.
    for (const side of [-1, 1]) {
      // gradient fills: no hard rim where the wash ends. The fluffy breed needs
      // slightly larger ellipses because the gradient falls off to nothing.
      const wash = FLUFF ? 'url(#maskWash)' : PAL.accent;
      const op = (v) => (FLUFF ? '' : `opacity="${v}"`);
      // The reference's tan is SLANTED: each patch's long axis runs from the
      // upper-outer head down toward the inner corner of the eye, so the
      // tan/cream boundary is a diagonal, not a horizontal band. Rotating the
      // wash ellipses about their own centres is what puts that lean in.
      const sl = (GEO_CUR.maskSlant === undefined ? 0 : GEO_CUR.maskSlant) * side;
      const rot = (ecx, ecy) => (sl ? `transform="rotate(${n(sl)} ${n(ecx)} ${n(ecy)})"` : '');
      const g = 1.0;
      let cx1 = HEAD.x + side * 13, cy1 = HEAD.y - 9;
      s += ellipse(cx1, cy1, 6.0 * g, 4.2 * g, wash, false, `${op(0.15)} ${rot(cx1, cy1)}`);
      let cx2 = HEAD.x + side * 11.5, cy2 = HEAD.y - 5.5;
      s += ellipse(cx2, cy2, 5.5 * g, 3.6 * g, wash, false, `${op(0.11)} ${rot(cx2, cy2)}`);
      // around and below the eye
      let cx3 = HEAD.x + side * 8.6, cy3 = HEAD.y - 2.6;
      s += ellipse(cx3, cy3, 6.4 * g, 4.4 * g, wash, false, `${op(0.17)} ${rot(cx3, cy3)}`);
      let cx4 = HEAD.x + side * 6.8, cy4 = HEAD.y + 2.2;
      s += ellipse(cx4, cy4, 4.6 * g, 3.0 * g, wash, false, `${op(0.12)} ${rot(cx4, cy4)}`);
    }

    // Layer 3: fur strands inside the mask. The reference has clear downward
    // brush strokes through the tan; without them the mask looks airbrushed.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const sx = HEAD.x + side * (4.5 + i * 2.9);
        const sy = HEAD.y - 14.5 + i * 1.6;
        s += stroke(
          `M${n(sx)} ${n(sy)} Q${n(sx + side * 1.6)} ${n(sy + 3.4)} ${n(sx + side * 0.6)} ${n(sy + 6.2)}`,
          PAL.accentDk, 0.85, 'opacity="0.34"'
        );
      }
    }

    // Cream blaze: narrow at the nose bridge, widening toward the crown. The
    // reference's is NARROW with ragged edges 闂?a wide straight stripe reads as
    // paint, so it is drawn in two passes (soft halo, then the core).
    s += path(
      `M${x(-1.7)} ${y(-3.5)} ` +
      `C${x(-2.1)} ${y(-9)} ${x(-4.0)} ${y(-14)} ${x(-3.5)} ${y(-18.5)} ` +
      `L${x(3.5)} ${y(-18.5)} ` +
      `C${x(4.0)} ${y(-14)} ${x(2.1)} ${y(-9)} ${x(1.7)} ${y(-3.5)} Z`,
      PAL.fur, false, 'opacity="0.45"'
    );
    s += path(
      `M${x(-0.9)} ${y(-3.5)} ` +
      `C${x(-1.2)} ${y(-8.5)} ${x(-2.7)} ${y(-13.5)} ${x(-2.3)} ${y(-18.5)} ` +
      `L${x(2.3)} ${y(-18.5)} ` +
      `C${x(2.7)} ${y(-13.5)} ${x(1.2)} ${y(-8.5)} ${x(0.9)} ${y(-3.5)} Z`,
      PAL.fur, false
    );
    // soften the blaze top
    s += ellipse(HEAD.x, HEAD.y - 17, 3.6, 2.0, PAL.fur, false, 'opacity="0.6"');
    // and a broad cream haze over the temples 闂?the reference's outer head is
    // mostly light fur with just hints of tan, not a solid cap
    for (const side of [-1, 1]) {
      s += ellipse(HEAD.x + side * 16, HEAD.y - 10, 6.5, 7.5, PAL.fur, false, 'opacity="0.30"');
      s += ellipse(HEAD.x + side * 13, HEAD.y - 4, 5.5, 5.0, PAL.fur, false, 'opacity="0.22"');
    }

    s += `</g>`;
    return s;
  }

  // Forehead: five stripes 闂?one in the middle, two on each side. The outer
  // pair sits lower, shorter and leans harder, exactly like the reference.
  // Drawn after the ears (their fill skirt extends into the skull) but still
  // clipped to the head.
  function buildForehead() {
    if (PATTERN === 'points') return buildMask();
    const fy = HEAD.y - 15.4;
    const stripes = [
      [0, 9.6, 0.0, 0],
      [-6.7, 8.2, -5.4, 0.6],
      [6.7, 8.2, 5.4, 0.6],
      [-10.8, 5.2, -8.4, 2.4],
      [10.8, 5.2, 8.4, 2.4],
    ];
    let s = `<g clip-path="url(#clip-head)">`;
    for (const [xt, len, xb, yoff] of stripes) {
      const y0 = fy + yoff;
      s += stroke(
        `M${n(HEAD.x + xt)} ${n(y0)} Q${n(HEAD.x + (xt + xb) / 2)} ${n(y0 + len * 0.55)} ${n(HEAD.x + xb)} ${n(y0 + len)}`,
        PAL.stripe, 2.25
      );
    }
    s += `</g>`;
    return s;
  }

  /* Fine fur strokes. Measured against the reference, this flat vector carries
   * 1.5-3x less high-frequency energy in essentially every region (worst:
   * 27.6 vs 16.6 around the right ear/cheek) 闂?the reference is painted with a
   * brush. These strokes are what closes that gap; they are deterministic so
   * the screenshot harness stays reproducible. */
  function furStrands(cx, cy, rx, ry, count, colour, w, op, phase) {
    let out = '';
    const ph = phase || 0;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ph;
      const rr = 0.30 + 0.62 * ((i * 0.618 + ph) % 1);
      const px = cx + Math.cos(a) * rx * rr;
      const py = cy + Math.sin(a) * ry * rr;
      const len = 2.4 + ((i * 0.37 + ph) % 1) * 3.0;
      const lean = Math.cos(a) * 0.9;
      out += stroke(
        `M${n(px)} ${n(py)} ` +
        `Q${n(px + lean * 0.55)} ${n(py + len * 0.55)} ${n(px + lean)} ${n(py + len)}`,
        colour, w, `opacity="${op}"`
      );
    }
    return out;
  }

  /* Fringe strokes just inside the silhouette, one per clump and pointing the
   * same way. The reference's coat is two-scale: big clumps with finer strands
   * running out of them. The clumps live in furOutline; these are the fine half,
   * and because they sit inside the outline they cannot disturb the silhouette. */
  function furFringe(samples, cx, cy, rx, ry, tufts, len, colour, w, op) {
    const N = samples.length;
    const per = N / Math.max(4, Math.round(tufts));
    let out = '';
    for (let k = 0; k < Math.round(tufts); k++) {
      const i1 = (k + 0.5) * per;
      const i = ((Math.round(i1) % N) + N) % N;
      const [x, y] = samples[i];
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.hypot(dx, dy) || 1;
      const nx = dx / d;
      const ny = dy / d;
      const j = Math.abs(Math.sin(k * 2.399 + 0.7));
      const L = len * (0.55 + 0.75 * j);
      const ax = x - nx * L;
      const ay = y - ny * L;
      // curve the strand so it reads as a brush stroke, not a spoke
      const mx = x - nx * L * 0.45 - ny * L * 0.18;
      const my = y - ny * L * 0.45 + nx * L * 0.18;
      out += stroke(`M${n(ax)} ${n(ay)} Q${n(mx)} ${n(my)} ${n(x - nx * 0.4)} ${n(y - ny * 0.4)}`,
        colour, w, `opacity="${op}"`);
    }
    return out;
  }

  /* Opaque patch under each ear's base.
   *
   * The ear's own fill skirt rotates with the ear, so as soon as the ear flicks
   * it slides off the head's outline and the outline shows through as a SECOND
   * line beside the ear's rim - cream on cream, which reads as a stray stroke.
   * This patch is part of the head group instead, so it stays put and keeps the
   * head's outline hidden across the ear's whole range of movement. */
  function buildEarBasePatch(side) {
    const { o, i } = earEdges(side);
    const mw = GEO_CUR.earPatchW === undefined ? 5.5 : GEO_CUR.earPatchW;
    const mh = GEO_CUR.earPatchH === undefined ? 13 : GEO_CUR.earPatchH;
    const cx = (o.x + i.x) / 2;
    const cy = Math.max(o.y, i.y);
    const spread = Math.abs(o.x - i.x) / 2 + mw;
    return `<path d="M${n(cx - spread)} ${n(cy - mh * 0.45)} ` +
      `Q${n(cx)} ${n(cy - mh * 0.75)} ${n(cx + spread)} ${n(cy - mh * 0.45)} ` +
      `Q${n(cx + spread * 0.9)} ${n(cy + mh * 0.75)} ${n(cx)} ${n(cy + mh)} ` +
      `Q${n(cx - spread * 0.9)} ${n(cy + mh * 0.75)} ${n(cx - spread)} ${n(cy - mh * 0.45)} Z" ` +
      `fill="${PAL.fur}"/>`;
  }

  /* Black blob covering the head's outline under one ear's base. */
  function earNotch(side) {
    // Where the head's outline is cut away under one ear. The notch must cover
    // the ear's base (so the head's line doesn't show through when the ear
    // rotates) but NOT reach up to the crown, or the top of the head loses its
    // outline entirely. The ellipse is centred below the ear base and kept short
    // vertically so it only eats the junction, not the crown.
    const { o, i } = earEdges(side);
    const cx = (o.x + i.x) / 2;
    const baseY = Math.max(o.y, i.y);
    const spread = Math.abs(o.x - i.x) / 2
      + (GEO_CUR.earNotchW === undefined ? 8.0 : GEO_CUR.earNotchW);
    const depth = GEO_CUR.earNotchH === undefined ? 7.0 : GEO_CUR.earNotchH;
    // centre the ellipse BELOW the base so it covers the junction but not the crown
    return `<ellipse cx="${n(cx)}" cy="${n(baseY + depth * 0.35)}" rx="${n(spread)}" ry="${n(depth)}" fill="black"/>`;
  }

  /* A single small fur bump sitting ON the silhouette.
   *
   * The body is drawn smooth now; this is the only place fur shows, and it is a
   * short outward lobe - a quadratic bulge with just its outer edge stroked, so
   * the join to the body is seamless instead of adding another visible line.
   * `ang` is the outward direction in radians. */
  function furBump(x, y, halfW, height, ang, w) {
    const px = Math.cos(ang), py = Math.sin(ang);
    const tx = -py, ty = px;
    const ax = x - tx * halfW, ay = y - ty * halfW;
    const bx = x + tx * halfW, by = y + ty * halfW;
    // control point at twice the wanted height, so the curve peaks at `height`
    const cxq = x + px * height * 2, cyq = y + py * height * 2;
    const d = `M${n(ax)} ${n(ay)} Q${n(cxq)} ${n(cyq)} ${n(bx)} ${n(by)}`;
    let out = path(d + ' Z', PAL.fur, false);
    out += stroke(d, PAL.outline, w === undefined ? 1.0 : w, 'stroke-linecap="round"');
    return out;
  }

  /* Find the outline point nearest a given direction from a centre. */
  function outlineAtAngle(samples, cx, cy, deg) {
    const want = (deg * Math.PI) / 180;
    let best = null;
    let bestD = 1e9;
    for (const [x, y] of samples) {
      const a = Math.atan2(y - cy, x - cx);
      let d = Math.abs(((a - want + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (d < bestD) { bestD = d; best = [x, y]; }
    }
    return best;
  }

  function buildHead(d) {
    // The tabby keeps the plain stroked path; only the furred breed splits
    // the fill from a notched outline, and its mask is defined only there.
    let s = FLUFF ? path(d, PAL.fur, false) : path(d, PAL.fur, true);

    // The ear sits ON the head's outline and the reference has no line running
    // underneath it - the ear's own rim IS the boundary. Drawing the head's
    // outline straight through made a SECOND line appear as soon as the ear
    // flicked and slid off it, which read as a double outline. The notch mask
    // hides the head's outline under each ear's base instead of painting over
    // it, so nothing brightened and no gap appeared elsewhere.
    if (FLUFF) s += `<g mask="url(#mask-earnotch)"><path d="${d}" fill="none" stroke="${PAL.outline}" stroke-width="${GEO_CUR.outlineW === undefined ? 0.8 : GEO_CUR.outlineW}" stroke-linejoin="round"/></g>`;
    // Cheek fluff: a few short lobes on the sides of the face only. The tabby's
    // face art was tuned without them, so they are furred-breed only.
    if (FLUFF) {
    const headSmp = squircleSamples(HEAD.x, HEAD.y, HEAD_RX, HEAD_RY, HEAD_K, HEAD_KB, 24);
    const cheekDeg = GEO_CUR.cheekBumps === undefined ? [152, 170, 188, 206]
      : GEO_CUR.cheekBumps;
    for (const side of [-1, 1]) {
      for (let bi = 0; bi < cheekDeg.length; bi++) {
        const deg = side < 0 ? cheekDeg[bi] : 180 - cheekDeg[bi];
        const pt = outlineAtAngle(headSmp, HEAD.x, HEAD.y, deg);
        if (!pt) continue;
        const ang = Math.atan2(pt[1] - HEAD.y, pt[0] - HEAD.x);
        const hw = (GEO_CUR.cheekBumpW === undefined ? 3.4 : GEO_CUR.cheekBumpW)
          * (0.85 + 0.3 * Math.abs(Math.sin(bi * 2.1 + 0.6)));
        const hh = (GEO_CUR.cheekBumpR === undefined ? 1.5 : GEO_CUR.cheekBumpR)
          * (0.85 + 0.3 * Math.abs(Math.sin(bi * 1.7 + 2.1)));
        s += furBump(pt[0], pt[1], hw, hh, ang, GEO_CUR.outlineW === undefined ? 1.0 : GEO_CUR.outlineW);
      }
    }
    }
    s += `<g clip-path="url(#clip-head)">`;
    s += ellipse(HEAD.x - 4, HEAD.y - 9.5, 10, 3.0, PAL.white, false, 'opacity="0.12"');
    s += ellipse(HEAD.x + 9, HEAD.y + 1, 8, 10, PAL.furDk, false, 'opacity="0.16"');

    // forehead stripes live in their own group further down (see buildForehead)
    // cheek stripes: two a side, low and nearly horizontal (tabby only)
    if (PATTERN !== 'points') {
      for (let i = 0; i < 2; i++) {
        const y = HEAD.y + 3.2 + i * 4.4;
        const len = 5.4 - i * 0.4;
        s += stroke(`M${n(HEAD.x - 19.6)} ${n(y)} L${n(HEAD.x - 19.6 + len)} ${n(y + 1.4)}`, PAL.stripe, 1.7);
        s += stroke(`M${n(HEAD.x + 19.6)} ${n(y)} L${n(HEAD.x + 19.6 - len)} ${n(y + 1.4)}`, PAL.stripe, 1.7);
      }
    }

    // muzzle: wide, shallow, its top edge tucked under the eyes. The fluffy
    // breed gets a radial wash 闂?stacked translucent ellipses leave rings.
    if (FLUFF) {
      s += ellipse(HEAD.x, HEAD.y + 5.5 - (GEO_CUR.muzzleDY || 0), 12.6, 6.4, 'url(#muzzleWash)');
    } else {
      s += ellipse(HEAD.x, HEAD.y + 5.4, 9.2, 4.4, PAL.cream);
    }
    if (FLUFF) {
      const txOp = GEO_CUR.furTex === undefined ? 0 : GEO_CUR.furTex;
      if (txOp > 0) {
        s += furStrands(HEAD.x, HEAD.y - 2, 24, 21, 34, PAL.accentDk, 0.75, txOp, 0.4);
        s += furStrands(HEAD.x, HEAD.y - 2, 20, 17, 20, PAL.furDk, 0.9, txOp * 0.9, 2.1);
      }
    }
    s += `</g>`;

    // nose sits high on the muzzle, right under the eye line
    const mz = FLUFF ? (GEO_CUR.muzzleDY || 0) : 0;
    const nx = HEAD.x;
    const ny = HEAD.y + 3.6 - mz;
    s += path(`M${n(nx - 1.5)} ${n(ny - 0.7)} Q${n(nx)} ${n(ny - 1.35)} ${n(nx + 1.5)} ${n(ny - 0.7)} Q${n(nx + 0.6)} ${n(ny + 1.2)} ${n(nx)} ${n(ny + 1.3)} Q${n(nx - 0.6)} ${n(ny + 1.2)} ${n(nx - 1.5)} ${n(ny - 0.7)} Z`, PAL.nose, false);

    // mouth: closed "w" plus an open-mouth group the rig scales for yawns.
    // The opening is a wedge 闂?wide at the lip line, narrowing to the chin 闂?
    // which reads as a yawn; a plain ellipse reads as a surprised "O".
    s += `<g id="mouthShut">`;
    if (FLUFF) {
      // the reference's mouth line is heavier and reaches a little wider
      s += stroke(`M${n(nx)} ${n(ny + 1.3)} L${n(nx)} ${n(ny + 2.1)}`, PAL.stripeDk, 0.78, 'opacity="0.8"');
      s += stroke(`M${n(nx)} ${n(ny + 2.1)} Q${n(nx - 1.55)} ${n(ny + 4.3)} ${n(nx - 3.3)} ${n(ny + 2.6)}`, PAL.stripeDk, 0.78, 'opacity="0.8"');
      s += stroke(`M${n(nx)} ${n(ny + 2.1)} Q${n(nx + 1.55)} ${n(ny + 4.3)} ${n(nx + 3.3)} ${n(ny + 2.6)}`, PAL.stripeDk, 0.78, 'opacity="0.8"');
    } else {
      s += stroke(`M${n(nx)} ${n(ny + 1.3)} L${n(nx)} ${n(ny + 2.1)}`, PAL.stripeDk, 0.65, 'opacity="0.8"');
      s += stroke(`M${n(nx)} ${n(ny + 2.1)} Q${n(nx - 1.4)} ${n(ny + 4.0)} ${n(nx - 3.0)} ${n(ny + 2.6)}`, PAL.stripeDk, 0.65, 'opacity="0.8"');
      s += stroke(`M${n(nx)} ${n(ny + 2.1)} Q${n(nx + 1.4)} ${n(ny + 4.0)} ${n(nx + 3.0)} ${n(ny + 2.6)}`, PAL.stripeDk, 0.65, 'opacity="0.8"');
    }
    s += `</g>`;
    s += `<g id="mouthOpenG" opacity="0">`;
    s += path(
      `M${n(nx - 2.8)} ${n(ny + 1.9)} Q${n(nx)} ${n(ny + 1.3)} ${n(nx + 2.8)} ${n(ny + 1.9)} ` +
      `C${n(nx + 2.4)} ${n(ny + 4.8)} ${n(nx + 1.0)} ${n(ny + 5.7)} ${n(nx)} ${n(ny + 5.7)} ` +
      `C${n(nx - 1.0)} ${n(ny + 5.7)} ${n(nx - 2.4)} ${n(ny + 4.8)} ${n(nx - 2.8)} ${n(ny + 1.9)} Z`,
      PAL.mouth, false);
    s += ellipse(nx, ny + 4.5, 1.55, 0.95, PAL.tongue, false);
    s += `</g>`;

    // whisker dots + whiskers
    // The reference's whiskers are long, thin and clearly visible across the
    // whole cheek; the short faint ones here did not read at all.
    for (const side of [-1, 1]) {
      if (!FLUFF) {
        // the tabby's whiskers are left exactly as they were
        for (let i = 0; i < 3; i++) {
          const dx = 3.2 + i * 1.5;
          const dy = 1.0 + i * 1.9;
          s += `<circle cx="${n(nx + side * dx)}" cy="${n(ny + dy)}" r="0.24" fill="${PAL.stripeDk}" opacity="0.5"/>`;
          const wy = HEAD.y + 9.4 + i * 2.0;
          const wl = 5.0 - i * 0.5;
          s += stroke(
            `M${n(HEAD.x + side * 8.6)} ${n(wy)} Q${n(HEAD.x + side * (8.6 + wl * 0.5))} ${n(wy - 0.5)} ${n(HEAD.x + side * (8.6 + wl))} ${n(wy - 1.4 + i * 0.4)}`,
            PAL.stripeDk, 0.45, 'opacity="0.35"'
          );
        }
        continue;
      }
      const wkCount = 5, wkLen = 9.8, wkStart = 7.2;
      for (let i = 0; i < wkCount; i++) {
        const dx = 3.2 + i * 1.5;
        const dy = 1.0 + i * 1.9;
        s += `<circle cx="${n(nx + side * dx)}" cy="${n(ny + dy)}" r="0.24" fill="${PAL.stripeDk}" opacity="0.5"/>`;
        const spread = i / (wkCount - 1);          // 0 = upper, 1 = lower
        const wy = HEAD.y + 8.0 - (GEO_CUR.muzzleDY || 0) + spread * 6.4;
        const wl = wkLen * (1 - spread * 0.3);
        // the fan: the top whisker lifts, the bottom ones sweep down
        const endDY = -2.6 + spread * 7.4;
        const midDY = -1.4 + spread * 3.2;
        s += stroke(
          `M${n(HEAD.x + side * wkStart)} ${n(wy)} ` +
          `Q${n(HEAD.x + side * (wkStart + wl * 0.52))} ${n(wy + midDY)} ` +
          `${n(HEAD.x + side * (wkStart + wl))} ${n(wy + endDY)}`,
          PAL.stripeDk, 0.42, 'opacity="0.45"'
        );
      }
    }
    return s;
  }

  function buildFace() {
    let s = '';
    for (const side of [-1, 1]) {
      const id = side < 0 ? 'L' : 'R';
      const edx = GEO_CUR.eyeDX === undefined ? EYE_POS.dx : GEO_CUR.eyeDX;
      const edy = GEO_CUR.eyeDY === undefined ? -1.0 : GEO_CUR.eyeDY;
      const ex = HEAD.x + side * edx;
      const ey = HEAD.y + edy;
      s += `<g id="eye${id}" class="eye">`;
      if (BEAN) {
        s += `<g id="pupil${id}">`;
        s += ellipse(ex, ey, 2.1, 2.4, EYE.pupil);
        s += `<circle cx="${n(ex - 0.7)}" cy="${n(ey - 0.8)}" r="0.55" fill="${PAL.white}"/>`;
        s += `</g>`;
      } else {
        // The ragdoll reference eye, sampled along its center line: the iris
        // itself is dark brown (#3C2418) and a thin gold rim (#E0A850) only
        // shows as a crescent on the inner side. So: full dark disc + an
        // offset gold ring peeking out toward the nose.
        const big = FLUFF;
        let s2 = '';
        if (big) {
          // The reference eye is an OVAL (wider than tall) with the gold ring
          // visible all the way round, thicker on the outer side 闂?not a
          // circle with a crescent sliver of gold.
          // Bigger and ROUND: the ring, iris and pupil now differ by a steady
          // margin all the way round instead of being flattened ovals, and a
          // third small sparkle sits opposite the main one so the eye reads as
          // glossy rather than flat.
          const ix = ex + side * 0.25;
          s2 += ellipse(ix, ey + 0.05, 5.55, 5.30, '#E0A850');
          s2 += ellipse(ex - side * 0.35, ey, 4.95, 4.70, '#3C2418');
          s2 += `<g id="pupil${id}">`;
          s2 += ellipse(ex, ey + 0.1, 3.55, 3.30, '#241408');
          s2 += ellipse(ex - 1.55, ey - 1.45, 1.75, 1.60, PAL.white);
          s2 += ellipse(ex + side * 1.55, ey + 1.35, 0.85, 0.75, PAL.white, false, 'opacity="0.92"');
          s2 += ellipse(ex + side * 2.05, ey - 1.75, 0.45, 0.42, PAL.white, false, 'opacity="0.80"');
          s2 += `</g>`;
          // Upper eyelid: a heavy dark arc over the top of the eye. The
          // reference has one on each eye and it is what gives the face its
          // expression; without it the eyes read as flat beads.
          const lidW = GEO_CUR.eyelid === undefined ? 0 : GEO_CUR.eyelid;
          if (lidW > 0) {
            s2 += stroke(
              `M${n(ex - side * 5.05)} ${n(ey - 0.65)} ` +
              `Q${n(ex - side * 2.2)} ${n(ey - 4.85)} ${n(ex + side * 0.8)} ${n(ey - 4.35)} ` +
              `Q${n(ex + side * 3.6)} ${n(ey - 3.95)} ${n(ex + side * 5.25)} ${n(ey - 0.40)}`,
              '#3C2418', lidW, 'opacity="0.95"'
            );
          }
          s += s2;
        } else {
          s += ellipse(ex, ey, 3.7, 3.85, EYE.irisShade);
          s += ellipse(ex, ey + 0.25, 3.45, 3.55, EYE.iris);
          s += `<g id="pupil${id}">`;
          s += ellipse(ex, ey + 0.1, 2.3, 1.95, EYE.pupil);
          s += ellipse(ex - 1.0, ey - 1.05, 1.25, 0.95, PAL.white);
          s += ellipse(ex + 1.15, ey + 1.0, 0.58, 0.42, PAL.white, false, 'opacity="0.92"');
          s += `</g>`;
        }
      }
      s += `</g>`;
      s += `<g id="eye${id}Shut" opacity="0">`;
      s += stroke(`M${n(ex - 2.5)} ${n(ey + 0.5)} Q${n(ex)} ${n(ey - 2.3)} ${n(ex + 2.5)} ${n(ey + 0.5)}`, EYE.pupil, 1.2);
      s += `</g>`;
      s += `<g id="blush${id}" opacity="0">`;
      s += ellipse(HEAD.x + side * 13.4, HEAD.y + 9.2, 3.0, 1.7, PAL.blush, false, 'opacity="0.7"');
      s += `</g>`;
    }
    if (FLUFF) s += buildRuff();
    return s;
  }

  const TAIL_SEGMENTS = GEO_CUR && GEO_CUR.tailSegs ? GEO_CUR.tailSegs : 14;

  /* Tail radius per segment. The pointed breed's plume tapers and its edge is
   * scalloped (alternating +- so the silhouette reads as fur rather than a
   * smooth tube). */
  function tailRadiusAt(i, t) {
    if (PATTERN !== 'points') return 2.95 - t * 0.65;
    let base = (GEO_CUR.tailR0 || 5.5) - t * (GEO_CUR.tailTaper || 1.15);
    // `tailWaist` pulls the MIDDLE of the plume in. The reference's tail is not a
    // linear taper: it is wide where it leaves the hip, narrows through the
    // middle, then holds its width again. A single taper cannot do that, and
    // thinning the whole tail to fix the middle also starved the base.
    // The dip is a narrow Gaussian rather than sin(pi*t) because sin also thins
    // the root and the tip: the tip sets the bounding box's right edge, and
    // narrowing it flips the normalisation to width-limited and shrinks the cat.
    const waist = GEO_CUR.tailWaist || 0;
    if (waist) {
      const u = (t - 0.55) / (GEO_CUR.tailWaistAt || 0.22);
      base -= waist * Math.exp(-u * u);
    }
    const scallop = (i % 2 === 0 ? 0.34 : -0.22) * (1 - t * 0.55);
    // The tail NARROWS where it enters the body: the reference's plume is thin
    // at the root and only swells once it is clear of the hip, which is what
    // makes it read as coming from behind rather than sprouting out of the side.
    const root = GEO_CUR.tailRoot === undefined ? 0 : GEO_CUR.tailRoot;
    const pinch = root > 0 ? Math.min(1, root + (t / 0.28) * (1 - root)) : 1;
    return Math.max(1.1, (base + scallop) * pinch);
  }

  function buildTail() {
    // Two passes. A single constant-width stroke cannot taper with the tail,
    // which is exactly why the old version read as a flat paddle: draw an
    // outline-coloured circle per segment underneath, then the coat circles on
    // top, and the silhouette follows the taper automatically.
    const rim = PATTERN === 'points'
      ? (GEO_CUR.tailRim === undefined ? 1.2 : GEO_CUR.tailRim)
      : 0.8;
    // The rim is skipped over the first stretch of the tail. That part is behind
    // the body, and its dark ring was being cut off by the body's silhouette -
    // a stub of outline that made the tail read as stuck on the side rather than
    // coming out from behind. Without it the tail's cream runs into the body's
    // cream and the body's own edge defines where the shape ends.
    const rimFrom = PATTERN === 'points'
      ? (GEO_CUR.tailRimFrom === undefined ? 0.40 : GEO_CUR.tailRimFrom)
      : 0;
    let s = `<g id="tailUnderG">`;
    for (let i = 0; i < TAIL_SEGMENTS; i++) {
      const t = i / (TAIL_SEGMENTS - 1);
      if (t < rimFrom) {
        s += `<circle id="tailUnder${i}" r="0" fill="${PAL.outline}"/>`;
        continue;
      }
      s += `<circle id="tailUnder${i}" r="${n(tailRadiusAt(i, t) + rim)}" fill="${PAL.outline}"/>`;
    }
    s += `</g>`;
    for (let i = 0; i < TAIL_SEGMENTS; i++) {
      const t = i / (TAIL_SEGMENTS - 1);
      const r = tailRadiusAt(i, t);
      const band = Math.floor(i / 1.7) % 3;
      let core;
      if (PATTERN === 'points') {
        // The reference's ragdoll tail is CREAM along its length with the brown
        // confined to the tip. A clean threshold on t would cut the boundary on
        // a smooth arc, so the first brown segment also gets a few small
        // offset circles that reach back into the cream as fur points.
        const tipAt = GEO_CUR.tailTipAt === undefined ? 0.66 : GEO_CUR.tailTipAt;
        core = t >= tipAt ? PAL.accent : PAL.fur;
      } else {
        core = i >= TAIL_SEGMENTS - 2 ? PAL.cream : band === 1 ? PAL.stripe : PAL.fur;
      }
      s += `<g id="tailSeg${i}"><circle r="${n(r)}" fill="${core}"/>`;
      if (PATTERN === 'points' && i === TAIL_SEGMENTS - 1 && (GEO_CUR.tailTufts || 0) > 0) {
        // fur lobes around the END of the tail, in this segment's local frame
        const tn = GEO_CUR.tailTufts;
        for (let k = 0; k < tn; k++) {
          const a = -0.95 + (1.9 * k) / Math.max(1, tn - 1);
          const bx = Math.cos(a) * r * 0.96;
          const by = Math.sin(a) * r * 0.96;
          s += furBump(bx, by, (GEO_CUR.tailTuftW || 2.6) * 0.5, GEO_CUR.tailTuftH || 1.5, a,
                       GEO_CUR.outlineW === undefined ? 1.0 : GEO_CUR.outlineW);
        }
      }
      if (PATTERN === 'points' && (GEO_CUR.tailTipRag || 0) > 0) {
        const tipAt = GEO_CUR.tailTipAt === undefined ? 0.66 : GEO_CUR.tailTipAt;
        const firstBrown = Math.ceil(tipAt * (TAIL_SEGMENTS - 1));
        if (i === firstBrown) {
          // The cream/brown boundary sits between this circle and the one before
          // it, i.e. near x = -r in this group's local frame (+x points at the
          // tip). A comb of cream wedges is cut ACROSS the tail from that line,
          // each pointing along the tail's axis, which is the direction the
          // reference's fur points run. Cutting radially from the circle's arc
          // instead made a small sunburst that read as a fringe, not as fur.
          const rag = GEO_CUR.tailTipRag;
          const teeth = GEO_CUR.tailTipTeeth || 4;
          const xb = -r * 0.85;
          for (let k = 0; k < teeth; k++) {
            const y0 = -r * 1.05 + ((2.1 * r) * k) / teeth;
            const y1 = -r * 1.05 + ((2.1 * r) * (k + 1)) / teeth;
            const ym = (y0 + y1) / 2;
            const depth = r * (0.50 + 0.60 * Math.abs(Math.sin(k * 2.7 + 0.8))) * rag;
            s += `<path d="M${n(xb)} ${n(y0)} L${n(xb + depth)} ${n(ym)} L${n(xb)} ${n(y1)} Z" fill="${PAL.fur}"/>`;
          }
        }
      }
      s += `</g>`;
    }
    return s;
  }

  // ---------------------------------------------------------------- assemble

  function build(scene, defs) {
    // tabby keeps the plain squircle; the long-haired breed gets a fur outline
    // built on top of the same curve, so ears/clips stay anchored
    // GEO_CUR.furWave picks the smooth ripple; the tuft version stays for the
    // pointed look. Wave mode also doubles the frequency and halves the height,
    // so the two paths are not interchangeable at the same numbers.
    const headSamples = squircleSamples(HEAD.x, HEAD.y, HEAD_RX, HEAD_RY, HEAD_K, HEAD_KB, 16);
    const headD = FLUFF && !GEO_CUR.furSmooth
      ? (GEO_CUR.furWave
          ? waveOutline(headSamples, HEAD.x, HEAD.y, HEAD_RX, HEAD_RY,
              (GEO_CUR.furAmp || 1.85) * 0.5, (GEO_CUR.furCycles || 12) * 2, true, 0)
          : furOutline((GEO_CUR.useRefContour && typeof REF_BODY_SAMPLES !== "undefined") ? REF_BODY_SAMPLES : headSamples, GEO_CUR.useRefContour ? 45 : HEAD.x, GEO_CUR.useRefContour ? 48 : HEAD.y, GEO_CUR.useRefContour ? 23 : HEAD_RX, GEO_CUR.useRefContour ? 31 : HEAD_RY,
              GEO_CUR.furAmp || 1.85, GEO_CUR.furCycles || 12, true, 0,
              GEO_CUR.tracedHead === undefined ? null : GEO_CUR.tracedHead))
      : squircle(HEAD.x, HEAD.y, HEAD_RX, HEAD_RY, HEAD_K, HEAD_KB);
    // The mask clips to the SMOOTH head curve, not the wavy silhouette: the
    // reference's cap fades before the fur spikes, and clipping to the waves
    // paints accent colour out into every tuft (crown read 54% dark vs 22%).
    const clipHeadD = FLUFF
      ? squircle(HEAD.x, HEAD.y, HEAD_RX * 0.985, HEAD_RY * 0.985, HEAD_K, HEAD_KB)
      : headD;
    const bodySmp = bodySamples(9);
    const bd = FLUFF && !GEO_CUR.furSmooth
      ? (GEO_CUR.furWave
          ? waveOutline(bodySmp, G.cx, 64, 16, 15,
              (GEO_CUR.bodyFurAmp === undefined ? (GEO_CUR.furAmp || 1.85) * 0.85 : GEO_CUR.bodyFurAmp) * 0.5,
              (GEO_CUR.bodyFurCycles === undefined ? (GEO_CUR.furCycles || 12) + 2 : GEO_CUR.bodyFurCycles) * 2,
              true, GEO_CUR.bodyFurPhase || 0)
          : furOutline((GEO_CUR.useRefContour && typeof REF_BODY_SAMPLES !== "undefined") ? REF_BODY_SAMPLES : bodySmp, GEO_CUR.useRefContour ? 45 : G.cx, GEO_CUR.useRefContour ? 48 : 64, GEO_CUR.useRefContour ? 23 : 16, GEO_CUR.useRefContour ? 31 : 15,
              GEO_CUR.bodyFurAmp === undefined ? (GEO_CUR.furAmp || 1.85) * 0.85 : GEO_CUR.bodyFurAmp,
              GEO_CUR.bodyFurCycles === undefined ? (GEO_CUR.furCycles || 12) + 2 : GEO_CUR.bodyFurCycles,
              true, GEO_CUR.bodyFurPhase || 0))
      : bodyPath();

    defs.innerHTML =
      `<clipPath id="clip-head"><path d="${clipHeadD}"/></clipPath>` +
      `<clipPath id="clip-body"><path d="${bd}"/></clipPath>` +
      (FLUFF ? `<mask id="mask-earnotch" maskUnits="userSpaceOnUse" x="0" y="0" width="90" height="90"><rect x="0" y="0" width="90" height="90" fill="white"/>${[-1, 1].map((sd) => earNotch(sd)).join('')}</mask>` : ``) +
      (FLUFF
        ? `<clipPath id="clip-ear-l"><path d="${earOutline(-1)}"/></clipPath>` +
          `<clipPath id="clip-ear-r"><path d="${earOutline(1)}"/></clipPath>`
        : ``) +
      // Soft muzzle wash. Stacked translucent ellipses leave visible concentric
      // rings; a radial gradient fades out with no edge at all.
      (FLUFF
        ? `<radialGradient id="muzzleWash" cx="50%" cy="50%" r="50%">` +
          `<stop offset="0%" stop-color="${PAL.cream}" stop-opacity="0.95"/>` +
          `<stop offset="55%" stop-color="${PAL.cream}" stop-opacity="0.55"/>` +
          `<stop offset="100%" stop-color="${PAL.cream}" stop-opacity="0"/>` +
          `</radialGradient>` +
          // same trick for the tan cheek wash: flat translucent ellipses ended on
          // a visible arc across the cheek
          `<radialGradient id="maskWash" cx="50%" cy="50%" r="50%">` +
          `<stop offset="0%" stop-color="${PAL.accent}" stop-opacity="0.34"/>` +
          `<stop offset="60%" stop-color="${PAL.accent}" stop-opacity="0.18"/>` +
          `<stop offset="100%" stop-color="${PAL.accent}" stop-opacity="0"/>` +
          `</radialGradient>`
        : '');

    scene.innerHTML = `
      <g id="tailG">${buildTail()}</g>
      <g id="bodyW">
        <g id="haunchL">${buildHaunch(-1)}</g>
        <g id="haunchR">${buildHaunch(1)}</g>
        <g id="bodyG">${buildBody(bd)}</g>
      </g>
      ${FLUFF ? buildFurOverTail() : ''}
      <g id="headW">
        <g id="headG">${buildHead(headD)}</g>
        <g id="earL">${buildEar(-1)}</g>
        <g id="earR">${buildEar(1)}</g>
        <g id="tufts">${FLUFF ? buildTufts() : ''}</g>
        <g id="foreheadG">${buildForehead()}</g>
        <g id="faceG">${buildFace()}</g>
      </g>
      <g id="limbs">
        <g id="armL">${buildArm(-1)}</g>
        <g id="armR">${buildArm(1)}</g>
        <g id="pawL">${buildPaw(-1)}</g>
        <g id="pawR">${buildPaw(1)}</g>
      </g>
    `;
  }

  /* Cream fur spilling over the tail where it passes behind the hip.
   *
   * With the tail simply drawn behind the body the junction is a single clean
   * line: cream meets tan and stops. The reference is nothing like that - its
   * body fur OVERLAPS the tail in several layers, individual strands crossing
   * in front of the brown, and that is what makes the tail read as coming from
   * behind rather than being stuck on the side. So a handful of the body's own
   * clumps are redrawn on top of the tail after the body has been laid down. */
  function buildFurOverTail() {
    const count = GEO_CUR.tailOverlap === undefined ? 7 : GEO_CUR.tailOverlap;
    if (count <= 0) return '';
    let s = `<g id="tailOverlap">`;
    for (let i = 0; i < count; i++) {
      const f = i / Math.max(1, count - 1);
      // down the body's right edge, from under the shoulder toward the ground,
      // fanned out and jittered so the strands do not read as a comb
      const jx = Math.sin(i * 2.399 + 0.4) * 1.1;
      const jl = Math.abs(Math.sin(i * 5.113 + 1.3)) * 1.9;
      const bx = G.cx + (GEO_CUR.hip || 23) - 1.6 - f * 5.0 + jx;
      const by = 55.5 + f * 19.0 + ((i * 0.53) % 1) * 1.4;
      const len = 6.2 - f * 1.2 + jl;
      const wid = 1.05 - f * 0.2;
      const lean = 2.2 - f * 1.1 + jx * 0.4;
      const tipx = bx + lean;
      const tipy = by + len;
      const midx = bx + lean * 0.6;
      const midy = by + len * 0.55;
      const d = `M${n(bx - wid * 0.5)} ${n(by)} ` +
        `Q${n(midx)} ${n(midy)} ${n(tipx)} ${n(tipy)} ` +
        `Q${n(bx + wid * 1.1 + lean * 0.5)} ${n(midy)} ${n(bx + wid * 0.5)} ${n(by)} Z`;
      s += path(d, PAL.fur, false);
      // a thin dark edge on the upper side only, so the strand separates from
      // the brown underneath the way the reference's do
      s += stroke(
        `M${n(bx - wid * 0.5)} ${n(by)} Q${n(midx)} ${n(midy)} ${n(tipx)} ${n(tipy)}`,
        PAL.outline, 0.5, 'opacity="0.55"'
      );
    }
    s += `</g>`;
    return s;
  }

  function blob(cx, cy, rx, ry) {
    return { cx, cy, rx, ry };
  }
  function dilate(sh, pad) {
    return { cx: sh.cx, cy: sh.cy, rx: sh.rx + pad, ry: sh.ry + pad };
  }
  function toSvg(sh, fill, opacity) {
    return ellipse(sh.cx, sh.cy, sh.rx, sh.ry, fill, false, opacity === undefined ? '' : `opacity="${opacity}"`);
  }

  window.MikanArtCute = {
    PIXEL: false,
    BREED: params.get('breed') || 'tabby',
    configure: (name) => { configure(name); window.MikanArtCute.BREED = name; },
    breeds: () => Object.keys(BREEDS),
    PAL,
    EYE,
    EYE_POS,
    EAR_PIVOT: { dx: 11.2, y: HEAD.y - 9 },
    MOUTH: { x: HEAD.x, y: HEAD.y + 5.2 },   // scale anchor = the lip line
    SHOULDER: { L: { x: 35.5, y: 58.5 }, R: { x: 54.5, y: 58.5 } },
    get TAIL_LEN() { return TAIL_LEN_CUR; },
    get TAIL_CURVE() { return TAIL_CURVE_CUR; },
    get TAIL_ANGLE_OFFSET() { return TAIL_OFFSET; },
  get TAIL_Y_OFF() { return TAIL_Y_OFF; },
  get TAIL_X_OFF() { return TAIL_X_OFF; },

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
    squircle,
  };
})();
