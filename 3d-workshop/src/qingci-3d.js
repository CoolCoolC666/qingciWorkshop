import * as THREE from 'three';

/*
 * 青瓷制作工坊 3D重制版 · 渲染桥
 * 不改动 2D 工坊的状态机与操作逻辑，只把 #vaseCanvas 上的瓶身绘制替换为
 * 与 2D 投影严格对齐的正交 LatheGeometry 渲染；陶轮、HUD、工具条、图鉴、
 * 制作记录与铜币仍由原工坊脚本负责。
 */
(function () {
  'use strict';

  // 延迟启动：小红书小工具版要等 Storage 预加载完成后才初始化 2D/3D 桥接，
  // 因此桥接可能晚于本脚本出现；普通网页/离线包在脚本加载时桥接已就绪，直接启动。
  function boot3d() {
  const bridge = window.__QINGCI_3D__;
  const glCanvas = document.getElementById('glCanvas3d');
  const stageEl = document.getElementById('stage');
  if (!bridge || !glCanvas || !stageEl) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: glCanvas,
      antialias: true,
      alpha: true,
      // 保存图片与制作记录缩略图需要在渲染帧之外读取 WebGL 画布
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    console.warn('[qingci3d] WebGL 不可用，保留 2D 瓶身渲染。', err);
    glCanvas.style.display = 'none';
    return;
  }

  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 40);

  // 与 2D 工坊的观感对齐：左上前方主光（2D 光向 Lx=-0.55, Ly=0.62, Lz=0.56），
  // 压低环境光、提高主光，让素胎有 2D 那种粗陶侧影；青瓷轮廓光保留。
  scene.add(new THREE.AmbientLight(0xffffff, 0.14));
  scene.add(new THREE.HemisphereLight(0xfff6e8, 0x33473f, 0.45));
  const keyLight = new THREE.DirectionalLight(0xfff8ef, 1.95);
  keyLight.position.set(-5.2, 5.5, 7.5);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x9bd6c6, 0.35);
  rimLight.position.set(5.0, 3.0, -2.5);
  scene.add(rimLight);
  const fillLight = new THREE.DirectionalLight(0xdfeee7, 0.10);
  fillLight.position.set(3.0, 1.5, 6.0);
  scene.add(fillLight);

  const root = new THREE.Group();
  scene.add(root);

  // ---------- 素胎程序化泥料颗粒（对齐 2D 原版粗颗粒/面片格纹） ----------
  // 512×512、64×64 格：每格独立明暗（±6%）+ 横向拉坯条带 + 细碎矿物暗点；
  // 颜色纹理以 0.5 为中性值存储，着色器 ×2 还原为乘色系数，只在 aGlaze≈0 的素胎区域生效。
  function buildClayGrainMaps() {
    const S = 512, CELLS = 64, cs = S / CELLS;
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = S; colorCanvas.height = S;
    const cctx = colorCanvas.getContext('2d');
    const img = cctx.createImageData(S, S);
    const data = img.data;
    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = S; bumpCanvas.height = S;
    const bctx = bumpCanvas.getContext('2d');
    const bimg = bctx.createImageData(S, S);
    const bdata = bimg.data;
    let seed = 20261226;
    function rnd() {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    const cellM = new Float32Array(CELLS * CELLS);
    const cellT = new Float32Array(CELLS * CELLS);
    for (let cy = 0; cy < CELLS; cy += 1) {
      for (let cx = 0; cx < CELLS; cx += 1) {
        const i = cy * CELLS + cx;
        const band = Math.sin((cy / CELLS) * Math.PI * 2 * 8) * 0.012;
        cellM[i] = 1 + (rnd() * 2 - 1) * 0.060 + band;
        cellT[i] = (rnd() * 2 - 1) * 0.022;
      }
    }
    for (let y = 0; y < S; y += 1) {
      for (let x = 0; x < S; x += 1) {
        const cx = Math.min(CELLS - 1, Math.floor(x / cs));
        const cy = Math.min(CELLS - 1, Math.floor(y / cs));
        const i = cy * CELLS + cx;
        let m = cellM[i] + (rnd() * 2 - 1) * 0.014;
        const sp = rnd();
        if (sp < 0.004) m *= 0.84;
        else if (sp > 0.996) m *= 1.06;
        const tr = cellT[i];
        const r = Math.max(0.72, Math.min(1.24, m + tr));
        const g = Math.max(0.72, Math.min(1.24, m));
        const b = Math.max(0.72, Math.min(1.24, m - tr));
        const o = (y * S + x) * 4;
        data[o] = Math.round(Math.max(0, Math.min(1, 0.5 + (r - 1) * 0.5)) * 255);
        data[o + 1] = Math.round(Math.max(0, Math.min(1, 0.5 + (g - 1) * 0.5)) * 255);
        data[o + 2] = Math.round(Math.max(0, Math.min(1, 0.5 + (b - 1) * 0.5)) * 255);
        data[o + 3] = 255;
        const hgt = Math.max(0, Math.min(1, 0.5 + (g - 1) * 3.0)) * 255;
        bdata[o] = hgt; bdata[o + 1] = hgt; bdata[o + 2] = hgt; bdata[o + 3] = 255;
      }
    }
    cctx.putImageData(img, 0, 0);
    bctx.putImageData(bimg, 0, 0);
    return { colorCanvas: colorCanvas, bumpCanvas: bumpCanvas };
  }
  const clayGrainMaps = buildClayGrainMaps();
  const clayGrainTex = new THREE.CanvasTexture(clayGrainMaps.colorCanvas);
  clayGrainTex.colorSpace = THREE.NoColorSpace;
  clayGrainTex.wrapS = THREE.RepeatWrapping;
  clayGrainTex.wrapT = THREE.RepeatWrapping;
  clayGrainTex.minFilter = THREE.LinearMipmapLinearFilter;
  clayGrainTex.magFilter = THREE.LinearFilter;
  clayGrainTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  clayGrainTex.needsUpdate = true;

  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.0,
    clearcoat: 0.0,
    clearcoatRoughness: 0.22,
    side: THREE.DoubleSide,
  });
  // 釉面光泽只跟随实际施釉覆盖区域：未上釉的素胎始终保留哑光粗糙度，
  // 避免进入施釉步骤时整只瓶（包括露胎）突然变亮、像陶器一样反光。
  bodyMaterial.onBeforeCompile = function (shader) {
    shader.uniforms.uClayGrain = { value: clayGrainTex };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlaze;\nvarying float vGlaze;\nvarying vec2 vQcUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlaze = aGlaze;\n vQcUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlaze;\nvarying vec2 vQcUv;\nuniform sampler2D uClayGrain;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n float qcRaw = 1.0 - smoothstep(0.02, 0.98, vGlaze);\n vec3 qcGrain = texture2D(uClayGrain, vQcUv).rgb * 2.0;\n diffuseColor.rgb *= mix(vec3(1.0), qcGrain, qcRaw);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n float qcGloss = smoothstep(0.02, 0.98, vGlaze);\n roughnessFactor = mix(0.86, roughnessFactor, qcGloss);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat *= qcGloss;\n#endif');
  };
  bodyMaterial.customProgramCacheKey = function () { return 'qingci3d-body-glaze-gloss-v4'; };

  let vaseMesh = new THREE.Mesh(new THREE.BufferGeometry(), bodyMaterial);
  root.add(vaseMesh);

  const decoGroup = new THREE.Group();
  root.add(decoGroup);

  const sphereGeo = new THREE.SphereGeometry(1, 10, 8);
  const discGeo = new THREE.CircleGeometry(1, 28);
  const ringGeo = new THREE.RingGeometry(0.82, 1.16, 28);
  const appliqueGeo = new THREE.PlaneGeometry(1, 1);
  const disposables = [];

  // 贴花：把 2D 的团花（6 瓣圆花）/ 莲瓣（8 瓣尖瓣）/ 菊花（12 枚细瓣）纹样画成透明贴图，
  // 用材质呈色乘到花片上；三种样式在 3D 里不再共用同一个扁椭球。
  const appliqueTextures = {};
  function buildAppliqueTexture(style) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const x = c.getContext('2d');
    x.scale(2, 2);
    function motif(cx, cy, rad, fill, stroke, lw) {
      x.save();
      x.translate(cx, cy);
      x.fillStyle = fill;
      if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw || 2; x.lineJoin = 'round'; }
      const TAU = Math.PI * 2;
      if (style === 'lotus') {
        const count = 8;
        for (let i = 0; i < count; i += 1) {
          const ang = -Math.PI / 2 + i / count * TAU;
          const dx = Math.cos(ang), dy = Math.sin(ang);
          x.beginPath();
          x.moveTo(dx * rad * 0.12, dy * rad * 0.12);
          x.quadraticCurveTo(dx * rad * 0.46 - dy * rad * 0.30, dy * rad * 0.46 + dx * rad * 0.30, dx * rad * 1.02, dy * rad * 1.02);
          x.quadraticCurveTo(dx * rad * 0.46 + dy * rad * 0.30, dy * rad * 0.46 - dx * rad * 0.30, dx * rad * 0.12, dy * rad * 0.12);
          x.closePath(); x.fill(); if (stroke) x.stroke();
        }
        x.beginPath(); x.arc(0, 0, rad * 0.25, 0, TAU); x.fill(); if (stroke) x.stroke();
      } else if (style === 'chrysanthemum') {
        const count = 12;
        for (let i = 0; i < count; i += 1) {
          const ang = -Math.PI / 2 + i / count * TAU;
          x.save(); x.rotate(ang);
          x.beginPath(); x.ellipse(rad * 0.58, 0, rad * 0.44, rad * 0.14, 0, 0, TAU);
          x.fill(); if (stroke) x.stroke();
          x.restore();
        }
        x.beginPath(); x.arc(0, 0, rad * 0.23, 0, TAU); x.fill(); if (stroke) x.stroke();
      } else {
        const count = 6;
        for (let i = 0; i < count; i += 1) {
          const ang = -Math.PI / 2 + i / count * TAU;
          x.save(); x.rotate(ang);
          x.beginPath(); x.ellipse(rad * 0.54, 0, rad * 0.42, rad * 0.31, 0, 0, TAU);
          x.fill(); if (stroke) x.stroke();
          x.restore();
        }
        x.beginPath(); x.arc(0, 0, rad * 0.28, 0, TAU); x.fill(); if (stroke) x.stroke();
      }
      x.restore();
    }
    // 轻落影
    motif(68, 70, 51, 'rgba(10,8,6,0.34)', null, 0);
    // 花片主体：白底由材质呈色染成同釉 / 紫金土 / 露胎 / 素白，深色描边把花瓣分开
    motif(64, 64, 53, '#fbfaf4', 'rgba(34,28,22,0.62)', 2.4);
    // 花心压暗一点，增强中心层次
    const cr = style === 'chrysanthemum' ? 13 : (style === 'lotus' ? 14 : 15);
    x.beginPath(); x.arc(64, 64, cr, 0, Math.PI * 2);
    x.fillStyle = 'rgba(58,50,40,0.46)'; x.fill();
    x.beginPath(); x.arc(60, 60, 4.2, 0, Math.PI * 2);
    x.fillStyle = 'rgba(255,255,255,0.55)'; x.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    tex.needsUpdate = true;
    return tex;
  }
  function getAppliqueTexture(style) {
    const key = (style === 'lotus' || style === 'chrysanthemum') ? style : 'rosette';
    if (!appliqueTextures[key]) appliqueTextures[key] = buildAppliqueTexture(key);
    return appliqueTextures[key];
  }

  // 刻划改用 UV 纹理（颜色 + 凹凸）表现：线条贴在瓶面里，不再生成凸起的细管/环
  // 外壁占 LatheGeometry 采样点 j=1..41（共 55 点，54 段），v=(1+40t)/54；画布 y=(1-v)*H
  const TEX_W = 1024, TEX_H = 512, OUTER_SEG = 40, LATHE_DEN = 54;
  function makeCanvas() {
    const c = document.createElement('canvas');
    c.width = TEX_W; c.height = TEX_H;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, TEX_W, TEX_H);
    return c;
  }
  const carveColorCanvas = makeCanvas();
  const carveBumpCanvas = makeCanvas();
  const carveColorCtx = carveColorCanvas.getContext('2d');
  const carveBumpCtx = carveBumpCanvas.getContext('2d');
  const carveColorTex = new THREE.CanvasTexture(carveColorCanvas);
  carveColorTex.colorSpace = THREE.SRGBColorSpace;
  carveColorTex.wrapS = THREE.RepeatWrapping;
  carveColorTex.wrapT = THREE.ClampToEdgeWrapping;
  carveColorTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const carveBumpTex = new THREE.CanvasTexture(carveBumpCanvas);
  carveBumpTex.colorSpace = THREE.NoColorSpace;
  carveBumpTex.wrapS = THREE.RepeatWrapping;
  carveBumpTex.wrapT = THREE.ClampToEdgeWrapping;
  carveBumpTex.anisotropy = carveColorTex.anisotropy;
  bodyMaterial.map = carveColorTex;
  bodyMaterial.bumpMap = carveBumpTex;
  bodyMaterial.bumpScale = 0.45;
  bodyMaterial.needsUpdate = true;

  // sRGB → linear 查表，保证顶点色经过色彩管理后与 2D 调色一致
  const S2L = new Float32Array(256);
  for (let i = 0; i < 256; i += 1) {
    const c = i / 255;
    S2L[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function mix3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function toColor(rgb, rough, extra) {
    const col = new THREE.Color().setRGB(clamp(rgb[0], 0, 255) / 255, clamp(rgb[1], 0, 255) / 255, clamp(rgb[2], 0, 255) / 255, THREE.SRGBColorSpace);
    return new THREE.MeshStandardMaterial(Object.assign({ color: col, roughness: rough == null ? 0.65 : rough, metalness: 0.02 }, extra || {}));
  }

  // 回到 2D 原版素胎泥色（199,173,143），暖灰褐、不发粉
  const CLAY = [190, 164, 142];
  const FOOT_FIRED = [112, 80, 58];
  const POWDER_TO = [232, 234, 226];

  function sampleRad(rad, t) {
    const n = rad.length - 1;
    const fj = clamp(t, 0, 1) * n;
    const j0 = Math.floor(fj);
    const j1 = Math.min(n, j0 + 1);
    const fr = fj - j0;
    return rad[j0] * (1 - fr) + rad[j1] * fr;
  }

  function buildProfile(rad, height) {
    const n = rad.length - 1;
    const rTop = rad[n];
    const wall = Math.max(0.018, rTop * 0.115);
    const pts = [new THREE.Vector2(0.001, 0)];

    // 外壁：每 1.5 环取一点，保留 2D 轮廓细节又把三角面压在 1 万以内
    const OUTER = 40;
    for (let i = 0; i <= OUTER; i += 1) {
      const t = i / OUTER;
      pts.push(new THREE.Vector2(Math.max(0.02, sampleRad(rad, t)), t * height));
    }

    // 口沿与口内暗面：不再沿整条母线向内偏移做「内壁」——
    // 瓶颈/肩部陡收或器形被拖出外鼓时，水平内缩的内壁会从外壁轮廓里穿出来，
    // 形成一圈深色阴影带。这里只保留口沿厚度和略低于口沿的一小片暗色口内面，
    // 侧面看就是暗色瓶口，任何器形都不会穿模。
    const lipY = height + Math.max(0.012, height * 0.018);
    const lipR = Math.max(0.02, rTop - 0.004);
    const innerR = Math.max(0.012, rTop - wall);
    const capY = lipY - Math.max(0.006, Math.min(0.01, height * 0.008));
    pts.push(new THREE.Vector2(lipR, lipY));
    pts.push(new THREE.Vector2(innerR, lipY));
    pts.push(new THREE.Vector2(innerR * 0.92, capY));
    pts.push(new THREE.Vector2(0.001, capY));
    return pts;
  }

  function maskOn(t, theta, mask) {
    if (t < 0.045) return false;
    const j = clamp(Math.floor(t * 60), 0, 59);
    let u = Math.sin(theta);
    if (Math.cos(theta) < 0) u = -u;
    let mi = Math.floor((u + 1) * 0.5 * 64);
    mi = clamp(mi, 0, 63);
    return mask[j * 64 + mi] === 1;
  }

  // 与 qingci-app.js 的 draw() 完全一致的色彩分支（只取 3D 需要的部分）
  function paintVertexColors(geom, snap) {
    const pos = geom.attributes.position;
    const col = geom.attributes.color;
    const arr = col.array;
    const glazeAttr = geom.attributes.aGlaze;
    const glazeArr = glazeAttr.array;
    const key = snap.key;
    const O = snap.outcome || {};
    const final = O.final || [158, 196, 178];
    const powder = mix3(final, POWDER_TO, 0.62);
    const wet = mix3(final, powder, 0.36);
    const mat = clamp((snap.info && snap.info.mat) || 0, 0, 1);
    const height = snap.height;
    const rad = snap.rad;
    const n = rad.length - 1;
    const rTop = rad[n];
    const wall = Math.max(0.018, rTop * 0.115);
    const coverage = clamp(snap.coverage || 0, 0, 1);
    const mask = (snap.loutai && snap.glazeMaskUsed && snap.glazeMask) ? snap.glazeMask : null;

    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const tRaw = y / height;
      const t = clamp(tRaw, 0, 1);
      const theta = Math.atan2(x, z);
      const rOuter = sampleRad(rad, t);
      // 口沿外圈与唇面随瓶身施釉，只有口内壁与内腔保持未施釉暗部
      const inner = tRaw > 1.0001 ? (r < rTop - wall * 0.35) : (tRaw > 0.14 && r < rOuter - wall * 0.32);
      const lipRing = tRaw > 1.0001 && !inner;

      let glazed = false;
      if (!inner && t >= 0.038) {
        if (mask) glazed = maskOn(t, theta, mask);
        else if (key === 'glaze') glazed = t >= 1 - coverage;
        else if (key === 'fire' || key === 'finish') glazed = true;
      }

      let cr = CLAY[0], cg = CLAY[1], cb = CLAY[2];
      if (key === 'throw' || key === 'carve') {
        // 原胚：泥料哑光；唇沿保留亮圈，内腔压到 2D 的深黑口
        if (inner) { cr = 15; cg = 22; cb = 19; }
        else if (lipRing) { cr = 228; cg = 206; cb = 178; }
      } else if (key === 'glaze') {
        if (glazed) {
          cr = wet[0]; cg = wet[1]; cb = wet[2];
        } else {
          cr = CLAY[0]; cg = CLAY[1]; cb = CLAY[2];
        }
        if (inner) { cr = 14; cg = 21; cb = 18; }
      } else {
        // 烧制中与成品
        if (glazed) {
          cr = powder[0] * (1 - mat) + final[0] * mat;
          cg = powder[1] * (1 - mat) + final[1] * mat;
          cb = powder[2] * (1 - mat) + final[2] * mat;
        } else if (inner) {
          cr = 14; cg = 20; cb = 17;
        } else {
          const footMix = t < 0.038 ? (0.35 + 0.65 * mat)
            : (snap.loutai ? (0.28 + 0.56 * mat) : (0.35 + 0.65 * mat));
          cr = CLAY[0] * (1 - footMix) + FOOT_FIRED[0] * footMix;
          cg = CLAY[1] * (1 - footMix) + FOOT_FIRED[1] * footMix;
          cb = CLAY[2] * (1 - footMix) + FOOT_FIRED[2] * footMix;
        }
      }

      const ri = clamp(Math.round(cr), 0, 255);
      const gi = clamp(Math.round(cg), 0, 255);
      const bi = clamp(Math.round(cb), 0, 255);
      const o = i * 3;
      arr[o] = S2L[ri];
      arr[o + 1] = S2L[gi];
      arr[o + 2] = S2L[bi];
      glazeArr[i] = glazed ? 1 : 0;
    }
    col.needsUpdate = true;
    glazeAttr.needsUpdate = true;
  }

  let lastGeoKey = '';
  let geom = null;

  function rebuildGeometry(snap) {
    const rad = snap.rad;
    let sum = 0;
    for (let i = 0; i < rad.length; i += 1) sum += rad[i];
    const geoKey = snap.height.toFixed(4) + ':' + sum.toFixed(3);
    if (geoKey === lastGeoKey && geom) return false;
    lastGeoKey = geoKey;

    const next = new THREE.LatheGeometry(buildProfile(rad, snap.height), 64);
    const count = next.attributes.position.count;
    next.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    next.setAttribute('aGlaze', new THREE.BufferAttribute(new Float32Array(count), 1));
    if (geom) geom.dispose();
    geom = next;
    vaseMesh.geometry = geom;
    return true;
  }

  function colorSig(snap) {
    let maskSum = 0;
    if (snap.loutai && snap.glazeMaskUsed && snap.glazeMask) {
      const m = snap.glazeMask;
      for (let i = 0; i < m.length; i += 7) maskSum += m[i];
    }
    const final = snap.outcome && snap.outcome.final ? snap.outcome.final.join(',') : '';
    const mat = snap.info && snap.info.mat != null ? snap.info.mat : 0;
    return [snap.key, snap.stage, (snap.coverage || 0).toFixed(3), mat.toFixed(2), final,
      snap.loutai, snap.glazeMaskUsed, maskSum, snap.geWare].join('|');
  }

  function posAt(snap, t, u, offset) {
    const r = sampleRad(snap.rad, t) + (offset || 0);
    const a = u * Math.PI * 2;
    return new THREE.Vector3(r * Math.sin(a), clamp(t, 0, 1.05) * snap.height, r * Math.cos(a));
  }

  function clearDeco() {
    while (decoGroup.children.length) {
      const child = decoGroup.children.pop();
      if (child.isInstancedMesh) {
        if (child.instanceMatrix) child.instanceMatrix = null;
        decoGroup.remove(child);
      } else {
        decoGroup.remove(child);
      }
    }
    while (disposables.length) {
      const d = disposables.pop();
      if (d && d.dispose) d.dispose();
    }
  }

  function addTorus(mathRadius, tube, pos, color, rough, rotX) {
    const g = new THREE.TorusGeometry(mathRadius, tube, 8, 64);
    const m = toColor(color, rough == null ? 0.55 : rough);
    disposables.push(g, m);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.copy(pos);
    if (rotX != null) mesh.rotation.x = rotX;
    mesh.rotation.y = 0;
    decoGroup.add(mesh);
    return mesh;
  }

  const UP_Z = new THREE.Vector3(0, 0, 1);

  // 瓶面外法线：按当前位置的母线斜率求，贴面圆片/圆孔与曲面相切，不再鼓出轮廓
  function normalAt(snap, t, u) {
    const eps = 0.03;
    const t0 = Math.max(0, t - eps);
    const t1 = Math.min(0.99, t + eps);
    const dr = (sampleRad(snap.rad, t1) - sampleRad(snap.rad, t0)) / Math.max(0.001, (t1 - t0) * snap.height);
    const a = u * Math.PI * 2;
    return new THREE.Vector3(Math.sin(a), -dr, Math.cos(a)).normalize();
  }

  function placeOnSurface(mesh, snap, t, u, offset) {
    const n = normalAt(snap, t, u);
    mesh.position.copy(posAt(snap, t, u, 0)).addScaledVector(n, offset == null ? 0.0025 : offset);
    mesh.quaternion.setFromUnitVectors(UP_Z, n);
    return n;
  }

  function strokeSigOf(snap) {
    const st = snap.strokes || [];
    let pts = 0, rings = 0, tail = '';
    for (let i = 0; i < st.length; i += 1) {
      if (st[i].ring != null) { rings += 1; tail += 'r' + st[i].ring.toFixed(3); }
      else if (st[i].pts && st[i].pts.length) {
        const p = st[i].pts[st[i].pts.length - 1];
        pts += st[i].pts.length;
        tail += p[0].toFixed(3) + ',' + p[1].toFixed(3);
      }
    }
    return [st.length, rings, pts, tail.length, tail.slice(-80)].join('|');
  }

  let lastStrokeSig = null;
  function traceStroke(x, st) {
    const Y = function (t) { return (1 - (1 + clamp(t, 0, 1) * OUTER_SEG) / LATHE_DEN) * TEX_H; };
    x.beginPath();
    if (st.ring != null) {
      const y = Y(st.ring);
      x.moveTo(-10, y); x.lineTo(TEX_W + 10, y);
      return;
    }
    const pts = st.pts || [];
    if (!pts.length) return;
    if (pts.length === 1) {
      const px = pts[0][1] * TEX_W, py = Y(pts[0][0]);
      x.moveTo(px + 2.4, py); x.arc(px, py, 2.4, 0, Math.PI * 2);
      return;
    }
    let pen = false, lt = null, lu = null;
    for (let k = 0; k < pts.length; k += 1) {
      const pt = pts[k];
      if (lt != null && (Math.abs(pt[0] - lt) > 0.08 || Math.abs(pt[1] - lu) > 0.5)) pen = false;
      lt = pt[0]; lu = pt[1];
      const px = pt[1] * TEX_W, py = Y(pt[0]);
      if (!pen) { x.moveTo(px, py); pen = true; } else x.lineTo(px, py);
    }
  }

  // 刻划：在 UV 画布上画「柔晕 + 深芯」，颜色图负责压暗、凹凸图负责凹槽受光
  function drawCarveTextures(snap) {
    const sig = strokeSigOf(snap);
    if (sig === lastStrokeSig) return;
    lastStrokeSig = sig;
    const strokes = snap.strokes || [];
    carveColorCtx.globalAlpha = 1; carveColorCtx.fillStyle = '#fff'; carveColorCtx.fillRect(0, 0, TEX_W, TEX_H);
    carveBumpCtx.globalAlpha = 1; carveBumpCtx.fillStyle = '#fff'; carveBumpCtx.fillRect(0, 0, TEX_W, TEX_H);
    // 素胎泥料颗粒先铺底，刻划凹槽再叠在其上
    carveBumpCtx.drawImage(clayGrainMaps.bumpCanvas, 0, 0, TEX_W, TEX_H);
    if (strokes.length) {
      const colorPasses = [
        { style: 'rgba(0,0,0,0.10)', width: 13 },
        { style: 'rgba(0,0,0,0.16)', width: 7.5 },
        { style: 'rgba(0,0,0,0.30)', width: 3.6 },
      ];
      const bumpPasses = [
        { style: 'rgba(90,90,90,0.55)', width: 14 },
        { style: 'rgba(40,40,40,0.80)', width: 8 },
        { style: 'rgba(0,0,0,0.92)', width: 3.6 },
      ];
      [carveColorCtx, carveBumpCtx].forEach(function (x, xi) {
        const passes = xi === 0 ? colorPasses : bumpPasses;
        x.lineCap = 'round'; x.lineJoin = 'round';
        for (let pi = 0; pi < passes.length; pi += 1) {
          x.strokeStyle = passes[pi].style;
          x.lineWidth = passes[pi].width;
          for (let si = 0; si < strokes.length; si += 1) {
            traceStroke(x, strokes[si]);
            x.stroke();
          }
        }
      });
    }
    carveColorTex.needsUpdate = true;
    carveBumpTex.needsUpdate = true;
  }

  function decoSignature(snap) {
    let pts = 0;
    let ringCount = 0;
    let shapeSum = 0;
    for (let i = 0; i < snap.rad.length; i += 3) shapeSum += snap.rad[i];
    for (let i = 0; i < snap.strokes.length; i += 1) {
      const st = snap.strokes[i];
      if (st.ring != null) ringCount += 1;
      else if (st.pts) pts += st.pts.length;
    }
    const dotSig = snap.dots.map(function (d, i) {
      const c = snap.dotColors[i] || [120, 80, 50];
      return [d.t.toFixed(2), d.u.toFixed(3), Math.round(c[0]), Math.round(c[1]), Math.round(c[2]), d.layer || 'over'].join(',');
    }).join(';');
    const appSig = snap.appliques.map(function (a) { return [a.t, a.u, a.style, a.color].join(','); }).join(';');
    const sameColMat = (snap.craftOn.dusu || snap.craftOn.tiehua) ? ((snap.info && snap.info.mat) || 0).toFixed(1) : '';
    const sameColCover = (snap.craftOn.dusu || snap.craftOn.tiehua) ? ((snap.coverage || 0) >= 0.5 ? 'c1' : 'c0') : '';
    return [snap.height.toFixed(3), shapeSum.toFixed(3),
      snap.key, snap.stage, snap.glazeType, snap.craftOn.diancai, snap.dots.length, dotSig,
      snap.craftOn.tiehua, snap.appliques.length, appSig, snap.dusuTemplate, snap.dusuBands.join(','),
      snap.craftOn.dusu, snap.loukong, snap.strokes.length, ringCount, pts,
      snap.outcome && snap.outcome.final ? snap.outcome.final.join(',') : '', sameColMat, sameColCover].join('|');
  }

  let lastDecoSig = '';
  let lastDecoAt = -1e9;

  function rebuildDeco(snap) {
    clearDeco();
    drawCarveTextures(snap);
    const O = snap.outcome || {};
    const final = O.final || [158, 196, 178];
    const powder = mix3(final, POWDER_TO, 0.62);
    const wet = mix3(final, powder, 0.36);
    const mat = clamp((snap.info && snap.info.mat) || 0, 0, 1);
    const height = snap.height;
    const maxRad = (function () {
      let m = 0;
      for (let i = 0; i < snap.rad.length; i += 1) if (snap.rad[i] > m) m = snap.rad[i];
      return m;
    })();
    const clayStage = snap.key === 'throw' || snap.key === 'carve';
    const sameCol = clayStage ? CLAY : (snap.key === 'glaze' && (snap.coverage || 0) < 0.5 ? CLAY : (mat < 0.98 ? mix3(powder, final, mat) : final));

    // 点彩：含铁彩料点出的褐斑，贴面薄片，不再做成鼓起的圆珠
    if (snap.craftOn.diancai && snap.dots.length) {
      const dotR = Math.max(0.026, maxRad * 0.052);
      for (let i = 0; i < snap.dots.length; i += 1) {
        const d = snap.dots[i];
        const raw = snap.dotColors[i] || [140, 80, 48];
        const fired = clayStage ? mix3(raw, [126, 92, 64], 0.12) : (snap.key === 'glaze' ? mix3(raw, wet, d.layer === 'under' ? 0.34 : 0.14) : mix3(raw, final, d.layer === 'under' ? 0.34 : 0.15));
        const m = toColor(fired, d.layer === 'under' ? 0.5 : 0.42);
        disposables.push(m);
        const mesh = new THREE.Mesh(discGeo, m);
        placeOnSurface(mesh, snap, d.t, d.u, d.layer === 'under' ? 0.0022 : 0.0032);
        mesh.scale.set(dotR, dotR * 0.92, 1);
        decoGroup.add(mesh);
      }
    }

    // 刻划：已改由 UV 纹理表现（drawCarveTextures），这里不再生成凸起的环/管几何

    // 贴花：按样式取团花 / 莲瓣 / 菊花透明贴图，贴面法线朝向瓶外，花瓣轮廓清楚可辨
    if (snap.craftOn.tiehua && snap.appliques.length) {
      const motifR = Math.max(0.058, maxRad * 0.145);
      const planeW = motifR / (53 / 128);
      for (let i = 0; i < snap.appliques.length; i += 1) {
        const a = snap.appliques[i];
        const mode = a.color || 'sameGlaze';
        let col;
        if (mode === 'loutai') col = mix3(CLAY, FOOT_FIRED, 0.42);
        else if (mode === 'zijin') col = [58, 30, 18];
        else if (mode === 'experimentalWhite') col = [210, 196, 170];
        else col = sameCol;
        const m = toColor(col, clayStage ? 0.85 : 0.28, {
          map: getAppliqueTexture(a.style),
          transparent: true,
          alphaTest: 0.03,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        disposables.push(m);
        const mesh = new THREE.Mesh(appliqueGeo, m);
        // 花片平贴曲面：根据贴片宽度与瓶身半径抬高一个弧高，避免两侧没入瓶壁
        const rSurf = Math.max(0.1, sampleRad(snap.rad, a.t));
        const lift = (planeW * planeW) / (8 * rSurf) + 0.004;
        placeOnSurface(mesh, snap, a.t, a.u, lift);
        mesh.scale.set(planeW, planeW, 1);
        decoGroup.add(mesh);
      }
    }

    // 泥条弦带 / 兽面耳挂环
    if (snap.craftOn.dusu) {
      if (snap.dusuTemplate === 'ear') {
        // 兽面耳挂环：双耳装在瓶颈左右两侧的瓶面上（t=0.84，与 2D 一致），
        // 沿瓶面法线（±X）垂直探出，随瓶身一起旋转（挂在 decoGroup 里），不钉在屏幕左右。
        // 兽首衔环：兽首向前探出，口鼻长度按瓶形自适应——梅瓶/鼓腹肩部外鼓时兽首探到肩宽之外，
        // 挂环从口鼻下方垂直挂下，整圈落在瓶身轮廓外，既不插进肩里，也不悬空贴边。
        const tEar = 0.84;
        const rEar = sampleRad(snap.rad, tEar);
        const yEar = tEar * height;
        const earCol = clayStage ? mix3(CLAY, [224, 198, 164], 0.34)
          : (snap.key === 'glaze' ? mix3(wet, [246, 248, 242], 0.07) : mix3(final, [246, 248, 242], 0.07));
        const earSh = clayStage ? [76, 54, 34]
          : (snap.key === 'glaze' ? mix3(wet, [8, 16, 12], 0.74) : mix3(final, [8, 16, 12], 0.78));
        const earMat = toColor(earCol, clayStage ? 0.85 : 0.3);
        const ringMat = toColor(mix3(earCol, earSh, 0.18), clayStage ? 0.85 : 0.3);
        const earGeo = new THREE.SphereGeometry(1, 16, 12);
        const RING_R = 0.026, RING_T = 0.005;
        const ringGeoEar = new THREE.TorusGeometry(RING_R, RING_T, 8, 32);
        disposables.push(earMat, ringMat, earGeo, ringGeoEar);
        const pivotY = yEar - 0.030;
        for (let side = -1; side <= 1; side += 2) {
          // 挂环竖直径向范围（环顶在枢轴，向下 2R 到环底）内瓶身最宽处
          let rBelow = rEar;
          const yBot = pivotY - 2 * RING_R - RING_T;
          for (let k = 0; k <= 12; k += 1) {
            const yy = pivotY - (pivotY - yBot) * (k / 12);
            rBelow = Math.max(rBelow, sampleRad(snap.rad, clamp(yy / height, 0.02, 0.98)));
          }
          // 兽首口鼻的探出半径：至少比耳座多出一截，并保证挂环整圈在下方瓶面之外
          const pivotR = Math.max(rEar + 0.034, rBelow + RING_R + RING_T + 0.003);
          // 兽面颊部：贴瓶面的竖向扁椭球，半埋进瓶壁
          const cheek = new THREE.Mesh(earGeo, earMat);
          cheek.position.set(side * (rEar + 0.006), yEar, 0);
          cheek.scale.set(0.028, 0.046, 0.038);
          decoGroup.add(cheek);
          // 兽首口鼻：从颊部沿法线向外探出的长椭球，长度随器形自适应
          const snoutLen = Math.max(0.034, pivotR - rEar + 0.004);
          const snout = new THREE.Mesh(earGeo, earMat);
          snout.position.set(side * (rEar + snoutLen * 0.5), yEar - 0.012, 0);
          snout.scale.set(snoutLen * 0.5, 0.028, 0.026);
          decoGroup.add(snout);
          // 兽首眉/鼻梁小凸起，给耳座一点起伏
          const brow = new THREE.Mesh(earGeo, earMat);
          brow.position.set(side * (rEar + 0.020), yEar + 0.016, 0.008);
          brow.scale.set(0.014, 0.014, 0.022);
          decoGroup.add(brow);
          // 衔环小钮（兽口）
          const knob = new THREE.Mesh(earGeo, earMat);
          knob.position.set(side * pivotR, pivotY + 0.004, 0);
          knob.scale.set(0.010, 0.012, 0.013);
          decoGroup.add(knob);
          // 挂环：面朝前后（径向-竖向平面），从兽口垂直挂下，环顶嵌入小钮
          const ring = new THREE.Mesh(ringGeoEar, ringMat);
          ring.position.set(side * pivotR, pivotY - RING_R + 0.004, 0);
          decoGroup.add(ring);
        }
      } else {
        for (let k = 0; k < 2; k += 1) {
          const t = snap.dusuBands[k] != null ? snap.dusuBands[k] : (k === 0 ? 0.3 : 0.62);
          const r = sampleRad(snap.rad, t) + 0.016;
          const g = new THREE.TorusGeometry(Math.max(0.03, r), 0.027, 8, 64);
          const m = toColor(sameCol, clayStage ? 0.85 : 0.3);
          disposables.push(g, m);
          const mesh = new THREE.Mesh(g, m);
          mesh.position.y = t * height;
          mesh.rotation.x = Math.PI / 2;
          decoGroup.add(mesh);
        }
      }
    }

    // 镂空：肩部一圈透空小孔（与 2D 一致的 7 孔），改成与瓶面相切的暗片 + 浅色孔沿，
// 不再用鼓出的黑球；位置随器形（height/rad）重算，拖动改形时不会脱模
    if (snap.loukong) {
      const holeCol = clayStage ? [64, 46, 30] : [8, 14, 12];
      const rimCol = mix3(sameCol, [244, 246, 238], clayStage ? 0.26 : 0.4);
      const holeMat = toColor(holeCol, 1.0);
      const rimMat = toColor(rimCol, clayStage ? 0.85 : 0.34);
      disposables.push(holeMat, rimMat);
      const COUNT = 7;
      const holes = new THREE.InstancedMesh(discGeo, holeMat, COUNT);
      const rims = new THREE.InstancedMesh(ringGeo, rimMat, COUNT);
      holes.frustumCulled = false;
      rims.frustumCulled = false;
      const dummy = new THREE.Object3D();
      const q = new THREE.Quaternion();
      const p = new THREE.Vector3();
      for (let k = 0; k < COUNT; k += 1) {
        const u = (k + 0.5) / COUNT;
        const t = 0.74;
        const n = normalAt(snap, t, u);
        p.copy(posAt(snap, t, u, 0));
        q.setFromUnitVectors(UP_Z, n);
        dummy.quaternion.copy(q);
        dummy.position.copy(p).addScaledVector(n, 0.0026);
        dummy.scale.set(0.0305, 0.0238, 1);
        dummy.updateMatrix();
        rims.setMatrixAt(k, dummy.matrix);
        dummy.position.copy(p).addScaledVector(n, 0.0038);
        dummy.scale.set(0.0265, 0.0207, 1);
        dummy.updateMatrix();
        holes.setMatrixAt(k, dummy.matrix);
      }
      holes.instanceMatrix.needsUpdate = true;
      rims.instanceMatrix.needsUpdate = true;
      decoGroup.add(rims, holes);
    }
  }

  // 投影布局：让 3D 瓶身与 2D 拾取坐标完全重合
  const view = { W: 0, H: 0, cx: 0, floorY: 0, S: 1, K: 0.24 };
  function applyLayout() {
    const L = bridge.layout();
    if (!L || !L.W || !L.H) return false;
    if (L.W === view.W && L.H === view.H && L.S === view.S && L.floorY === view.floorY && L.K === view.K) return true;
    view.W = L.W; view.H = L.H; view.cx = L.cx; view.floorY = L.floorY; view.S = L.S; view.K = L.K;
    // 移动 WebView 预算：DPR 上限 1.5、绘制缓冲不超过约 200 万像素
    const dprCap = Math.min(window.devicePixelRatio || 1, 1.5);
    const areaCap = Math.sqrt(2000000 / Math.max(1, L.W * L.H));
    renderer.setPixelRatio(Math.min(dprCap, Math.max(0.5, areaCap)));
    renderer.setSize(L.W, L.H, false);
    const K = L.K;
    const cosA = 1 / Math.sqrt(1 + K * K);
    const sinA = K * cosA;
    const P = L.S / cosA;
    camera.left = -L.W / (2 * P);
    camera.right = L.W / (2 * P);
    camera.top = L.H / (2 * P);
    camera.bottom = -L.H / (2 * P);
    const yCenter = (L.floorY - L.H / 2) / L.S;
    camera.position.set(0, yCenter + sinA * 12, cosA * 12);
    camera.lookAt(0, yCenter, 0);
    camera.near = 0.1;
    camera.far = 40;
    camera.updateProjectionMatrix();
    return true;
  }

  let active = false;
  let lastColorSig = '';
  let loopRunning = false;
  let rafId = 0;
  let contextLostCount = 0;
  let fallbackPermanent = false;

  function stopLoop() {
    loopRunning = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }
  function startLoop() {
    if (loopRunning || fallbackPermanent || document.hidden) return;
    loopRunning = true;
    rafId = requestAnimationFrame(frame);
  }
  function fallbackTo2D(reason) {
    if (fallbackPermanent) return;
    fallbackPermanent = true;
    stopLoop();
    active = false;
    window.__QC3D_ACTIVE__ = false;
    glCanvas.style.display = 'none';
    console.warn('[qingci3d] WebGL 降级为 2D 瓶身渲染：' + reason);
  }

  // 3D 画布上下文丢失/恢复：先退回 2D 瓶身，可恢复则继续 3D；反复丢失则保持 2D
  glCanvas.addEventListener('webglcontextlost', function (ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    contextLostCount += 1;
    stopLoop();
    active = false;
    window.__QC3D_ACTIVE__ = false;
    glCanvas.style.display = 'none';
    if (contextLostCount >= 2) fallbackTo2D('WebGL context lost repeatedly');
  }, false);
  glCanvas.addEventListener('webglcontextrestored', function () {
    if (fallbackPermanent) return;
    glCanvas.style.display = '';
    startLoop();
  }, false);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stopLoop();
    else startLoop();
  }, false);

  function frame() {
    if (!loopRunning || fallbackPermanent) return;
    rafId = requestAnimationFrame(frame);
    if (!applyLayout()) return;
    const snap = bridge.snapshot();
    if (!snap) return;

    root.rotation.y = snap.rot || 0;

    const rebuilt = rebuildGeometry(snap);
    const cSig = colorSig(snap);
    if (rebuilt || cSig !== lastColorSig) {
      lastColorSig = cSig;
      paintVertexColors(geom, snap);
      // 釉/素坯/成器的材质粗糙度与清漆层
      if (snap.key === 'throw' || snap.key === 'carve') {
        bodyMaterial.roughness = 0.9;
        bodyMaterial.clearcoat = 0.0;
        bodyMaterial.bumpScale = 0.50;
      } else if (snap.key === 'glaze') {
        bodyMaterial.roughness = 0.32;
        bodyMaterial.clearcoat = 0.38;
        bodyMaterial.bumpScale = 0.45;
      } else {
        bodyMaterial.roughness = 0.2;
        bodyMaterial.clearcoat = 0.62;
        bodyMaterial.bumpScale = 0.30;
      }
      bodyMaterial.needsUpdate = true;
    }

    const dSig = decoSignature(snap);
    const now = performance.now();
    if (dSig !== lastDecoSig && (now - lastDecoAt > 110 || lastDecoSig === '')) {
      lastDecoSig = dSig;
      lastDecoAt = now;
      rebuildDeco(snap);
    }

    try {
      renderer.render(scene, camera);
    } catch (err) {
      fallbackTo2D('render failed');
      return;
    }
    if (!active) {
      active = true;
      window.__QC3D_ACTIVE__ = true;
      window.__QC3D_WORKSHOP__ = {
        ready: true,
        getStats: function () {
          const info = renderer.info;
          return {
            triangles: geom && geom.index ? geom.index.count / 3 : (geom ? geom.attributes.position.count / 3 : 0),
            calls: info.render.calls,
            decoChildren: decoGroup.children.length,
          };
        },
      };
    }
  }

  // 测试存档重置：移动端不依赖原生 confirm，点两次确认
  const resetBtn = document.getElementById('qcTestReset');
  if (resetBtn) {
    let armTimer = 0;
    resetBtn.addEventListener('click', function () {
      if (resetBtn.classList.contains('is-armed')) {
        resetBtn.textContent = '正在重置…';
        bridge.resetTest();
        return;
      }
      resetBtn.classList.add('is-armed');
      resetBtn.textContent = '再点一次确认重置';
      clearTimeout(armTimer);
      armTimer = setTimeout(function () {
        resetBtn.classList.remove('is-armed');
        resetBtn.textContent = '重置测试存档';
      }, 3000);
    });
  }

  startLoop();
  }

  if (window.__QINGCI_3D__) boot3d();
  else window.addEventListener('qingci3d-bridge-ready', boot3d, { once: true });
})();