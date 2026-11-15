/* Mikan — behaviour brain.
 * Reads normalised input signals, decides on a state, and writes a complete
 * pose target every frame. States never touch the DOM.
 */
(function () {
  const M = window.Mikan;
  const clamp = M.clamp;
  const rnd = M.rnd;
  const GEO = window.MikanArt.G;

  const QUIET_FOR_IDLE = 6.5;   // seconds of no input before the cat amuses itself
  const HUNT_SPEED = 900;       // px/s of cursor travel that triggers a hunt
  const KNEAD_RATE = 0.9;       // keys/s
  const HEAT_RATE = 4.2;        // keys/s that starts overheating

  // Plays after the cat wakes up: stretch, yawn, stretch out, then wash.
  const WAKE_ROUTINE = [
    { name: 'wake', dur: 0.9 },
    { name: 'yawn', dur: 1.9 },
    { name: 'stretch', dur: 1.5 },
    { name: 'wash', dur: 4.6 },   // includes the lick-the-paw phase
  ];

  function Brain(pet) {
    this.pet = pet;
    this.state = 'idle';
    this.t = 0;
    this.stateT = 0;

    // input signals (written from main.js)
    this.cursor = { x: 45, y: 40, vx: 0, vy: 0, speed: 0 };
    this.typingRate = 0;
    this.heat = 0;
    this.paperT = 0;
    this.paperH = 0;
    this.huntT = 0;
    this.activity = null;
    this.activityT = 0;
    this.nextIdleIn = QUIET_FOR_IDLE;
    this.lastInputT = 0;
    this.dragging = false;
    this.dragStretch = 0;
    this.dragSwing = 0;
    this.dragVelX = 0;
    this.dragVelY = 0;
    this.dragTotal = 0;
    this.wobbleT = 0;
    this.wobbleAmp = 1;
    this.petting = false;
    this.sleeping = false;
    this.routine = null;
    this.washSide = 1;      // flips each wash so it alternates paws
    this.pokeT = 0;
    this.annoyT = 0;
    this.pokeCount = 0;
    this.pokeClock = 0;
    this.audio = null;
    this.scrollDir = 1;
    this.activityQueue = ['sleep', 'tree', 'tailchase', 'watch'];
    this.queuePos = 0;
  }

  // A scripted multi-step routine (wake -> yawn -> wash) that plays once after
  // the cat gets up, then hands control back to the normal state machine.
  Brain.prototype.startRoutine = function (steps) {
    this.routine = { steps, i: 0, t: 0 };
  };

  Brain.prototype.routineStep = function () {
    return this.routine ? this.routine.steps[this.routine.i] : null;
  };

  Brain.prototype.touch = function () {
    this.lastInputT = 0;
    this.nextIdleIn = QUIET_FOR_IDLE;
    if (this.state === 'sleep' && !this.routine && !this.sleeping) {
      this.startRoutine(WAKE_ROUTINE);
    }
    if (this.activity && this.activity !== 'tree') this.endActivity();
  };

  Brain.prototype.onKey = function () {
    this.touch();
    if (this.audio && this.typingRate > 0.85) this.audio.clack(0.6);
  };

  // A click on the cat. One friendly poke gets a startled chirp; three in a
  // row and it gets annoyed at you.
  Brain.prototype.poke = function () {
    this.pokeCount++;
    this.pokeClock = 2.6;
    this.poking = true;
    this.touch();
    if (this.pokeCount >= 3) {
      this.annoyT = 1.6;
      this.pokeCount = 0;
    } else {
      this.pokeT = 0.72;
    }
    if (this.sleeping) this.sleeping = false;
  };

  Brain.prototype.onScroll = function (delta) {
    this.touch();
    this.paperT = 1.35;
    this.paperH = clamp(this.paperH + 7, 0, 44);
    this.scrollDir = delta > 0 ? 1 : -1;
  };

  Brain.prototype.onCursor = function (x, y, speed) {
    this.cursor.x = x;
    this.cursor.y = y;
    this.cursor.speed = speed;
    if (speed > 40) this.touch();
    if (speed > HUNT_SPEED && this.huntT <= 0 && !this.dragging) {
      this.huntT = 0.85;
      this.touch();
    }
  };

  Brain.prototype.onDragStart = function () {
    this.dragging = true;
    this.dragStretch = 0.22;
    this.dragSwing = 0;
    this.dragVelX = 0;
    this.dragVelY = 0;
    this.dragTotal = 0;
    this.touch();
    this.pet.clearPaper();
    this.paperH = 0;
  };

  // The window tracks the cursor exactly; the body is what lags. Pull the
  // vertical velocity into extra stretch, and horizontal velocity into a
  // swing about the scruff.
  Brain.prototype.onDragMove = function (p) {
    this.dragTotal = Math.hypot(p.dx || 0, p.dy || 0);
    this.dragVelX = (p.ddx || 0) * 60;
    this.dragVelY = (p.ddy || 0) * 60;
  };

  Brain.prototype.onDragEnd = function () {
    this.dragging = false;
    this.wobbleT = 1.0;
    this.wobbleAmp = clamp(0.45 + this.dragStretch * 0.9, 0, 1.4);
    this.dragSwing = 0;
    this.dragVelX = 0;
    this.dragVelY = 0;
    this.touch();
  };

  Brain.prototype.endActivity = function () {
    if (this.activity === 'tree') this.pet.hideTree();
    this.activity = null;
    this.activityT = 0;
    this.nextIdleIn = rnd(5, 11);
  };

  Brain.prototype.startActivity = function (name) {
    this.activity = name;
    this.activityT = 0;
    if (name === 'tree') this.pet.showTree();
  };

  // ------------------------------------------------------------------ tick

  Brain.prototype.update = function (dt) {
    this.t += dt;
    this.stateT += dt;
    this.lastInputT += dt;
    this.nextIdleIn -= dt;
    this.huntT = Math.max(0, this.huntT - dt);
    this.paperT = Math.max(0, this.paperT - dt);
    this.wobbleT = Math.max(0, this.wobbleT - dt);
    this.pokeT = Math.max(0, this.pokeT - dt);
    this.annoyT = Math.max(0, this.annoyT - dt);
    this.pokeClock = Math.max(0, this.pokeClock - dt);
    if (this.pokeClock <= 0) this.pokeCount = 0;
    if (this.paperT <= 0) this.paperH = Math.max(0, this.paperH - 90 * dt);

    // heat builds while hammering the keyboard, cools otherwise
    if (this.typingRate > HEAT_RATE) this.heat = clamp(this.heat + dt * 0.85, 0, 1);
    else this.heat = clamp(this.heat - dt * 0.75, 0, 1);

    // drag physics: velocities decay when the hand stops, and the body
    // springs toward a target derived from how hard you are moving it
    if (this.dragging) {
      const up = Math.max(0, -this.dragVelY);
      const stTarget = clamp(0.24 + up * 0.0011 + Math.min(this.dragTotal, 320) * 0.0013, 0, 0.8);
      const swTarget = clamp(-this.dragVelX * 0.03, -26, 26);
      const k = 1 - Math.exp(-9 * dt);
      this.dragStretch += (stTarget - this.dragStretch) * k;
      this.dragSwing += (swTarget - this.dragSwing) * k;
    }
    const velDecay = Math.exp(-14 * dt);
    this.dragVelX *= velDecay;
    this.dragVelY *= velDecay;

    if (this.typingRate > KNEAD_RATE) this.touch();

    // advance the wake routine (stretch -> yawn -> wash)
    if (this.routine) {
      this.routine.t += dt;
      const step = this.routine.steps[this.routine.i];
      if (this.routine.t >= step.dur) {
        this.routine.i++;
        this.routine.t = 0;
        if (this.routine.i >= this.routine.steps.length) this.routine = null;
      }
    }

    // pick something to do when left alone
    if (!this.activity && !this.dragging && this.lastInputT > QUIET_FOR_IDLE && this.nextIdleIn <= 0) {
      this.startActivity(this.activityQueue[this.queuePos % this.activityQueue.length]);
      this.queuePos++;
    }

    const next = this.decide();
    if (next !== this.state) {
      this.onExit(this.state);
      this.state = next;
      this.stateT = 0;
      this.onEnter(next);
    }

    this.pet.set(this.buildPose(dt));
    this.stateT += 0; // stateT already advanced above
  };

  // State transitions are where one-shot sounds and emotes belong.
  Brain.prototype.onEnter = function (name) {
    if (name === 'pet' && this.audio) this.audio.startPurr();
    if (name === 'overheat' && this.audio) this.audio.steam();
    if (name === 'poke') {
      if (this.audio) this.audio.mrrp();
      this.pet.emote('!');
    }
    if (name === 'wash') this.washSide = -(this.washSide || 1);
    if (name === 'annoyed') {
      if (this.audio) this.audio.hiss();
      this.pet.emote('anger');
    }
  };

  Brain.prototype.onExit = function (name) {
    if (name === 'pet' && this.audio) this.audio.stopPurr();
  };

  Brain.prototype.decide = function () {
    if (this.sleeping) return 'sleep';
    if (this.dragging) return 'drag';
    if (this.pokeT > 0) return 'poke';
    if (this.annoyT > 0) return 'annoyed';
    // the wake routine outranks idle/petting but yields to real interaction
    const rs = this.routineStep();
    if (rs) return rs.name;
    if (this.petting) return 'pet';
    if (this.heat > 0.55) return 'overheat';
    if (this.typingRate > KNEAD_RATE) return 'knead';
    if (this.paperT > 0) return 'paper';
    if (this.huntT > 0) return 'hunt';
    if (this.activity === 'sleep') return 'sleep';
    if (this.activity === 'tree') return 'tree';
    if (this.activity === 'tailchase') return 'tailchase';
    return 'idle';
  };

  // ------------------------------------------------------------------ poses

  Brain.prototype.basePose = function () {
    const p = this.pet;
    const t = p.time;
    const breathe = Math.sin(t * 1.6 + p.idlePhase) * 0.018;

    // eye tracking is always live
    const hs = window.MikanArt.HEAD_SCREEN;
    const eyeX = hs.x;
    const eyeY = hs.y;
    const dx = this.cursor.x - eyeX;
    const dy = this.cursor.y - eyeY;
    const d = Math.max(1, Math.hypot(dx, dy));
    const look = Math.min(1, d / 22);

    return {
      x: 0, y: 0, rot: 0, scale: 1,
      bodySX: 1 - breathe * 0.5,
      bodySY: 1 + breathe,
      bodyRot: 0,
      headDX: clamp(dx * 0.045, -2.5, 2.5),
      headDY: clamp(dy * 0.032, -1.4, 1.4),
      headRot: clamp(dx * 0.16, -5, 5),
      headSqueeze: 1,
      earL: 0, earR: 0,
      eyeOpen: 1, squint: 0,
      pupilX: (dx / d) * look,
      pupilY: (dy / d) * look * 0.8,
      // the whole eye drifts as well, otherwise vertical gaze is invisible
      eyeShiftX: (dx / d) * look * 1.15,
      eyeShiftY: (dy / d) * look * 1.0,
      pawLX: 0, pawLY: 0, pawLRot: 0,
      pawRX: 0, pawRY: 0, pawRRot: 0,
      tailAngle: -62 + Math.sin(t * 1.1 + p.idlePhase) * 6,
      tailCurl: 0,
      tailWag: 0.22,
      tailSpeed: 0.15,
      blush: 0,
      tint: 0,
      opacity: 1,
    };
  };

  Brain.prototype.buildPose = function (dt) {
    const b = this.basePose();
    const t = this.pet.time;
    const s = this.state;

    if (s === 'idle') {
      // micro-life: weight shift, ear flicks, the occasional glance up
      b.bodySX += Math.sin(t * 0.7) * 0.012;
      b.headDY += Math.sin(t * 0.9 + 1.3) * 0.5;
      if (Math.sin(t * 0.43) > 0.94) b.earL = 10;
      if (Math.sin(t * 0.31 + 2) > 0.96) b.earR = 8;
      b.tailWag = 0.35;
      b.tailSpeed = 0.2;
    }

    else if (s === 'pet') {
      b.squint = 0.9;
      b.blush = 1;
      b.headDY = 2.2 + Math.sin(t * 2.2) * 0.6;
      b.headRot += Math.sin(t * 1.4) * 2;
      b.bodySY *= 0.985;
      b.earL = -14;
      b.earR = -14;
      b.tailWag = 0.45;
      b.tailSpeed = 0.35;
      b.pawLX = -1;
      b.pawRX = 1;
    }

    else if (s === 'poke') {
      const k = 1 - this.pokeT / 0.72;
      const hop = Math.sin(Math.min(1, k * 1.7) * Math.PI);
      b.y = -6 * hop;
      b.bodySX = 1 + hop * 0.09;
      b.bodySY = 1 - hop * 0.07;
      b.headDY = -2 * hop;
      b.headRot = b.headRot * 0.5 + Math.sin(k * 22) * 2.5;
      b.eyeOpen = 1;
      b.squint = 0;
      b.earL = 18;
      b.earR = 18;
      b.pupilX *= 0.35;
      b.pupilY *= 0.35;
      b.pawLX = -2;
      b.pawRX = 2;
      b.tailAngle = -92;
      b.tailWag = 0.6;
      b.tailSpeed = 0.9;
    }

    else if (s === 'annoyed') {
      const lash = t * 9;
      b.earL = 34;
      b.earR = 34;
      b.headDY = 3.5;
      b.headRot = Math.sin(lash * 0.6) * 3;
      b.headSqueeze = 0.98;
      b.squint = 0.55;
      b.tint = 0.18;
      b.bodySY = 0.97;
      b.bodySX = 1.03;
      b.tailAngle = -34;
      b.tailWag = 1.4;
      b.tailSpeed = 1.8;
      b.pawLX = -2.5;
      b.pawRX = 2.5;
      b.pupilX *= 0.5;
    }

    else if (s === 'knead') {
      const beat = t * 11;
      b.headDY = 1.6;
      b.headRot = b.headRot * 0.4;
      b.pawLY = -Math.max(0, Math.sin(beat)) * 4.4;
      b.pawRY = -Math.max(0, Math.sin(beat + Math.PI)) * 4.4;
      b.pawLX = -0.8;
      b.pawRX = 0.8;
      b.pawLRot = Math.sin(beat) * 9;
      b.pawRRot = -Math.sin(beat + Math.PI) * 9;
      b.bodySY *= 1.015 + Math.sin(beat * 2) * 0.012;
      b.eyeOpen = 0.7;
      b.squint = 0.15;
      b.tailWag = 0.35;
      b.tailSpeed = 0.3;
    }

    else if (s === 'overheat') {
      const panic = t * 17;
      b.tint = this.heat;
      b.headRot = Math.sin(panic * 0.5) * 7;
      b.headDY = 5 + Math.sin(panic) * 1.5;
      b.headSqueeze = 0.92;
      b.bodySX = 1.06;
      b.bodySY = 0.95;
      b.pawLY = -Math.abs(Math.sin(panic)) * 3.5;
      b.pawRY = -Math.abs(Math.sin(panic + 1)) * 3.5;
      b.pawLRot = Math.sin(panic) * 18;
      b.pawRRot = -Math.sin(panic) * 18;
      b.eyeOpen = 0.35;
      b.squint = 0.35;
      b.earL = 22;
      b.earR = 22;
      b.tailAngle = -80 + Math.sin(panic * 0.8) * 22;
      b.tailWag = 0.9;
      b.tailSpeed = 1;
    }

    else if (s === 'paper') {
      const pull = Math.max(0, Math.sin(t * 9)) * 2.2;
      b.pawLY = -pull;
      b.pawRY = -pull;
      b.pawLX = -2;
      b.pawRX = 2;
      b.headDY = 3.5;
      b.headRot = Math.sin(t * 9) * 3;
      b.eyeOpen = 0.85;
      b.squint = 0.25;
      b.tailWag = 0.6;
      b.tailSpeed = 0.6;
    }

    else if (s === 'hunt') {
      const k = clamp(this.huntT / 0.85, 0, 1);
      // crouch builds as the timer runs out, so the pose reads as
      // "coiling, then holding still before the pounce"
      const crouch = clamp((1 - k) * 2.2, 0, 1);
      b.bodySY = 1 - crouch * 0.3;
      b.bodySX = 1 + crouch * 0.16;
      b.y = crouch * 2.5;
      b.headDY = crouch * 5;
      b.headRot = b.headRot * 0.25;
      b.headSqueeze = 1 - crouch * 0.05;
      b.pawLX = -crouch * 3.5;
      b.pawRX = crouch * 3.5;
      b.eyeOpen = 1;
      b.squint = 0;
      b.pupilX *= 1.25;
      b.pupilY = crouch * 0.5;
      b.earL = -10 * crouch;
      b.earR = -10 * crouch;
      // shoulder shimmy — the signature of a cat about to pounce
      b.bodySX += Math.sin(t * 24) * 0.025 * crouch;
      b.headDX += Math.sin(t * 24) * 0.4 * crouch;
      b.tailAngle = -22;
      b.tailWag = 0.85;
      b.tailSpeed = 0.8;
    }

    else if (s === 'drag') {
      const st = this.dragStretch;
      const sw = this.dragSwing;
      b.bodySY = 1 + st * 0.62;
      b.bodySX = 1 - st * 0.17;
      b.y = -st * 24;            // lifted off the ground while held
      b.bodyRot = sw * 0.55;     // the body trails the hand
      b.headDX = sw * 0.16;
      b.headDY = -st * 2;
      b.headRot = sw * 0.45 + Math.sin(t * 14) * st * 4;
      b.pawLY = st * 3;
      b.pawRY = st * 3;
      b.pawLRot = st * 14;
      b.pawRRot = -st * 14;
      b.eyeOpen = 1;
      b.earL = -st * 18;
      b.earR = -st * 18;
      b.tailAngle = 46 - st * 12;   // hangs, but stays inside the frame
      b.tailCurl = 0.35;
      b.tailWag = 0.25 + st * 0.5;
      b.tailSpeed = 0.4;
    }

    else if (s === 'sleep') {
      // curled up: head tucked down onto the chest, body rolled into a ball,
      // tail wrapped around the front
      const breath = Math.sin(t * 1.1);
      b.squint = 1;
      b.eyeOpen = 0;
      b.headDY = 9.2;
      b.headRot = 9;
      b.headSqueeze = 0.93;
      b.bodySY = 0.87 + breath * 0.012;
      b.bodySX = 1.09;
      b.y = 1.4;
      b.earL = 9;
      b.earR = 9;
      // tail switched to the foreground layer and wrapped around the front
      b.tailFront = 1;   // 165 deg keeps the tail lying across the front paws. At
    // the old 118 it swung down past the body and the cream tip dangled below
    // the cat, outside the ground shadow.
      b.tailAngle = 165;
      b.tailCurl = 0.25;
      b.tailWag = 0.05;
      b.tailSpeed = 0.1;
      b.pawLX = -2.4;
      b.pawRX = 2.4;
      b.pawLY = -2.2;
      b.pawRY = -2.2;
    }

    else if (s === 'wake') {
      // coming out of the curl: eyes crack open, head lifts, body unrolls
      const step = this.routine ? this.routine.t / (this.routine.steps[this.routine.i] || {}).dur : 1;
      const k = clamp(step, 0, 1);
      const ease = k * k * (3 - 2 * k);
      b.squint = 0.95 - ease * 0.8;
      b.eyeOpen = 0.2 + ease * 0.8;
      b.headDY = 9.2 - ease * 8.2;
      b.headRot = 9 - ease * 8;
      b.headSqueeze = 0.93 + ease * 0.07;
      b.bodySY = 0.87 + ease * 0.12 + Math.sin(k * Math.PI) * 0.03;
      b.bodySX = 1.09 - ease * 0.08;
      b.y = 1.4 - ease * 1.4;
      b.earL = 9 - ease * 9 + Math.sin(k * Math.PI * 2) * 4;
      b.earR = 9 - ease * 9 - Math.sin(k * Math.PI * 2) * 4;
      b.tailAngle = 26 - ease * 70;
      b.tailCurl = 1.35 - ease * 1.3;
      b.tailWag = 0.1 + ease * 0.25;
      b.pawLX = -2.4 + ease * 2.4;
      b.pawRX = 2.4 - ease * 2.4;
    }

    else if (s === 'yawn') {
      // open wide, eyes squeeze shut, head tips back, ears flatten
      const T = this.routine ? this.routine.t : 0;
      const dur = this.routine ? (this.routine.steps[this.routine.i] || {}).dur || 1.9 : 1.9;
      const x = clamp(T / dur, 0, 1);
      // 0 -> 0.22 open, 0.22 -> 0.62 hold, 0.62 -> 1 close
      const o = x < 0.22 ? x / 0.22 : x < 0.62 ? 1 : Math.max(0, 1 - (x - 0.62) / 0.38);
      b.mouthOpen = o;
      b.squint = 0.25 + o * 0.7;
      b.eyeOpen = 1 - o * 0.85;
      b.headRot = -4 * o;
      b.headDY = -1.4 * o;
      b.headSqueeze = 1 + 0.03 * o;
      b.earL = -16 * o;
      b.earR = -16 * o;
      b.bodySY = 1 + 0.06 * o;
      b.bodySX = 1 - 0.03 * o;
      b.tailAngle = -62 - 14 * o;
      b.tailWag = 0.3 + o * 0.4;
      b.tailSpeed = 0.3;
      b.pawLX = -1.5 * o;
      b.pawRX = 1.5 * o;
    }

    else if (s === 'stretch') {
      // the big post-yawn stretch: body reaches up, paws push forward,
      // tail shoots up, eyes stay shut
      const T = this.routine ? this.routine.t : 0;
      const dur = this.routine ? (this.routine.steps[this.routine.i] || {}).dur || 1.5 : 1.5;
      const x = clamp(T / dur, 0, 1);
      const k = x < 0.35 ? x / 0.35 : x > 0.8 ? 1 - (x - 0.8) / 0.2 : 1;
      const e = k * k * (3 - 2 * k);
      b.bodySY = 1 + 0.19 * e;
      b.bodySX = 1 - 0.06 * e;
      b.y = -2.4 * e;
      b.headDY = -2.8 * e;
      b.headRot = -2.5 * e;
      b.headSqueeze = 1 - 0.03 * e;
      b.squint = 0.9;
      b.eyeOpen = 0.15;
      b.mouthOpen = 0.12 * e;
      b.earL = -12 * e;
      b.earR = -12 * e;
      b.pawLX = -2.2 * e;
      b.pawRX = 2.2 * e;
      b.pawLY = -1.8 * e;
      b.pawRY = -1.8 * e;
      b.pawLRot = -10 * e;
      b.pawRRot = 10 * e;
      b.tailAngle = -62 - 34 * e;
      b.tailCurl = -0.15 * e;
      b.tailWag = 0.3;
      b.tailSpeed = 0.25;
    }

    else if (s === 'wash') {
      // lift a paw, lick it, then wipe the cheek with it three times.
      // sd picks the side: +1 left paw, -1 right paw — flipped each wash.
      const T = this.routine ? this.routine.t : 0;
      const dur = this.routine ? (this.routine.steps[this.routine.i] || {}).dur || 4.6 : 4.6;
      const x = clamp(T / dur, 0, 1);
      const sd = this.washSide || 1;

      // 0.00-0.14 raise, 0.14-0.40 lick, 0.40-0.86 wipe, 0.86-1 lower
      const lift = x < 0.14 ? x / 0.14 : x > 0.86 ? Math.max(0, 1 - (x - 0.86) / 0.14) : 1;
      const lickPhase = clamp((x - 0.14) / 0.26, 0, 1);
      const inLick = x >= 0.14 && x < 0.40;
      const inWipe = x >= 0.40 && x < 0.86;
      const wipe = inWipe ? Math.sin(((x - 0.40) / 0.46) * Math.PI * 3) : 0;
      const lick = inLick ? Math.sin(lickPhase * Math.PI * 3.5) : 0;

      // the paw sits at the muzzle while licking, then slides out to the cheek
      const toCheek = inWipe ? clamp(((x - 0.40) / 0.46) * 4, 0, 1) : 0;
      const pawX = sd * (1.9 - toCheek * 4.9 + wipe * 2.6);
      const pawY = -28.0 * lift - (inLick ? Math.abs(lick) * 0.9 : 0);
      const pawRot = sd * (-26 * lift + wipe * 10 + lick * 6);
      if (sd > 0) {
        b.armL = Math.min(1, lift * 1.25);
        b.pawLX = pawX;
        b.pawLY = pawY;
        b.pawLRot = pawRot;
      } else {
        b.armR = Math.min(1, lift * 1.25);
        b.pawRX = pawX;
        b.pawRY = pawY;
        b.pawRRot = pawRot;
      }

      // head: down onto the paw while licking, swaying while wiping
      const headDown = inLick ? 4.6 : 3.4;
      b.headDY = headDown * lift + wipe * 0.8 + (inLick ? lick * 0.5 : 0);
      b.headRot = sd * (-5.5 * lift - wipe * 3.2);
      b.headDX = sd * (-1.6 * lift + wipe * 1.4 + (inLick ? lick * 0.6 : 0));
      b.squint = 0.35 + 0.45 * lift;
      b.eyeOpen = 1 - 0.55 * lift;
      // tongue working while it licks, small mouth otherwise
      b.mouthOpen = inLick ? 0.18 + Math.abs(lick) * 0.22 : 0.14 * lift;
      b.earL = sd > 0 ? 10 * lift : 4 * lift;
      b.earR = sd > 0 ? 4 * lift : 10 * lift;
      b.bodySY = 0.97;
      b.bodySX = 1.02;
      b.bodyRot = sd * -2.5 * lift;
      b.tailAngle = -30;
      b.tailWag = 0.5;
      b.tailSpeed = 0.6;
      b.blush = 0.25 * lift;
    }

    else if (s === 'tree') {
      this.treePose(b, dt);
    }

    else if (s === 'tailchase') {
      const spin = t * 5.5;
      // the cat pivots to chase its own tail: tail pulled around to the front,
      // head craned down after it, body rocking rather than spinning
      b.rot = Math.sin(spin) * 9;
      b.x = Math.sin(spin) * 1.6;
      b.y = -Math.abs(Math.sin(spin * 1.3)) * 1.2;
      b.headRot = Math.sin(spin) * 14;
      b.headDY = 2.5;
      b.headSqueeze = 0.96;
      b.bodySX = 1.05;
      b.bodySY = 0.93;
      b.earL = 16;
      b.earR = 16;
      b.eyeOpen = 1;
      b.squint = 0;
      b.pupilX = -0.9;
      b.pupilY = 0.8;
      // the tail whips around in FRONT of the body while being chased, so it
      // has to ride the foreground layer or the body hides it entirely
      b.tailFront = 1;
      b.tailAngle = 96;
      b.tailCurl = 0.35;
      b.tailWag = 1.0;
      b.tailSpeed = 1.2;
      b.pawLX = 1.5;
      b.pawRX = -1.5;
      b.pawLY = -Math.abs(Math.sin(spin * 2)) * 1.2;
      b.pawRY = -Math.abs(Math.sin(spin * 2 + 1)) * 1.2;
    }

    // damped wobble after being dropped, amplitude inherited from the stretch
    if (this.wobbleT > 0) {
      const w = this.wobbleT;
      const amp = this.wobbleAmp;
      b.bodySY *= 1 + Math.sin(w * 26) * 0.11 * w * amp;
      b.bodySX *= 1 - Math.sin(w * 26) * 0.07 * w * amp;
      b.bodyRot += Math.sin(w * 23) * 9 * w * amp;
      b.headRot += Math.sin(w * 24) * 5 * w * amp;
    }

    return b;
  };

  // Tree: walk over, climb, perch, climb back.
  Brain.prototype.treePose = function (b, dt) {
    this.activityT += dt;
    const T = this.activityT;
    const UP_X = -15;           // 45 -> 30, the branch the cat sits on
    const UP_Y = -26;           // perch height
    let x = 0;
    let y = 0;
    let climbing = false;

    if (T < 0.7) {
      x = UP_X * (T / 0.7);
      b.headRot = 4;
    } else if (T < 2.0) {
      const k = (T - 0.7) / 1.3;
      x = UP_X;
      y = UP_Y * k;
      climbing = true;
    } else if (T < 5.6) {
      x = UP_X;
      y = UP_Y;
      b.squint = 0.85;
      b.eyeOpen = 0.2;
      b.headDY = 3;
      b.headRot = 5;
      b.bodySY = 0.95 + Math.sin(this.t * 1.2) * 0.012;
      b.tailAngle = 8;
      b.tailCurl = 0.6;
      b.tailWag = 0.1;
      if (Math.random() < dt * 0.6) this.pet.zzz();
    } else if (T < 7.2) {
      const k = (T - 5.6) / 1.6;
      x = UP_X;
      y = UP_Y * (1 - k);
      climbing = true;
    } else if (T < 8.0) {
      const k = Math.min(1, (T - 7.2) / 0.5);
      x = UP_X * (1 - k);
    } else {
      this.endActivity();
      return;
    }

    b.x = x;
    b.y = y;
    if (climbing) {
      const beat = this.t * 12;
      b.pawLY = -Math.max(0, Math.sin(beat)) * 3;
      b.pawRY = -Math.max(0, Math.sin(beat + Math.PI)) * 3;
      b.pawLX = -1;
      b.pawRX = 1;
      b.headDY = -1.5;
      b.eyeOpen = 1;
      b.squint = 0;
      b.bodySY = 1.03;
      b.tailAngle = -40;
      b.tailWag = 0.5;
      b.tailSpeed = 0.5;
    }
  };

  window.Mikan.Brain = Brain;
})();
