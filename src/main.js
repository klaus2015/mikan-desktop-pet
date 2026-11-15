/* Mikan — renderer bootstrap: input, loop, demo and screenshot modes. */
(function () {
  const M = window.Mikan;
  const A = window.MikanArt;
  const scene = document.getElementById('scene');
  const defs = document.getElementById('defs');

  let pet = new M.Pet(scene, defs);
  const brain = new M.Brain(pet);
  const audio = new window.MikanAudio();
  audio.init();          // Electron allows autoplay, so the voice works at launch
  brain.audio = audio;

  const params = new URLSearchParams(location.search);
  const DEMO = params.get('demo') === '1';
  const SHOT = params.get('shot') === '1';
  const BG = params.get('bg') === '1';
  const FORCE = params.get('state');
  const DEBUG = params.get('debug') === '1';
  // Screenshot mode freezes every random/time-driven detail (blink, tail wag,
  // breathing) so two renders of the same code are pixel-identical and can be
  // diffed as a regression check.
  const FREEZE = params.get('freeze') === '1';

  if (BG) document.body.classList.add('with-bg');
  if (FORCE) brain.decide = function () { return FORCE; };

  // ?cursor=x,y forces the gaze target (used by the debug shots)
  const fc = params.get('cursor');
  if (fc) {
    const parts = fc.split(',').map(Number);
    setInterval(() => {
      brain.cursor.x = parts[0];
      brain.cursor.y = parts[1];
    }, 16);
  }

  // seed the right internal values so a screenshot shows the behaviour,
  // not just its first frame
  if (SHOT && FORCE) {
    if (FORCE === 'drag') {
      brain.dragging = true;
      brain.dragStretch = 0.62;
      brain.dragTotal = 190;
      brain.dragVelY = -110;   // as if yanked upward
      brain.dragVelX = 380;    // and swung to the side
    }
    if (FORCE === 'overheat') { brain.heat = 1; brain.typingRate = 10; }
    if (FORCE === 'knead') { brain.typingRate = 4; }
    if (FORCE === 'sleep') { brain.activity = 'sleep'; }
    if (FORCE === 'tailchase') { brain.activity = 'tailchase'; }
    if (FORCE === 'tree') { brain.startActivity('tree'); brain.activityT = 3.8; }
    if (FORCE === 'paper') { brain.paperH = 34; brain.paperT = 1.4; }
    if (FORCE === 'pet') { brain.petting = true; }
    if (FORCE === 'hunt') { brain.huntT = 0.85; }
    if (FORCE === 'poke') { brain.pokeT = 0.5; }
    if (FORCE === 'annoyed') { brain.annoyT = 1.2; }

    // these poses are driven by routine.t, so seed a one-step routine using the
    // REAL duration (a shorter one would clamp the parked time into the tail end)
    const ROUTINE_DUR = { wake: 0.9, yawn: 1.9, stretch: 1.5, wash: 4.6 };
    if (ROUTINE_DUR[FORCE]) {
      brain.routine = { steps: [{ name: FORCE, dur: ROUTINE_DUR[FORCE] }], i: 0, t: 0 };
    }

    // keep short-lived states alive until the shot is taken, and re-emit the
    // emote because its lifetime is shorter than the capture delay
    const hold = () => {
      if (FORCE === 'poke') brain.pokeT = Math.max(brain.pokeT, 0.4);
      if (FORCE === 'annoyed') brain.annoyT = Math.max(brain.annoyT, 0.8);
      if (brain.routine) {
        // park at the peak of each animation so the still is representative
        const peak = { yawn: 0.8, wash: 2.85, wake: 0.5, stretch: 0.8 };
        if (peak[FORCE] !== undefined) brain.routine.t = peak[FORCE];
      }
      requestAnimationFrame(hold);
    };
    requestAnimationFrame(hold);
    setTimeout(() => {
      if (FORCE === 'poke') pet.emote('!');
      if (FORCE === 'annoyed') pet.emote('anger');
    }, 1200);
  }

  const api = window.mikanAPI || null;
  const SCALE = 4; // 360 css px / 90 viewBox units

  /* Swap the coat without restarting: re-run the art builder, then hand the
   * live pose to a fresh Pet so the cat does not snap back to a T-pose. The
   * brain keeps its whole state machine, only its pet reference changes. */
  function switchBreed(name) {
    if (!window.MikanArt.configure) return;
    const keep = Object.assign({}, pet.pose);
    window.MikanArt.configure(name);
    const next = new M.Pet(scene, defs);
    next.pose = keep;
    next.target = Object.assign({}, keep);
    next.tailPhase = pet.tailPhase || 0;
    pet = next;
    brain.pet = next;
    if (api && api.saveBreed) api.saveBreed(name);
  }
  if (api && api.onBreed) api.onBreed(switchBreed);

  let winX = 0;
  let winY = 0;
  let lastCursor = null;
  let lastCursorT = 0;
  let pettingOn = false;

  // key rate is measured in main.js; this is a local fallback too
  const keys = [];

  function noteKey() {
    keys.push(performance.now());
  }

  function keyRate() {
    const now = performance.now();
    while (keys.length && now - keys[0] > 1000) keys.shift();
    return keys.length;
  }

  // ---------------------------------------------------------------- cursor

  function onCursor(gx, gy, dtSec, wx, wy) {
    if (wx !== undefined) { winX = wx; winY = wy; }
    const lx = (gx - winX) / SCALE;
    const ly = (gy - winY) / SCALE;

    let speed = 0;
    if (lastCursor) {
      const d = Math.hypot(lx - lastCursor.x, ly - lastCursor.y);
      const dt = Math.max(0.008, dtSec || 0.016);
      speed = (d / dt) * SCALE; // css px per second
    }
    lastCursor = { x: lx, y: ly };
    brain.onCursor(lx, ly, speed);
    if (DEBUG) {
      const now = performance.now();
      if (!onCursor._t || now - onCursor._t > 500) {
        onCursor._t = now;
        console.log(`cursor ${lx.toFixed(1)},${ly.toFixed(1)} speed=${speed.toFixed(0)} petting=${pettingOn} drag=${brain.dragging}`);
      }
    }

    // petting = hovering the head, not too fast
    const hx = A.HEAD_SCREEN.x;
    const hy = A.HEAD_SCREEN.y;
    const inHead = ((lx - hx) / 12) ** 2 + ((ly - hy) / 10) ** 2 < 1;
    const want = inHead && speed < 420 && !brain.dragging;
    if (want !== pettingOn) {
      pettingOn = want;
      brain.petting = want;
      if (want) brain.touch();
    }
  }

  // ---------------------------------------------------------------- bridge

  if (api) {
    api.onCursor(({ x, y, dt, wx, wy }) => onCursor(x, y, dt, wx, wy));

    api.onKey(() => {
      noteKey();
      brain.typingRate = keyRate();
      brain.onKey();
    });

    api.onWheel(({ delta }) => {
      brain.onScroll(delta);
    });

    api.onDragMove((p) => brain.onDragMove(p));

    api.onDragEnd(() => brain.onDragEnd());

    api.onPause(({ on }) => {
      brain.sleeping = on;
      if (!on) brain.touch();
    });

    api.onSound(({ on }) => audio.setEnabled(on));

    // Click-through gate. Chromium reports a wrong box for the scene <g>
    // (nested rotate/scale transforms drop the head), so derive it from the
    // known rig geometry instead: art spans x 11..79, y 6..83 in viewBox units.
    const HIT = {
      x: 11 * SCALE,
      y: 6 * SCALE,
      w: (79 - 11) * SCALE,
      h: (83 - 6) * SCALE,
    };
    api.setHit(HIT);
    if (DEBUG) console.log('hitbox ' + [HIT.x, HIT.y, HIT.w, HIT.h].join(','));
  } else {
    // plain browser preview
    document.addEventListener('mousemove', (e) => onCursor(e.clientX, e.clientY, 0.016, 0, 0));
    document.addEventListener('keydown', () => {
      noteKey();
      brain.typingRate = keyRate();
      brain.onKey();
    });
    document.addEventListener('wheel', (e) => brain.onScroll(-e.deltaY), { passive: true });
  }

  // press / drag / poke — a press that never travels more than 5px is a click
  let press = null;
  let dragging = false;

  scene.addEventListener('mousedown', (e) => {
    press = { x: e.screenX, y: e.screenY, moved: false };
    if (DEBUG) console.log('mousedown at ' + e.screenX + ',' + e.screenY + ' target=' + e.target.tagName);
  });

  window.addEventListener('mousemove', (e) => {
    if (!press || press.moved || !api) return;
    if (Math.hypot(e.screenX - press.x, e.screenY - press.y) < 5) return;
    press.moved = true;
    dragging = true;
    brain.onDragStart();
    api.dragStart({ x: press.x, y: press.y });
  });

  window.addEventListener('mouseup', () => {
    if (press && !press.moved) brain.poke();
    if (dragging) {
      dragging = false;
      brain.onDragEnd();
      if (api) api.dragEnd();
    }
    press = null;
  });

  // ---------------------------------------------------------------- loop

  let last = performance.now();
  let typingDecay = 0;

  function frame(now) {
    // Screenshot mode must be reproducible: a wall-clock dt made the tail phase
    // (and everything else that integrates dt) land on a different sub-pixel
    // position every run, which turned every image comparison into noise.
    const dt = FREEZE ? 1 / 60 : Math.min(0.05, (now - last) / 1000);
    last = now;

    typingDecay += dt;
    if (typingDecay > 0.1) {
      typingDecay = 0;
      brain.typingRate = Math.max(keyRate(), brain.typingRate * 0.72);
      if (brain.typingRate < 0.05) brain.typingRate = 0;
    }

    if (DEMO) demo.tick(now);

    if (FREEZE) {
      // pin the things that would otherwise vary between runs.
      // NOTE: tailPhase must also be re-pinned AFTER pet.update(dt), because
      // update() advances it by dt * (1.8 + tailSpeed * 5) and dt varies run to
      // run - that drift was moving the tail a pixel or two every screenshot and
      // made every pixel comparison noisy.
      pet.time = 3.0;
      pet.tailPhase = 1.2;
      pet.idlePhase = 0;
      pet.blinkIn = 9999;
      pet.blinkT = 0;
    }

    brain.update(dt);

    // The gaze target rotates the head a couple of degrees. Left at whatever
    // the real cursor happened to be, one ear always sat lower than the other,
    // which skewed every symmetric comparison against the reference painting.
    if (FREEZE && FORCE === 'idle') {
      for (const k of ['headRot', 'headDX', 'headDY', 'pupilX', 'pupilY', 'eyeShiftX', 'eyeShiftY',
                       'earL', 'earR']) {
        if (pet.target) pet.target[k] = 0;
        if (pet.pose) pet.pose[k] = 0;
      }
    }

    pet.update(dt);
    if (FREEZE) {
      // re-pin after the update so the tail lands on the same sub-pixel phase
      // every run (update() had just advanced it by dt)
      pet.time = 3.0;
      pet.tailPhase = 1.2;
      pet.idlePhase = 0;
      pet.blinkIn = 9999;
      pet.blinkT = 0;
    }
    // overheat effects. Suppressed under FREEZE: the steam/zzz/heart particles are
    // spawned with Math.random(), so the sleep and pet screenshots accumulated a
    // different number of them every run and could not be compared pixel-for-pixel.
    if (!FREEZE) {
      if (brain.state === 'overheat') {
        if (Math.random() < dt * 16) pet.steam();
        if (Math.random() < dt * 10) pet.keyBit();
      }
      if (brain.state === 'pet' && Math.random() < dt * 3.2) pet.heart();
      if (brain.state === 'sleep' && Math.random() < dt * 0.5) pet.zzz();
    }
    if (brain.state === 'paper' && brain.paperH > 0.5) {
      pet.setPaper(brain.paperH, pet.time);
    } else if (brain.paperH <= 0.5) {
      pet.clearPaper();
    }

    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- demo

  // A 16 second scripted loop covering every behaviour, for capturing a
  // launch video without touching the keyboard.
  const demo = (function () {
    const start = performance.now();
    const beat = (t0, t1) => {
      const t = ((performance.now() - start) / 1000) % 16;
      return t >= t0 && t < t1;
    };
    let lastBurst = 0;
    return {
      tick(now) {
        const t = ((now - start) / 1000) % 16;
        const cx = 45 + Math.sin(t * 0.9) * 22;
        const cy = 34 + Math.cos(t * 0.7) * 10;
        onCursor(cx * SCALE, cy * SCALE, 0.016, 0, 0);

        // 0-2.5s  eye follow + idle
        brain.typingRate = 0;
        if (!beat(4, 6.5) && !beat(9, 11) && !beat(13, 14.5)) brain.petting = false;

        // 2.5-4s  typing / knead
        if (beat(2.5, 4)) {
          if (now - lastBurst > 130) { lastBurst = now; noteKey(); brain.onKey(); }
          brain.typingRate = 4;
        }
        // 4-6.5s  overheat (mash)
        if (beat(4, 6.5)) {
          if (now - lastBurst > 45) { lastBurst = now; noteKey(); brain.onKey(); }
          brain.typingRate = 11;
          brain.onCursor(45 * SCALE, 30 * SCALE, 0.016, 0, 0);
        }
        // 6.5-8s  paper
        if (beat(6.5, 7.2)) brain.onScroll(-120);
        // 9-11s  petting
        if (beat(9, 11)) {
          brain.petting = true;
          brain.onCursor((45 + Math.sin(t * 6) * 6) * SCALE, 34 * SCALE, 0.016, 0, 0);
        }
        // 11-12s  hunt flick
        if (beat(11, 11.3)) {
          brain.onCursor(45 * SCALE, 30 * SCALE, 0.016, 0, 0);
          brain.onCursor(20 * SCALE, 20 * SCALE, 0.008, 0, 0);
        }
        // 13-16s  sleep / tree / tailchase cycle by second run
        if (beat(13, 14.5)) brain.petting = false;
      },
    };
  })();

  requestAnimationFrame(frame);

  // state changes are mirrored to the main process so the app can be
  // smoke-tested from a terminal without looking at the screen
  let lastState = '';
  setInterval(() => {
    if (brain.state !== lastState) {
      lastState = brain.state;
      if (api && api.logState) api.logState(brain.state);
    }
  }, 80);

  // expose for the screenshot harness
  window.__mikan = { pet, brain, setForce: (s) => { brain.decide = () => s; } };
})();
