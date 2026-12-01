class HyperbolicGraphAnimation {
  constructor(canvasId, onFirstZoomOutComplete) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext("2d", { alpha: false });
    this.onFirstZoomOutComplete = onFirstZoomOutComplete;

    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    this.running = false;
    this.lastTimestamp = 0;
    this.elapsed = 0;
    this.hasTriggeredEnding = false;

    // offscreenX menandai batas luar layar agar kurva langsung mempercepat transisi
    // begitu keluar dari bingkai tanpa jeda tersendat
    this.stages = [
      {
        c: 1.8,
        label: "y = 1.8 - cosh x",
        xMin: -2.4,
        xMax: 2.4,
        offscreenX: 1.75,
        duration: 4.0,
        zoom: 115,
        camY: 1.15,
        follow: false,
        slowZones: [{ x: 0, radius: 0.45, factor: 0.36 }]
      },
      {
        c: 2.0,
        label: "y = 2 - cosh x",
        xMin: -2.4,
        xMax: 2.4,
        offscreenX: 1.75,
        duration: 4.0,
        zoom: 115,
        camY: 1.15,
        follow: false,
        slowZones: [{ x: 0, radius: 0.45, factor: 0.34 }]
      },
      {
        c: 2.5,
        label: "y = 2.5 - cosh x",
        xMin: -2.6,
        xMax: 2.6,
        offscreenX: 1.85,
        duration: 6.4,
        zoom: 108,
        camY: 1.35,
        follow: false,
        slowZones: [
          { x: -0.6931, radius: 0.42, factor: 0.32 },
          { x: 0.6931, radius: 0.42, factor: 0.32 }
        ]
      },
      {
        c: 5.0,
        label: "y = 5 - cosh x",
        xMin: -3.0,
        xMax: 3.0,
        offscreenX: 2.25,
        duration: 9.8,
        zoom: 86,
        camY: 2.35,
        follow: false,
        slowZones: [
          { x: -1.5668, radius: 0.48, factor: 0.30 },
          { x: 1.5668, radius: 0.48, factor: 0.30 }
        ]
      },
      {
        c: 10.0,
        label: "y = 10 - cosh x",
        xMin: -3.5,
        xMax: 3.5,
        offscreenX: 2.75,
        duration: 27.5,
        zoom: 168,
        camY: 3.0,
        follow: true,
        slowZones: [
          { x: -2.2924, radius: 0.55, factor: 0.17 },
          { x: 2.2924, radius: 0.60, factor: 0.15 }
        ]
      }
    ];

    this.stageTables = this.stages.map((st) => this.buildTimeWarpTable(st));

    this.stageEndTimes = [];
    let accTime = 0;
    for (let i = 0; i < this.stages.length; i++) {
      accTime += this.stages[i].duration;
      this.stageEndTimes.push(accTime);
    }

    this.colorFadeDuration = 0.55;
    this.zoomOutDuration = 3.2;
    this.holdDuration = 7.5;

    this.totalCurvesDuration = accTime;
    this.totalLoopDuration = this.totalCurvesDuration + this.zoomOutDuration + this.holdDuration;

    this.camX = 0;
    this.camY = 1.15;
    this.camScale = 115;
    this.zoomOutStartCam = null;

    this.intersections = [];
    this.triggeredEvents = new Set();
    this.shockwaves = [];
    this.lightnings = [];

    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  buildTimeWarpTable(stage) {
    const steps = 600;
    const dx = (stage.xMax - stage.xMin) / steps;
    const cumTime = [0];
    let totalWeight = 0;

    for (let i = 1; i <= steps; i++) {
      const x = stage.xMin + (i - 0.5) * dx;
      let speed = 1.0;

      // Akselerasi halus begitu ujung kurva melewati batas layar agar tidak ada jeda diam
      const outBlend = this.smoothstep(stage.offscreenX, stage.offscreenX + 0.35, Math.abs(x));
      speed = speed * (1 - outBlend) + 9.5 * outBlend;

      // Efek slow-motion halus di titik singgung & titik potong
      for (const zone of stage.slowZones) {
        const dist = Math.abs(x - zone.x);
        if (dist < zone.radius) {
          const blend = 0.5 * (1 + Math.cos((Math.PI * dist) / zone.radius));
          speed = speed * (1 - blend) + zone.factor * blend;
        }
      }

      totalWeight += dx / speed;
      cumTime.push(totalWeight);
    }

    return {
      steps,
      xMin: stage.xMin,
      xMax: stage.xMax,
      cumTime: cumTime.map((t) => t / totalWeight)
    };
  }

  sampleWarpedX(stageIndex, normalizedT) {
    const table = this.stageTables[stageIndex];
    const t = Math.max(0, Math.min(1, normalizedT));

    let low = 0;
    let high = table.steps;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (table.cumTime[mid] < t) low = mid + 1;
      else high = mid;
    }

    const idx = Math.max(1, low);
    const t0 = table.cumTime[idx - 1];
    const t1 = table.cumTime[idx];
    const frac = t1 > t0 ? (t - t0) / (t1 - t0) : 0;
    const u = (idx - 1 + frac) / table.steps;

    return table.xMin + (table.xMax - table.xMin) * u;
  }

  lerpRgba(c1, c2, t) {
    const k = Math.max(0, Math.min(1, t));
    const r = Math.round(c1[0] + (c2[0] - c1[0]) * k);
    const g = Math.round(c1[1] + (c2[1] - c1[1]) * k);
    const b = Math.round(c1[2] + (c2[2] - c1[2]) * k);
    const a = +(c1[3] + (c2[3] - c1[3]) * k).toFixed(3);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }

  easeInOutCubic(p) {
    return p < 0.5
      ? 4 * p * p * p
      : 1 - Math.pow(-2 * p + 2, 3) / 2;
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.resetCycle();
    this.lastTimestamp = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  resetCycle() {
    this.elapsed = 0;
    this.intersections = [];
    this.triggeredEvents.clear();
    this.shockwaves = [];
    this.lightnings = [];
    this.zoomOutStartCam = null;
    this.camX = 0;
    this.camY = 1.15;
    this.camScale = this.getResponsiveScale(115);
  }

  getResponsiveScale(baseScale) {
    const factor = this.width / 390;
    return baseScale * Math.min(1.5, Math.max(0.85, factor));
  }

  worldToScreen(wx, wy) {
    return {
      x: this.width * 0.5 + (wx - this.camX) * this.camScale,
      y: this.height * 0.52 - (wy - this.camY) * this.camScale
    };
  }

  triggerShockwave(wx, wy, maxRadius = 210, maxAge = 1.4) {
    this.shockwaves.push({ wx, wy, maxRadius, age: 0, maxAge });
  }

  triggerLightning(wx, wy) {
    const bolts = [];
    const boltCount = 6;

    for (let i = 0; i < boltCount; i++) {
      const baseAngle = (Math.PI * 2 * i) / boltCount + (Math.random() - 0.5) * 0.45;
      const length = 140 + Math.random() * 170;
      const segments = 10;
      const points = [{ dx: 0, dy: 0 }];

      for (let s = 1; s <= segments; s++) {
        const progress = s / segments;
        const jitter = (Math.random() - 0.5) * 30 * Math.sin(progress * Math.PI);
        const perpAngle = baseAngle + Math.PI / 2;
        points.push({
          dx: Math.cos(baseAngle) * length * progress + Math.cos(perpAngle) * jitter,
          dy: Math.sin(baseAngle) * length * progress + Math.sin(perpAngle) * jitter
        });
      }
      bolts.push(points);
    }

    this.lightnings.push({ wx, wy, bolts, age: 0, maxAge: 0.95 });
  }

  acosh(val) {
    return Math.log(val + Math.sqrt(val * val - 1));
  }

  loop(timestamp) {
    if (!this.running) return;
    const dt = Math.min(0.05, Math.max(0.001, (timestamp - this.lastTimestamp) / 1000));
    this.lastTimestamp = timestamp;

    this.update(dt);
    this.render(dt);

    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    this.elapsed += dt;

    if (this.elapsed >= this.totalLoopDuration) {
      this.resetCycle();
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      this.shockwaves[i].age += dt;
      if (this.shockwaves[i].age >= this.shockwaves[i].maxAge) {
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      this.lightnings[i].age += dt;
      if (this.lightnings[i].age >= this.lightnings[i].maxAge) {
        this.lightnings.splice(i, 1);
      }
    }
  }

  getTimelineState() {
    let t = this.elapsed;

    for (let i = 0; i < this.stages.length; i++) {
      const st = this.stages[i];
      if (t <= st.duration) {
        return {
          phase: "drawing",
          stageIndex: i,
          currentX: this.sampleWarpedX(i, t / st.duration)
        };
      }
      t -= st.duration;
    }

    if (t <= this.zoomOutDuration) {
      const progress = t / this.zoomOutDuration;
      return {
        phase: "zoomout",
        stageIndex: this.stages.length - 1,
        zoomOutProgress: this.easeInOutCubic(progress)
      };
    }

    return {
      phase: "hold",
      stageIndex: this.stages.length - 1,
      zoomOutProgress: 1
    };
  }

  checkStageIntersections(stageIndex, currentX) {
    const st = this.stages[stageIndex];

    if (st.c === 1.8) {
      if (currentX >= 0 && !this.triggeredEvents.has("near-miss-0")) {
        this.triggeredEvents.add("near-miss-0");
        this.triggerShockwave(0, 0.9, 155, 1.1);
      }
    }

    if (st.c === 2.0) {
      if (currentX >= 0 && !this.triggeredEvents.has("tangent-0")) {
        this.triggeredEvents.add("tangent-0");
        this.intersections.push({ x: 0, y: 1 });
        this.triggerShockwave(0, 1, 210, 1.4);
      }
    }

    if (st.c > 2.0) {
      const yInt = st.c / 2;
      const xInt = this.acosh(yInt);

      const leftKey = `int-left-${stageIndex}`;
      if (currentX >= -xInt && !this.triggeredEvents.has(leftKey)) {
        this.triggeredEvents.add(leftKey);
        this.intersections.push({ x: -xInt, y: yInt });
      }

      const rightKey = `int-right-${stageIndex}`;
      if (currentX >= xInt && !this.triggeredEvents.has(rightKey)) {
        this.triggeredEvents.add(rightKey);
        this.intersections.push({ x: xInt, y: yInt });
        this.triggerLightning(xInt, yInt);
      }
    }
  }

  updateCamera(state, dt) {
    if (state.phase === "drawing") {
      this.zoomOutStartCam = null;
      const st = this.stages[state.stageIndex];
      let targetX = 0;
      let targetY = st.camY;
      let targetScale = this.getResponsiveScale(st.zoom);

      if (st.follow) {
        const x = state.currentX;
        const yPink = Math.cosh(x);
        const yGreen = st.c - Math.cosh(x);

        // Transisi zoom-in halus tanpa lompatan patah di tepi layar
        const edgeBlend = this.smoothstep(2.35, 3.15, Math.abs(x));
        const rawTargetX = Math.max(-2.35, Math.min(2.35, x * 0.92));

        const verticalGap = Math.abs(yGreen - yPink);
        const rawTargetY = verticalGap > 3.6
          ? Math.min(yPink + 1.1, 4.8)
          : Math.min((yPink + yGreen) * 0.5, 5.3);

        const closeScale = this.getResponsiveScale(st.zoom);
        const wideScale = this.getResponsiveScale(st.zoom * 0.74);

        targetX = rawTargetX * (1 - edgeBlend * 0.35);
        targetY = rawTargetY * (1 - edgeBlend) + 3.2 * edgeBlend;
        targetScale = closeScale * (1 - edgeBlend) + wideScale * edgeBlend;
      }

      const smooth = 1 - Math.exp(-5.2 * dt);
      this.camX += (targetX - this.camX) * smooth;
      this.camY += (targetY - this.camY) * smooth;
      this.camScale += (targetScale - this.camScale) * smooth;

    } else {
      if (!this.zoomOutStartCam) {
        this.zoomOutStartCam = {
          x: this.camX,
          y: this.camY,
          scale: this.camScale
        };
      }

      const fullViewHeight = 13.5;
      const fullViewWidth = 6.2;
      const scaleY = (this.height * 0.54) / fullViewHeight;
      const scaleX = (this.width * 0.88) / fullViewWidth;

      const finalX = 0;
      const finalY = 2.4;
      const finalScale = Math.min(scaleX, scaleY);

      const p = state.zoomOutProgress;
      this.camX = this.zoomOutStartCam.x + (finalX - this.zoomOutStartCam.x) * p;
      this.camY = this.zoomOutStartCam.y + (finalY - this.zoomOutStartCam.y) * p;
      this.camScale = this.zoomOutStartCam.scale + (finalScale - this.zoomOutStartCam.scale) * p;

      if (p > 0.45 && !this.triggeredEvents.has("final-shockwave")) {
        this.triggeredEvents.add("final-shockwave");
        this.triggerShockwave(0, 3.5, 300, 1.6);
      }

      if (p > 0.82 && !this.hasTriggeredEnding) {
        this.hasTriggeredEnding = true;
        if (typeof this.onFirstZoomOutComplete === "function") {
          this.onFirstZoomOutComplete();
        }
      }
    }
  }

  drawGrid() {
    const ctx = this.ctx;
    const candidateSteps = [0.2, 0.5, 1, 2, 5];
    const step = candidateSteps.find((s) => s * this.camScale >= 48) || 5;
    const subStep = step / 2;

    const leftWorld = this.camX - (this.width * 0.5) / this.camScale;
    const rightWorld = this.camX + (this.width * 0.5) / this.camScale;
    const topWorld = this.camY + (this.height * 0.52) / this.camScale;
    const bottomWorld = this.camY - (this.height * 0.48) / this.camScale;

    ctx.strokeStyle = "rgba(56, 84, 150, 0.1)";
    ctx.lineWidth = 1;
    ctx.beginPath();

    const startSubX = Math.floor(leftWorld / subStep) * subStep;
    for (let x = startSubX; x <= rightWorld; x += subStep) {
      const sx = Math.round(this.worldToScreen(x, 0).x) + 0.5;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, this.height);
    }

    const startSubY = Math.floor(bottomWorld / subStep) * subStep;
    for (let y = startSubY; y <= topWorld; y += subStep) {
      const sy = Math.round(this.worldToScreen(0, y).y) + 0.5;
      ctx.moveTo(0, sy);
      ctx.lineTo(this.width, sy);
    }
    ctx.stroke();

    ctx.strokeStyle = "rgba(68, 102, 178, 0.24)";
    ctx.beginPath();

    const startX = Math.floor(leftWorld / step) * step;
    for (let x = startX; x <= rightWorld; x += step) {
      const sx = Math.round(this.worldToScreen(x, 0).x) + 0.5;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, this.height);
    }

    const startY = Math.floor(bottomWorld / step) * step;
    for (let y = startY; y <= topWorld; y += step) {
      const sy = Math.round(this.worldToScreen(0, y).y) + 0.5;
      ctx.moveTo(0, sy);
      ctx.lineTo(this.width, sy);
    }
    ctx.stroke();

    const origin = this.worldToScreen(0, 0);
    const ox = Math.round(origin.x) + 0.5;
    const oy = Math.round(origin.y) + 0.5;

    ctx.strokeStyle = "rgba(115, 158, 240, 0.55)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, oy);
    ctx.lineTo(this.width, oy);
    ctx.moveTo(ox, 0);
    ctx.lineTo(ox, this.height);
    ctx.stroke();

    ctx.fillStyle = "rgba(148, 175, 226, 0.55)";
    ctx.font = '11px "Plus Jakarta Sans", sans-serif';

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let x = startX; x <= rightWorld; x += step) {
      if (Math.abs(x) < 1e-4) continue;
      const sx = this.worldToScreen(x, 0).x;
      const labelY = Math.min(Math.max(origin.y + 6, 8), this.height - 20);
      ctx.fillText(Number(x.toFixed(1)).toString(), sx, labelY);
    }

    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let y = startY; y <= topWorld; y += step) {
      if (Math.abs(y) < 1e-4) continue;
      const sy = this.worldToScreen(0, y).y;
      const labelX = Math.min(Math.max(origin.x - 8, 28), this.width - 8);
      ctx.fillText(Number(y.toFixed(1)).toString(), labelX, sy);
    }
  }

  drawCurveSegment(fn, xStart, xEnd, coreColor, glowColor, coreWidth) {
    // Potong penggambaran hanya pada rentang layar yang terlihat agar tetap halus & ringan
    const visLeft = this.camX - (this.width * 0.56) / this.camScale;
    const visRight = this.camX + (this.width * 0.56) / this.camScale;
    const drawStart = Math.max(xStart, visLeft);
    const drawEnd = Math.min(xEnd, visRight);

    if (drawEnd <= drawStart) return;

    const ctx = this.ctx;
    const samples = 220;
    const dx = (drawEnd - drawStart) / samples;

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const wx = drawStart + i * dx;
      const pt = this.worldToScreen(wx, fn(wx));
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }

    if (glowColor) {
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = coreWidth + 5.5;
      ctx.stroke();
    }

    ctx.strokeStyle = coreColor;
    ctx.lineWidth = coreWidth;
    ctx.stroke();
  }

  drawTipAndLabel(wx, wy, coreColor, glowColor, labelText, offsetY) {
    const ctx = this.ctx;
    const pt = this.worldToScreen(wx, wy);

    if (pt.x < -30 || pt.x > this.width + 30 || pt.y < -50 || pt.y > this.height + 50) return;

    ctx.fillStyle = glowColor;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 1.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = 'italic 600 16px "Cormorant Garamond", Georgia, serif';
    ctx.fillStyle = coreColor;
    ctx.textBaseline = "middle";

    if (pt.x > this.width - 125) {
      ctx.textAlign = "right";
      ctx.fillText(labelText, pt.x - 12, pt.y + offsetY);
    } else {
      ctx.textAlign = "left";
      ctx.fillText(labelText, pt.x + 12, pt.y + offsetY);
    }
  }

  drawEffects() {
    const ctx = this.ctx;

    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      const progress = sw.age / sw.maxAge;
      const pt = this.worldToScreen(sw.wx, sw.wy);
      const radius = progress * sw.maxRadius;
      const alpha = (1 - progress) * 0.72;

      ctx.strokeStyle = `rgba(210, 230, 255, ${alpha})`;
      ctx.lineWidth = 3.5 * (1 - progress) + 1;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (let i = 0; i < this.lightnings.length; i++) {
      const lt = this.lightnings[i];
      const progress = lt.age / lt.maxAge;
      const pulse = 0.72 + 0.28 * Math.sin(lt.age * 55);
      const alpha = (1 - progress) * 0.85 * pulse;
      const pt = this.worldToScreen(lt.wx, lt.wy);

      ctx.strokeStyle = `rgba(215, 235, 255, ${alpha})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();

      for (let b = 0; b < lt.bolts.length; b++) {
        const bolt = lt.bolts[b];
        for (let idx = 0; idx < bolt.length; idx++) {
          const bx = pt.x + bolt[idx].dx;
          const by = pt.y + bolt[idx].dy;
          if (idx === 0) ctx.moveTo(bx, by);
          else ctx.lineTo(bx, by);
        }
      }
      ctx.stroke();
    }

    for (let i = 0; i < this.intersections.length; i++) {
      const node = this.intersections[i];
      const pt = this.worldToScreen(node.x, node.y);

      ctx.fillStyle = "rgba(255, 126, 179, 0.28)";
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(pt.x - 7, pt.y);
      ctx.lineTo(pt.x + 7, pt.y);
      ctx.moveTo(pt.x, pt.y - 7);
      ctx.lineTo(pt.x, pt.y + 7);
      ctx.stroke();
    }
  }

  render(dt) {
    const ctx = this.ctx;

    ctx.fillStyle = "#080a12";
    ctx.fillRect(0, 0, this.width, this.height);

    const state = this.getTimelineState();
    if (state.phase === "drawing") {
      this.checkStageIntersections(state.stageIndex, state.currentX);
    }
    this.updateCamera(state, dt);

    this.drawGrid();

    const greenActive = [46, 229, 133, 1.0];
    const greenActiveGlow = [46, 229, 133, 0.22];
    const greenMuted = [78, 138, 124, 0.62];
    const greenMutedGlow = [78, 138, 124, 0.0];

    const pinkActive = [255, 46, 126, 1.0];
    const pinkActiveGlow = [255, 46,126, 0.24];
    const pinkMuted = [156, 78, 110, 0.52];
    const pinkMutedGlow = [156, 78, 110, 0.0];

    if (state.phase === "drawing") {
      // Jejak hijau tahap sebelumnya memudar cepat ke abu-abu
      for (let i = 0; i < state.stageIndex; i++) {
        const prev = this.stages[i];
        const ageSinceEnd = this.elapsed - this.stageEndTimes[i];
        const fadeT = Math.min(1, Math.max(0, ageSinceEnd / this.colorFadeDuration));

        const strokeCol = this.lerpRgba(greenActive, greenMuted, fadeT);
        const glowCol = fadeT < 1 ? this.lerpRgba(greenActiveGlow, greenMutedGlow, fadeT) : null;
        const width = 2.5 - 0.5 * fadeT;

        this.drawCurveSegment(
          (x) => prev.c - Math.cosh(x),
          prev.xMin,
          prev.xMax,
          strokeCol,
          glowCol,
          width
        );
      }

      // Jejak abu-abu untuk kurva pink setelah tahap pertama selesai
      if (state.stageIndex > 0) {
        const prevStageIdx = state.stageIndex - 1;
        const ageSinceEnd = this.elapsed - this.stageEndTimes[prevStageIdx];
        const fadeT = Math.min(1, Math.max(0, ageSinceEnd / this.colorFadeDuration));

        const pinkStroke = this.lerpRgba(pinkActive, pinkMuted, fadeT);
        const pinkGlow = fadeT < 1 ? this.lerpRgba(pinkActiveGlow, pinkMutedGlow, fadeT) : null;
        const pinkWidth = 2.7 - 0.6 * fadeT;

        this.drawCurveSegment(
          (x) => Math.cosh(x),
          -3.5,
          3.5,
          pinkStroke,
          pinkGlow,
          pinkWidth
        );
      }

      const activeStage = this.stages[state.stageIndex];
      const curX = state.currentX;

      this.drawCurveSegment(
        (x) => activeStage.c - Math.cosh(x),
        activeStage.xMin,
        curX,
        "#2ee585",
        "rgba(46, 229, 133, 0.22)",
        2.5
      );

      this.drawCurveSegment(
        (x) => Math.cosh(x),
        activeStage.xMin,
        curX,
        "#ff2e7e",
        "rgba(255, 46, 126, 0.24)",
        2.7
      );

      this.drawEffects();

      this.drawTipAndLabel(curX, Math.cosh(curX), "#ff4d94", "rgba(255, 46, 126, 0.28)", "y = cosh x", -8);
      this.drawTipAndLabel(curX, activeStage.c - Math.cosh(curX), "#39f090", "rgba(46, 229, 133, 0.25)", activeStage.label, 10);

    } else {
      for (let i = 0; i < this.stages.length - 1; i++) {
        const st = this.stages[i];
        this.drawCurveSegment(
          (x) => st.c - Math.cosh(x),
          st.xMin,
          st.xMax,
          "rgba(78, 138, 124, 0.62)",
          null,
          2.0
        );
      }

      const lastStage = this.stages[this.stages.length - 1];
      this.drawCurveSegment(
        (x) => lastStage.c - Math.cosh(x),
        lastStage.xMin,
        lastStage.xMax,
        "#2ee585",
        "rgba(46, 229, 133, 0.22)",
        2.5
      );

      this.drawCurveSegment(
        (x) => Math.cosh(x),
        -3.5,
        3.5,
        "#ff2e7e",
        "rgba(255, 46, 126, 0.24)",
        2.7
      );

      this.drawEffects();
    }

    const timeRemaining = this.totalLoopDuration - this.elapsed;
    if (timeRemaining < 0.7) {
      const fadeAlpha = 1 - Math.max(0, timeRemaining / 0.7);
      ctx.fillStyle = `rgba(8, 10, 18, ${fadeAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, this.width, this.height);
    } else if (this.elapsed < 0.5) {
      const fadeAlpha = 1 - this.elapsed / 0.5;
      ctx.fillStyle = `rgba(8, 10, 18, ${fadeAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }
}