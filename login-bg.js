(function () {
  "use strict";

  const bgLayer = document.getElementById("word-tunnel-layer");
  const auroraParallax = document.getElementById("aurora-parallax");
  const canvas = document.getElementById("word-tunnel-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const STUDY_WORDS = [
    "PYQ", "Notes", "Syllabus", "Important Questions", "Assignments",
    "Semester", "Data Structures", "Cryptography", "RGPV", "Exam",
    "Revise", "Score", "Learn", "Share", "Excel", "FreeMarks",
    "CGPA", "Unit 1", "Viva", "Lab file", "Practical", "Mid-sem",
    "End-sem", "Internals", "Attendance", "Timetable", "Question bank",
    "Solutions", "Unit test", "Operating Systems", "DBMS",
    "Computer Networks", "Algorithms", "Previous Year", "Formula Sheet",
    "Cheat Sheet", "Mock Test", "Viva Prep", "Lab Manual",
    "Reference Book", "Topper Notes", "Quick Revision", "One Shot",
    "O(n log n)", "\u2211 x\u1d62 / n", "\u0394y / \u0394x", "\u222b f(x)dx", "a\u00b2 + b\u00b2 = c\u00b2",
    "P(A|B)", "Big-O", "BFS / DFS", "AVL Tree", "Dijkstra", "\u03c0 \u2248 3.14", "f(x) = x\u00b2"
  ];

  const STUDENT_GRAPHS = [
    "line-chart", "bar-chart", "tree-graph", "sine-wave",
    "pie-ring", "venn", "triangle", "open-book"
  ];

  const CYBER_WORDS = [
    "RSA", "AES", "XOR", "SHA-256", "hash", "firewall", "phishing",
    "404", "sudo", "root", "encrypt", "decrypt", "ping", "port 443",
    "null", "0101", "TLS 1.3", "HTTPS", "SSH", "JWT", "OAuth",
    "SQLi", "XSS", "CTF", "0x1F", "localhost", "127.0.0.1",
    "TCP/IP", "packet", "chmod 777"
  ];

  const CAMPUS_WORDS = [
    "canteen", "samosa", "chai", "maggi", "cold coffee", "library",
    "back bench", "proxy", "bunk", "last bench", "hostel", "mess",
    "bus time", "wifi?", "charger?", "assignment copy", "group project",
    "free period", "farewell", "fest", "placement", "bag bhari",
    "notes xerox", "printout", "chai break", "front row", "late entry",
    "ID card?", "pen hai?", "extra sheet", "attendance 75%",
    "seminar hall", "auditorium", "tech fest", "hackathon",
    "project viva", "submission today", "bus miss"
  ];

  const FUNNY_WORDS = [
    "padh le", "likh le", "ab to padh le", "kal se pakka", "bas ek chapter",
    "syllabus kitna hai", "PYQ dekh le", "8 CGPA chahiye", "attendance?",
    "backlog nahi chahiye", "rat le", "revise kar", "last night prep",
    "chai + notes", "bas 2 ghante", "sab important hai", "topper ban ja",
    "dekh liya kya?", "submit kar diya?", "internals aa gaye",
    "bhai notes bhej", "aaj pakka padhunga", "exam kal hai", "mast padh",
    "canteen chalein?", "proxy laga de", "sir aa gaye", "kal bunk",
    "paper out of syllabus", "33 marks bas", "pass ho jaunga",
    "phone rakh de", "ek aur samosa", "group mein bhej", "copy kar le",
    "jugaad", "bhai help kar", "kitne marks aaye?", "bas yahi aaya tha",
    "kal pakka", "bhai pass karwa de", "neend aa rahi hai", "chai pila de",
    "sir dekh rahe hain", "kuch nahi padha", "all nighter", "PDF bhej na",
    "important bata de", "marks mil jayenge", "abhi start kiya",
    "last unit bachi hai", "paper easy aaye", "bhagwan bharose", "10 min aur"
  ];

  const DOODLE_SYMBOLS = ["\u2713", "?", "!", "+", "=", "%"];

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  const isLowEnd = navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let words = [];
  const ambientStars = [];
  let rafId = null;
  let lastTime = 0;
  let mouseX = -9999;
  let mouseY = -9999;
  let targetNormX = 0;
  let targetNormY = 0;
  let currNormX = 0;
  let currNormY = 0;
  let idleTimer = null;

  function isLoginActive() {
    const loginView = document.getElementById("loginView");
    return Boolean(loginView && !loginView.classList.contains("hidden"));
  }

  function isDarkTheme() {
    return document.documentElement.getAttribute("data-theme") === "dark" ||
      document.documentElement.classList.contains("dark");
  }

  function rand(min, max) {
    return Math.random() * (max - min) + min;
  }

  function pickFontStyle(category) {
    if (category === "cyber") {
      return Math.random() < 0.25 ? "italic-mono" : "mono";
    }
    const r = Math.random();
    if (category === "funny") {
      if (r < 0.42) return "handwritten";
      if (r < 0.68) return "display";
      if (r < 0.86) return "serif-italic";
      return "sans-italic";
    }
    if (category === "campus") {
      if (r < 0.34) return "handwritten";
      if (r < 0.66) return "display";
      if (r < 0.85) return "serif-italic";
      return "sans-italic";
    }
    if (r < 0.40) return "display";
    if (r < 0.68) return "serif-italic";
    if (r < 0.84) return "handwritten";
    return "sans-italic";
  }

  function pickEntry() {
    const r = Math.random();
    if (r < 0.14) {
      return {
        text: "",
        graphType: STUDENT_GRAPHS[Math.floor(Math.random() * STUDENT_GRAPHS.length)],
        fontStyle: "display"
      };
    }
    if (r < 0.21) {
      return {
        text: DOODLE_SYMBOLS[Math.floor(Math.random() * DOODLE_SYMBOLS.length)],
        graphType: null,
        fontStyle: pickFontStyle("study")
      };
    }
    if (r < 0.36) {
      return {
        text: CYBER_WORDS[Math.floor(Math.random() * CYBER_WORDS.length)],
        graphType: null,
        fontStyle: pickFontStyle("cyber")
      };
    }
    if (r < 0.56) {
      return {
        text: CAMPUS_WORDS[Math.floor(Math.random() * CAMPUS_WORDS.length)],
        graphType: null,
        fontStyle: pickFontStyle("campus")
      };
    }
    if (r < 0.81) {
      const text = FUNNY_WORDS[Math.floor(Math.random() * FUNNY_WORDS.length)];
      return {
        text: Math.random() < 0.14 ? text.toUpperCase() : text,
        graphType: null,
        fontStyle: pickFontStyle("funny")
      };
    }
    return {
      text: STUDY_WORDS[Math.floor(Math.random() * STUDY_WORDS.length)],
      graphType: null,
      fontStyle: pickFontStyle("study")
    };
  }

  function getTargetCount() {
    if (width < 768) {
      return isLowEnd ? 32 : 38;
    }
    return isLowEnd ? 80 : 104;
  }

  function getDotCount() {
    if (width < 768 || isLowEnd) return 16;
    return Math.floor(rand(22, 36));
  }

  function createDots(count, textLen) {
    const dots = [];
    const halfW = Math.min(textLen * 4.5, 68);
    for (let i = 0; i < count; i++) {
      const scatterAngle = rand(0, Math.PI * 2);
      const speed = rand(28, 95);
      dots.push({
        ox: rand(-halfW, halfW),
        oy: rand(-8, 8),
        vx: Math.cos(scatterAngle) * speed,
        vy: Math.sin(scatterAngle) * speed,
        gravity: rand(14, 38),
        size: rand(1.1, 2.5)
      });
    }
    return dots;
  }

  function createWord(randomProgress) {
    const isMobile = width < 768;
    const entry = pickEntry();

    const layerRoll = Math.random();
    let layer = "far";
    let baseSize = isMobile ? rand(9, 12) : rand(10, 13);
    let duration = rand(14000, 20000);
    let maxScale = rand(1.6, 2.1);
    let alphaFactor = 0.72;

    if (layerRoll > 0.8) {
      layer = "near";
      baseSize = isMobile ? rand(13, 16) : rand(15, 20);
      duration = rand(8000, 13000);
      maxScale = rand(2.6, 3.1);
      alphaFactor = 1.0;
    } else if (layerRoll > 0.45) {
      layer = "mid";
      baseSize = isMobile ? rand(11, 14) : rand(12, 16);
      duration = rand(11000, 16500);
      maxScale = rand(2.1, 2.6);
      alphaFactor = 0.88;
    }

    if (entry.fontStyle === "handwritten") {
      baseSize *= 1.24;
    } else if (entry.fontStyle === "serif-italic") {
      baseSize *= 1.06;
    }

    const angle = rand(0, Math.PI * 2);
    const startSpread = Math.min(width, height) * 0.22;
    const maxTravel = Math.hypot(width, height) * (layer === "near" ? 0.56 : 0.50);

    return {
      text: entry.text,
      graphType: entry.graphType,
      fontStyle: entry.fontStyle,
      layer: layer,
      angle: angle,
      startX: rand(-startSpread, startSpread),
      startY: rand(-startSpread, startSpread),
      travel: rand(maxTravel * 0.38, maxTravel * 0.96),
      baseSize: baseSize,
      maxScale: maxScale,
      rotation: rand(-10, 10) * (Math.PI / 180),
      duration: duration,
      progress: randomProgress ? rand(0.02, 0.92) : 0,
      maxAlphaDark: rand(0.09, 0.18) * alphaFactor,
      maxAlphaLight: rand(0.10, 0.20) * alphaFactor,
      isAccent: Math.random() < 0.24,
      accentViolet: Math.random() < 0.45,
      glowBeforeDisperse: Math.random() < 0.20,
      dots: createDots(getDotCount(), entry.graphType ? 10 : entry.text.length)
    };
  }

  function createAmbientStar() {
    return {
      nx: Math.random(),
      ny: Math.random(),
      vx: rand(-0.008, 0.008),
      vy: rand(-0.012, -0.003),
      r: rand(0.9, 2.0),
      phase: rand(0, Math.PI * 2),
      speed: rand(0.0012, 0.0026),
      isAccent: Math.random() < 0.35
    };
  }

  function syncWordCount() {
    const target = getTargetCount();
    while (words.length < target) {
      words.push(createWord(true));
    }
    if (words.length > target) {
      words.length = target;
    }
    const starTarget = width < 768 ? 24 : 56;
    while (ambientStars.length < starTarget) {
      ambientStars.push(createAmbientStar());
    }
    if (ambientStars.length > starTarget) {
      ambientStars.length = starTarget;
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    syncWordCount();
    if (reducedMotionQuery.matches && isLoginActive()) {
      drawFrame(0);
    }
  }

  function getColor(item, alpha, dark) {
    if (dark) {
      if (item.isAccent) {
        return item.accentViolet
          ? "rgba(139, 132, 255, " + alpha.toFixed(3) + ")"
          : "rgba(114, 135, 255, " + alpha.toFixed(3) + ")";
      }
      return "rgba(241, 245, 249, " + alpha.toFixed(3) + ")";
    }
    if (item.isAccent) {
      return item.accentViolet
        ? "rgba(91, 87, 245, " + alpha.toFixed(3) + ")"
        : "rgba(59, 91, 255, " + alpha.toFixed(3) + ")";
    }
    return "rgba(51, 65, 85, " + alpha.toFixed(3) + ")";
  }

  function smoothstep(t) {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  }

  function drawStudentGraph(graphType, size, color) {
    const s = size * 1.45;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (graphType === "line-chart") {
      ctx.beginPath();
      ctx.moveTo(-s, -s * 0.75);
      ctx.lineTo(-s, s * 0.75);
      ctx.lineTo(s, s * 0.75);
      ctx.stroke();
      const pts = [[-s * 0.8, s * 0.45], [-s * 0.25, s * 0.1], [s * 0.3, -s * 0.2], [s * 0.85, -s * 0.6]];
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
      ctx.stroke();
      for (let k = 0; k < pts.length; k++) {
        ctx.beginPath();
        ctx.arc(pts[k][0], pts[k][1], 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (graphType === "bar-chart") {
      ctx.beginPath();
      ctx.moveTo(-s, s * 0.75);
      ctx.lineTo(s, s * 0.75);
      ctx.stroke();
      const heights = [0.45, 0.75, 0.6, 1.05];
      const bw = s * 0.32;
      for (let k = 0; k < 4; k++) {
        const bx = -s * 0.82 + k * s * 0.46;
        const bh = s * heights[k];
        ctx.strokeRect(bx, s * 0.75 - bh, bw, bh);
      }
    } else if (graphType === "tree-graph") {
      const nodes = [[0, -s * 0.7], [-s * 0.55, 0], [s * 0.55, 0], [-s * 0.85, s * 0.7], [-s * 0.25, s * 0.7]];
      const edges = [[0, 1], [0, 2], [1, 3], [1, 4]];
      ctx.beginPath();
      for (let k = 0; k < edges.length; k++) {
        const a = nodes[edges[k][0]];
        const b = nodes[edges[k][1]];
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
      }
      ctx.stroke();
      for (let k = 0; k < nodes.length; k++) {
        ctx.beginPath();
        ctx.arc(nodes[k][0], nodes[k][1], 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (graphType === "sine-wave") {
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      ctx.lineTo(s, 0);
      ctx.moveTo(-s * 0.85, -s * 0.65);
      ctx.lineTo(-s * 0.85, s * 0.65);
      ctx.stroke();
      ctx.beginPath();
      for (let k = 0; k <= 20; k++) {
        const wx = -s * 0.85 + (k / 20) * (s * 1.7);
        const wy = Math.sin((k / 20) * Math.PI * 2) * (s * 0.52);
        if (k === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    } else if (graphType === "pie-ring") {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -s * 0.72);
      ctx.moveTo(0, 0);
      ctx.lineTo(s * 0.62, s * 0.36);
      ctx.stroke();
    } else if (graphType === "venn") {
      ctx.beginPath();
      ctx.arc(-s * 0.34, 0, s * 0.58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s * 0.34, 0, s * 0.58, 0, Math.PI * 2);
      ctx.stroke();
    } else if (graphType === "triangle") {
      ctx.beginPath();
      ctx.moveTo(-s * 0.75, s * 0.65);
      ctx.lineTo(-s * 0.75, -s * 0.65);
      ctx.lineTo(s * 0.75, s * 0.65);
      ctx.closePath();
      ctx.stroke();
      ctx.strokeRect(-s * 0.75, s * 0.42, s * 0.23, s * 0.23);
    } else if (graphType === "open-book") {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.42);
      ctx.quadraticCurveTo(-s * 0.5, -s * 0.65, -s * 0.9, -s * 0.42);
      ctx.lineTo(-s * 0.9, s * 0.48);
      ctx.quadraticCurveTo(-s * 0.45, s * 0.3, 0, s * 0.52);
      ctx.quadraticCurveTo(s * 0.45, s * 0.3, s * 0.9, s * 0.48);
      ctx.lineTo(s * 0.9, -s * 0.42);
      ctx.quadraticCurveTo(s * 0.5, -s * 0.65, 0, -s * 0.42);
      ctx.moveTo(0, -s * 0.42);
      ctx.lineTo(0, s * 0.52);
      ctx.stroke();
    }
  }

  function drawFrame(dt) {
    ctx.clearRect(0, 0, width, height);
    const dark = isDarkTheme();
    const isReduced = reducedMotionQuery.matches;
    const cx = width * 0.5;
    const cy = height * 0.5;
    const parallaxEnabled = !isReduced && width >= 768 && finePointerQuery.matches;

    if (parallaxEnabled && dt > 0) {
      const lerp = 1 - Math.pow(1 - 0.06, dt / 16.667);
      currNormX += (targetNormX - currNormX) * lerp;
      currNormY += (targetNormY - currNormY) * lerp;
      if (auroraParallax) {
        auroraParallax.style.transform =
          "translate3d(" + (-currNormX * 10).toFixed(2) + "px, " + (-currNormY * 10).toFixed(2) + "px, 0)";
      }
    } else {
      currNormX = 0;
      currNormY = 0;
      if (auroraParallax) {
        auroraParallax.style.transform = "translate3d(0, 0, 0)";
      }
    }

    for (let s = 0; s < ambientStars.length; s++) {
      const st = ambientStars[s];
      if (dt > 0 && !isReduced) {
        st.nx += st.vx * (dt / 1000);
        st.ny += st.vy * (dt / 1000);
        st.phase += st.speed * dt;
        if (st.ny < -0.02) st.ny = 1.02;
        if (st.nx < -0.02) st.nx = 1.02;
        if (st.nx > 1.02) st.nx = -0.02;
      }
      const twinkle = 0.5 + 0.5 * Math.sin(st.phase);
      const sa = (dark ? 0.14 : 0.16) + twinkle * (dark ? 0.22 : 0.18);
      const sx = st.nx * width - currNormX * 10;
      const sy = st.ny * height - currNormY * 10;
      ctx.fillStyle = dark
        ? (st.isAccent ? "rgba(139, 132, 255, " + sa.toFixed(3) + ")" : "rgba(226, 232, 240, " + sa.toFixed(3) + ")")
        : (st.isAccent ? "rgba(59, 91, 255, " + sa.toFixed(3) + ")" : "rgba(71, 85, 105, " + sa.toFixed(3) + ")");
      ctx.beginPath();
      ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < words.length; i++) {
      const item = words[i];
      if (dt > 0 && !isReduced) {
        item.progress += dt / item.duration;
        if (item.progress >= 1) {
          words[i] = createWord(false);
          continue;
        }
      }

      const p = isReduced ? Math.min(item.progress, 0.62) : item.progress;
      const easeOut = 1 - Math.pow(1 - p, 1.45);
      const scale = 0.42 + (item.maxScale - 0.42) * easeOut;
      const dist = item.travel * easeOut;
      const parallaxDepth = item.layer === "near" ? 28 : (item.layer === "mid" ? 16 : 8);

      const x = cx + item.startX + Math.cos(item.angle) * dist - currNormX * parallaxDepth;
      const y = cy + item.startY + Math.sin(item.angle) * dist - currNormY * parallaxDepth;

      const baseAlpha = dark ? item.maxAlphaDark : item.maxAlphaLight;
      const maxAlpha = item.layer === "far" ? baseAlpha * 0.88 : baseAlpha;

      if (p < 0.78) {
        const fadeIn = p < 0.20 ? smoothstep(p / 0.20) : 1;
        const fadeOut = (!isReduced && p > 0.68) ? (1 - smoothstep((p - 0.68) / 0.10)) : 1;
        const glowBoost = (!isReduced && item.glowBeforeDisperse && p > 0.56)
          ? 1 + 0.35 * Math.sin(Math.min(1, (p - 0.56) / 0.20) * Math.PI)
          : 1;
        const alpha = Math.min(0.24, maxAlpha * fadeIn * fadeOut * glowBoost);

        if (alpha > 0.002) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(item.rotation);
          ctx.scale(scale, scale);

          const color = getColor(item, alpha, dark);
          if (item.graphType) {
            drawStudentGraph(item.graphType, item.baseSize, color);
          } else {
            let fontStr = 'italic 500 ' + item.baseSize + 'px "Plus Jakarta Sans", sans-serif';
            if (item.fontStyle === "handwritten") {
              fontStr = '600 ' + item.baseSize + 'px "Caveat", cursive';
            } else if (item.fontStyle === "display") {
              fontStr = '600 ' + item.baseSize + 'px "Space Grotesk", sans-serif';
            } else if (item.fontStyle === "serif-italic") {
              fontStr = 'italic 500 ' + item.baseSize + 'px "Playfair Display", serif';
            } else if (item.fontStyle === "mono") {
              fontStr = '500 ' + item.baseSize + 'px "JetBrains Mono", monospace';
            } else if (item.fontStyle === "italic-mono") {
              fontStr = 'italic 500 ' + item.baseSize + 'px "JetBrains Mono", monospace';
            }
            ctx.font = fontStr;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = color;
            ctx.fillText(item.text, 0, 0);
          }
          ctx.restore();
        }
      }

      if (!isReduced && p >= 0.68) {
        const dp = (p - 0.68) / 0.32;
        const pFadeIn = dp < 0.22 ? smoothstep(dp / 0.22) : 1;
        const pFadeOut = 1 - smoothstep(Math.max(0, (dp - 0.22) / 0.78));
        const particleAlpha = maxAlpha * pFadeIn * pFadeOut;
        if (particleAlpha <= 0.002) continue;

        const dotScale = Math.max(0.12, 1 - dp * 0.82);
        const cosR = Math.cos(item.rotation);
        const sinR = Math.sin(item.rotation);
        ctx.fillStyle = getColor(item, particleAlpha, dark);

        for (let j = 0; j < item.dots.length; j++) {
          const dot = item.dots[j];
          const rx = (dot.ox * scale) * cosR - (dot.oy * scale) * sinR;
          const ry = (dot.ox * scale) * sinR + (dot.oy * scale) * cosR;
          let px = x + rx + dot.vx * dp;
          let py = y + ry + dot.vy * dp + 0.5 * dot.gravity * dp * dp;

          if (parallaxEnabled && mouseX > 0) {
            const mdx = px - mouseX;
            const mdy = py - mouseY;
            const mdSq = mdx * mdx + mdy * mdy;
            if (mdSq > 1 && mdSq < 22000) {
              const md = Math.sqrt(mdSq);
              const mpush = (1 - md / 148) * 14;
              px += (mdx / md) * mpush;
              py += (mdy / md) * mpush;
            }
          }

          const r = dot.size * dotScale;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  const FRAME_MIN_MS = 1000 / 60;
  function tick(now) {
    if (document.hidden || reducedMotionQuery.matches || !isLoginActive()) {
      rafId = null;
      return;
    }
    if (!lastTime) lastTime = now;
    const elapsed = now - lastTime;
    if (elapsed >= FRAME_MIN_MS * 0.92) {
      const dt = Math.min(elapsed, 50);
      lastTime = now;
      drawFrame(dt);
    }
    rafId = requestAnimationFrame(tick);
  }

  function startLoop() {
    if (!isLoginActive()) return;
    if (reducedMotionQuery.matches) {
      drawFrame(0);
      return;
    }
    if (!rafId && !document.hidden) {
      lastTime = 0;
      rafId = requestAnimationFrame(tick);
    }
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function syncVisibility() {
    if (!isLoginActive() || document.hidden) {
      stopLoop();
      if (bgLayer) bgLayer.classList.add("is-paused");
      return;
    }
    if (bgLayer) bgLayer.classList.remove("is-paused");
    resize();
    startLoop();
  }

  function resetPointer() {
    mouseX = -9999;
    mouseY = -9999;
    targetNormX = 0;
    targetNormY = 0;
  }

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || width < 768 || !finePointerQuery.matches || !isLoginActive()) return;
    mouseX = e.clientX;
    mouseY = e.clientY;
    targetNormX = (e.clientX / width - 0.5) * 2;
    targetNormY = (e.clientY / height - 0.5) * 2;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(resetPointer, 2400);
  }, { passive: true });

  window.addEventListener("pointerleave", resetPointer, { passive: true });
  window.addEventListener("blur", resetPointer, { passive: true });
  document.addEventListener("visibilitychange", syncVisibility);

  reducedMotionQuery.addEventListener("change", () => {
    if (reducedMotionQuery.matches) {
      stopLoop();
      if (isLoginActive()) drawFrame(0);
    } else if (isLoginActive()) {
      startLoop();
    }
  });

  const themeObserver = new MutationObserver(() => {
    if (reducedMotionQuery.matches && isLoginActive()) {
      drawFrame(0);
    }
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "class"]
  });

  window.addEventListener("resize", resize, { passive: true });
  window.FreeMarksLoginBg = { syncVisibility: syncVisibility };
  syncVisibility();
})();
