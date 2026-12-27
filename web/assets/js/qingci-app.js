(function(){
  'use strict';

  /* ---------- 环境与基础 ---------- */
  var reducedMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var prefersReduced = !!(reducedMQ && reducedMQ.matches);
  if (reducedMQ && reducedMQ.addEventListener) {
    reducedMQ.addEventListener('change', function(e){
      prefersReduced = e.matches;
      syncAll();
    });
  }

  var TAU = Math.PI * 2;
  var NR = 60;          // 环向分段（层）
  var NS = 84;          // 周向分段
  var MU = 64;          // 露胎手绘：横向涂抹分段（与柳叶笔式圈涂对应）
  var GLAZE_CUSTOM_MIN = 0.55; // 手绘露胎至少圈涂覆盖 55% 方可入窑
  var K = 0.24;         // 俯视倾角系数
  var CM_PER_UNIT = 20; // 1 个世界单位 = 20 cm
  var FIRE_MS = 16000;  // 烧制动画时长

  var CLAY = [199, 173, 143];
  var POWDER_TO = [232, 234, 226];
  var FOOT_FIRED = [112, 80, 58];

  var GLAZES = {
    fenqing: {
      name: '粉青', fe: 1.35, target: 1240, best: [1230, 1250], style: '弟窑', thickness: 0.8, ideal: '粉青',
      final: [137, 164, 152], crackle: 0,
      defaultFire: { temp: 1240, reduction: 85, soak: 2, cooling: 78 },
      hint: '粉青：Fe 1.2–1.5%，1230–1250℃，还原焰，釉层 0.8 mm 左右'
    },
    meiziqing: {
      name: '梅子青', fe: 2.0, target: 1270, best: [1260, 1280], style: '弟窑', thickness: 1.2, ideal: '梅子青',
      final: [76, 112, 88], crackle: 0,
      defaultFire: { temp: 1270, reduction: 90, soak: 3, cooling: 80 },
      hint: '梅子青：Fe 1.8–2.2%，1260–1280℃，强还原，厚釉 1.2 mm、保温 2–4 h'
    },
    tianqing: {
      name: '天青', fe: 1.05, target: 1260, best: [1245, 1275], style: '弟窑', thickness: 0.8, ideal: '天青',
      final: [166, 201, 204], crackle: 0.2,
      defaultFire: { temp: 1260, reduction: 80, soak: 2, cooling: 75 },
      hint: '天青：Fe 约 1%，1245–1275℃ 强还原，釉层 0.8 mm 左右'
    },
    yuebai: {
      name: '月白', fe: 0.8, target: 1250, best: [1230, 1270], style: '弟窑', thickness: 0.4, ideal: '月白',
      final: [222, 232, 226], crackle: 0,
      defaultFire: { temp: 1250, reduction: 65, soak: 1, cooling: 72 },
      hint: '月白：Fe 约 0.8%，薄釉 0.4 mm，1250℃ 左右中强还原'
    },
    mihuang: {
      name: '米黄开片', fe: 1.25, target: 1245, best: [1220, 1265], style: '哥窑风', thickness: 1.2, ideal: '米黄',
      final: [211, 194, 150], crackle: 1,
      defaultFire: { temp: 1245, reduction: 45, soak: 1.5, cooling: 68 },
      hint: '米黄开片：Fe 约 1.2%，弱还原或氧化焰，1220–1265℃，厚釉 1.2 mm 易成冰裂'
    }
  };

  var SPECIES_ORDER = ['淡青', '艾青', '粉青', '梅子青', '豆青', '米黄', '天青', '翠青', '灰青', '月白'];
  var PALETTE = {
    '淡青': {
      rgb: [185, 212, 198], family: '青釉',
      hint: '粉青、梅子青等厚釉在 1228℃ 以下的低温段，釉未完全乳浊'
    },
    '艾青': {
      rgb: [144, 170, 142], family: '青釉',
      hint: '低铁釉（月白）用弱还原焰，还原度 25–55%，青中泛灰绿'
    },
    '粉青': {
      rgb: [137, 164, 152], family: '青釉',
      hint: 'Fe 1.2–1.5%，1230–1250℃，强还原；中釉 0.8 mm、保温 2 h'
    },
    '梅子青': {
      rgb: [76, 112, 88], family: '青釉',
      hint: 'Fe 1.8–2.2%，1260–1280℃，强还原；厚釉 1.2 mm、保温 ≥2 h'
    },
    '豆青': {
      rgb: [126, 158, 113], family: '青釉',
      hint: '粉青、梅子青在弱还原下，或火候偏高、保温不足时，青中带黄绿'
    },
    '米黄': {
      rgb: [211, 194, 150], family: '黄釉',
      hint: '还原度低于 25% 的氧化焰，或选「米黄开片」弱还原烧成'
    },
    '天青': {
      rgb: [166, 201, 204], family: '蓝青釉',
      hint: '天青釉 1245–1275℃ 强还原；或月白高温、加厚釉层'
    },
    '翠青': {
      rgb: [112, 176, 145], family: '青釉',
      hint: '天青釉在 1278℃ 以上强还原，玻化增强、色转明翠'
    },
    '灰青': {
      rgb: [148, 170, 164], family: '青釉',
      hint: '天青釉在弱还原焰下还原不足，青中带灰'
    },
    '月白': {
      rgb: [222, 232, 226], family: '白青釉',
      hint: '月白釉 0.4 mm 薄釉、强还原、约 1250℃；或天青薄釉保温不足'
    },
    '生烧微青': {
      rgb: [198, 192, 168], family: '窑病',
      hint: '最高窑温低于 1200℃，胎釉未熟，釉面发蒙'
    },
    '过火流釉': {
      rgb: [117, 136, 88], family: '窑病',
      hint: '最高窑温高于 1308℃，釉料过熔，易流釉、惊裂'
    }
  };
  var ATLAS_KEY = 'qingci_atlas_v1';
  var ATLAS_MAX = 200;
  var ATLAS_PAGE = 12;
  var RECORDS_BASE_MAX = 24;
  var RECORDS_EXPANDED_MAX = 200;
  var RECORDS_CAP_KEY = 'qingci_records_cap_v1';
  var RECORDS_EXPAND_COST = 100;
  var STORAGE_NOTICE_KEY = 'qingci_storage_notice_v1';
  var SKIP_UNLOCK_KEY = 'qingci_skip_unlocked_v1';
  var storageNotice = { full24: false, full200: false };
  var skipToastTimer = 0;
  var recordsSelecting = false;
  var recordsSelected = {};
  var recordsToastTimer = 0;
  var confirmAction = null;
  var confirmCancelAction = null;
  var ATLAS_CATS = [
    { id: 'all', label: '全部' },
    { id: 'glaze', label: '釉色' },
    { id: 'shape', label: '器形' },
    { id: 'craft', label: '工艺' },
    { id: 'grade', label: '品级' },
    { id: 'mode', label: '路线' }
  ];
  var RECORD_CATS = [
    { id: 'all', label: '全部' },
    { id: 'glaze', label: '釉色' },
    { id: 'shape', label: '器形' },
    { id: 'craft', label: '工艺' },
    { id: 'grade', label: '品级' },
    { id: 'mode', label: '路线' },
    { id: 'time', label: '时间' }
  ];
  var ATLAS_CRAFT_ORDER = ['素面', '莲瓣纹', '弦纹', '刻划', '点彩', '印花', '贴花', '露胎', '泥条弦带', '兽面耳挂环', '镂空', '素烧', '多次施釉'];
  var CRAFT_SIGILS = {
    '莲瓣纹': '莲瓣', '弦纹': '弦影', '刻划': '刀痕', '印花': '菱花', '贴花': '团花',
    '点彩': '星斑', '露胎': '赭足', '泥条弦带': '弦带', '兽面耳挂环': '兽面', '镂空': '透影', '素烧': '素骨', '多次施釉': '三浸'
  };
  var WORKSHOP_KEY = 'qingci_workshop_v2';
  var WORKSHOP_SCHEMA = 3;
  var PROCESS_ORDER = ['sushao', 'duoci'];
  var DECOR_ORDER = ['loutai', 'diancai', 'yinhua', 'tiehua', 'dusu', 'loukong'];
  var CRAFT_ORDER = PROCESS_ORDER.concat(DECOR_ORDER);
  // v1.4：工序（素烧、多次施釉）与装饰（露胎、点彩、印花、贴花、泥条弦带、镂空）分两条可叠加的线，不再互斥。
  var CRAFT_CONFLICTS = {};
  var CRAFTS = {
    loutai:  { name: '露胎',     tier: '装饰', group: 'decor', price: 45,  desc: '可用柳叶笔圈涂上釉、留白露胎，也可先整瓶浸釉再擦釉留白；上釉至少 55% 才能完成，留白比例会进入成相与评分。可与素烧、多次施釉同时启用。' },
    diancai: { name: '点彩',     tier: '装饰', group: 'decor', price: 45,  desc: '用紫金土含铁彩料在坯身点出褐斑：淡、中、浓三档，另有少量铜红实验料。默认釉上，最多 20 点（手机 16 点）；铁料、釉厚与窑温共同决定烧成深浅。' },
    yinhua:  { name: '印花',     tier: '装饰', group: 'decor', price: 65,  desc: '用印模或戳印在素坯上成批压出菱花印痕，规整挺括，是成批复制纹样的方法。' },
    tiehua:  { name: '贴花',     tier: '装饰', group: 'decor', price: 65,  desc: '三步贴合：模具压印泥片 → 修边压实 → 贴到干湿度相近的瓶腹。可选团花、莲瓣、菊花，以及同釉、露胎、紫金土三种呈色。' },
    sushao:  { name: '素烧',     group: 'process', tier: '工序', price: 65,  desc: '施釉前先经 600℃ 素烧胎体，再施釉入窑；素烧会真实占用一步，并让成器更稳、开片风险略降。多次施釉会自动带出前置素烧。' },
    duoci:   { name: '多次施釉', tier: '工序', group: 'process', price: 65,  desc: '传统口径 500–600℃ 素烧：初釉 0.3 → 素烧 500℃ → 中釉 0.5 → 素烧 550℃ → 大釉 0.9 mm → 素烧 600℃；三层合计成釉 1.7 mm，每遍浸满全瓶并保留本遍釉色。会自动带出前置素烧。' },
    dusu:    { name: '泥条弦带', tier: '装饰', group: 'decor', price: 90,  desc: '在肩腹堆贴两道圆润泥条弦带，或改用兽面耳挂环模板：颈部贴塑兽面耳并挂圆环。弦带可在拉坯页拖动泥条或拖滑杆调整上下位置。' },
    loukong: { name: '镂空',     tier: '装饰', group: 'decor', price: 110, desc: '在瓶肩镂出一圈透空小孔，透光见影。' }
  };
  var DOT_PIGMENTS = {
    light:  { name: '紫金土·淡', color: '#8d6a4d', iron: 0.06 },
    mid:    { name: '紫金土·中', color: '#6b3f28', iron: 0.11 },
    strong: { name: '紫金土·浓', color: '#3d2418', iron: 0.17 },
    copper: { name: '铜红·实验', color: '#8f3a2a', iron: 0.04 }
  };
  var workshop = { coins: 0, unlocked: {}, selected: {}, firstBonus: false };

  var PRESETS = {
    cylinder: { h: 1.05, label: '直筒瓶', pts: [[0,.275],[.018,.302],[.045,.312],[.075,.304],[.105,.292],[.14,.322],[.18,.338],[.36,.342],[.6,.338],[.8,.328],[.885,.302],[.94,.292],[.972,.296],[.992,.326],[1,.348]] },
    meiping:  { h: 1.25, label: '梅瓶',   pts: [[0,.22],[.08,.27],[.35,.31],[.62,.40],[.78,.44],[.88,.33],[.94,.17],[1,.165]] },
    yuhuchun: { h: 1.32, label: '玉壶春瓶', pts: [[0,.24],[.08,.30],[.28,.42],[.42,.40],[.58,.25],[.74,.145],[.9,.12],[1,.19]] },
    gu:       { h: 1.00, label: '鼓腹瓶', pts: [[0,.24],[.08,.31],[.3,.46],[.52,.50],[.72,.45],[.86,.30],[.94,.22],[1,.225]] }
  };

  /* ---------- 图鉴分类图标与器形/工艺/品级/路线谱 ---------- */
  function catIconSvg(id) {
    var body = '';
    if (id === 'all') body = '<rect x="2.2" y="2.2" width="4.6" height="4.6" rx="1.1"/><rect x="9.2" y="2.2" width="4.6" height="4.6" rx="1.1"/><rect x="2.2" y="9.2" width="4.6" height="4.6" rx="1.1"/><rect x="9.2" y="9.2" width="4.6" height="4.6" rx="1.1"/>';
    else if (id === 'mine') body = '<path d="M4.2 2.2h7.6v11.6L8 10.9l-3.8 2.9V2.2z"/><path d="M6.2 5.2h3.6"/>';
    else if (id === 'glaze') body = '<path d="M8 1.7C8 1.7 3.5 6.6 3.5 9.7a4.5 4.5 0 0 0 9 0C12.5 6.6 8 1.7 8 1.7z"/><path d="M5.8 9.9c.2 1.3 1 2 2.1 2.2"/>';
    else if (id === 'shape') body = '<path d="M6 1.8h4v2.1c0 1.3 2 2.2 2 4.6v5c0 .9-.7 1.6-1.6 1.6H5.6C4.7 15.1 4 14.4 4 13.5v-5c0-2.4 2-3.3 2-4.6V1.8z"/><path d="M6 4.1h4"/>';
    else if (id === 'craft') body = '<path d="M11.7 2.3l2 2-8 8-2.8.8.8-2.8z"/><path d="M9.3 4.7l2 2"/>';
    else if (id === 'grade') body = '<circle cx="8" cy="8" r="5.6"/><path d="M8 4.6l1.1 2.2 2.4.3-1.7 1.7.4 2.4L8 10l-2.2 1.2.4-2.4L4.5 7.1l2.4-.3z"/>';
    else if (id === 'mode') body = '<path d="M2.6 12.4c2.7 0 2.8-3.8 5.4-3.8s2.8-3.8 5.4-3.8"/><circle cx="2.6" cy="12.4" r="1.2"/><circle cx="13.4" cy="4.8" r="1.2"/>';
    return '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + body + '</svg>';
  }
  var SHAPE_GUIDE_PTS = {
    '直筒瓶': PRESETS.cylinder.pts,
    '梅瓶': PRESETS.meiping.pts,
    '玉壶春瓶': PRESETS.yuhuchun.pts,
    '鼓腹瓶': PRESETS.gu.pts,
    '直筒式小瓶': [[0,.265],[.05,.29],[.2,.30],[.7,.295],[.9,.28],[1,.26]],
    '梅瓶式': [[0,.2],[.08,.25],[.35,.31],[.62,.39],[.78,.43],[.9,.32],[.96,.17],[1,.16]],
    '丰肩瓶': [[0,.23],[.08,.28],[.3,.34],[.6,.42],[.78,.45],[.9,.36],[.97,.24],[1,.2]],
    '鼓腹式': PRESETS.gu.pts,
    '小口瓶': [[0,.22],[.08,.27],[.3,.4],[.5,.44],[.7,.38],[.86,.22],[.95,.1],[1,.09]]
  };
  var ATLAS_GUIDES = {
    shape: {
      title: '器形谱', sub: '点选已收录的器形可查看制作记录；未集器形先作谱录参考',
      order: ['直筒瓶', '梅瓶', '玉壶春瓶', '鼓腹瓶', '直筒式小瓶', '梅瓶式', '丰肩瓶', '鼓腹式', '小口瓶'],
      meta: '瓶式',
      hints: {
        '直筒瓶': '器身直落，线条利落，最见拉坯基本功。',
        '梅瓶': '丰肩瘦底，口小腹长，经典宋式瓶形。',
        '玉壶春瓶': '撇口细颈、垂腹修长，线条柔婉。',
        '鼓腹瓶': '腹部饱满外鼓，重心沉稳。',
        '直筒式小瓶': '手修直壁小瓶，比例略收。',
        '梅瓶式': '丰肩收足的梅瓶变体。',
        '丰肩瓶': '肩部更宽，自肩往下渐收。',
        '鼓腹式': '最大腹径下移，腹圆而稳。',
        '小口瓶': '口颈细小、腹部圆鼓。'
      }
    },
    craft: {
      title: '工艺谱', sub: '工序与装饰分开计数；点选已收录的工艺可查看制作记录，卡牌印记与雅号仍按项累加',
      order: ATLAS_CRAFT_ORDER,
      meta: '工艺',
      metas: { '素烧': '工序', '多次施釉': '工序' },
      hints: {
        '素面': '不施刻划，只凭釉色与器形取胜。',
        '莲瓣纹': '一刀压一瓣，釉厚处见深浅。',
        '弦纹': '平行弦线绕瓶一周，节奏分明。',
        '刻划': '自由下刀，线条随手势走。',
        '点彩': '紫金土含铁彩料点出褐斑，铁料越浓、釉越厚、火越足，发色越深。',
        '印花': '模印或戳印成批压出菱花，是复制纹样的方法。',
        '贴花': '压印泥片、修边压实、贴合瓶腹三步做成；可选同釉、露胎或紫金土。',
        '露胎': '留白不施釉，烧成后露出赭红胎骨；上釉至少 55% 才能完成。',
        '泥条弦带': '肩腹两道圆润泥条弦带，同釉浅浮雕，可调上下位置。',
        '兽面耳挂环': '颈部贴塑兽面耳并挂圆环，属立体塑贴件。',
        '镂空': '透雕孔洞，釉光透影。',
        '素烧': '施釉前先经 600℃ 素烧胎体，成器更稳、开片略降。',
        '多次施釉': '三浸三烧，传统口径 500–600℃ 素烧，三层合计成釉 1.7 mm：每遍浸满全瓶并保留本遍釉色。'
      }
    },
    grade: {
      title: '品级谱', sub: '按出窑评分划分：珍品 ≥86、佳作 ≥70、普品 ≥55；带缺陷或低于 55 分归入窑病',
      order: ['珍品', '佳作', '普品', '窑病'],
      metas: { '珍品': '86 分及以上', '佳作': '70–85 分', '普品': '55–69 分', '窑病': '低于 55 或带缺陷' },
      hints: {
        '珍品': '火候与釉层都落在适烧窗口，成相最稳。',
        '佳作': '成相可用，略有偏差，调火后更稳。',
        '普品': '有窑变趣味，釉面或发色不太理想。',
        '窑病': '参数偏离较多，或带流釉、惊裂等缺陷。'
      }
    },
    mode: {
      title: '路线谱', sub: '三种制作路线：经典五步与装饰工坊可结算铜币，窑火实验不产铜币',
      order: ['经典五步', '装饰工坊', '窑火实验'],
      metas: { '经典五步': '完整五步 · 产铜币', '装饰工坊': '先定器形 · 产铜币', '窑火实验': '速试 · 不产铜币' },
      hints: {
        '经典五步': '拉坯、刻花、施釉、烧制、成器，完整体验一只青瓷的诞生。',
        '装饰工坊': '先拉坯定器形，再用已解锁工艺装饰，施釉烧制。',
        '窑火实验': '跳过拉坯与刻花，直接选釉调火看成相与开片。'
      }
    }
  };

  var GUIDE_ICON_MAP = {
    craft: {
      '素面': 'craft_sumian.webp', '莲瓣纹': 'craft_lianbanwen.webp', '弦纹': 'craft_xianwen.webp',
      '刻划': 'craft_kehua.webp', '点彩': 'craft_diancai.webp', '印花': 'craft_yinhua.webp',
      '贴花': 'craft_tiehua.webp', '露胎': 'craft_loutai.webp', '泥条弦带': 'craft_dusu.webp', '兽面耳挂环': 'craft_dusu_ear.webp',
      '镂空': 'craft_loukong.webp', '素烧': 'craft_sushao.webp', '多次施釉': 'craft_duoci.webp'
    },
    grade: {
      '珍品': 'grade_zhenpin.webp', '佳作': 'grade_jiazuo.webp', '普品': 'grade_pupin.webp', '窑病': 'grade_yaobing.webp'
    },
    mode: {
      '经典五步': 'route_jingdian.webp', '装饰工坊': 'route_zhuangshi.webp', '窑火实验': 'route_yaohuo.webp'
    }
  };
  function renderGuideIcon(holder, cat, val) {
    var file = GUIDE_ICON_MAP[cat] && GUIDE_ICON_MAP[cat][val];
    holder.innerHTML = '';
    if (!file) { holder.innerHTML = guideIconSvg(cat, val); return; }
    var img = document.createElement('img');
    img.className = 'guide-ico-img';
    img.src = 'assets/icons/' + file;
    img.alt = '';
    img.loading = 'lazy';
    img.onerror = function () { holder.innerHTML = guideIconSvg(cat, val); };
    holder.appendChild(img);
  }
  function shapePathFromPts(pts) {
    var right = [], left = [], i, p;
    for (i = 0; i < pts.length; i++) {
      p = pts[i];
      right.push((28 + p[1] * 50).toFixed(1) + ',' + (54 - p[0] * 44).toFixed(1));
    }
    for (i = pts.length - 1; i >= 0; i--) {
      p = pts[i];
      left.push((28 - p[1] * 50).toFixed(1) + ',' + (54 - p[0] * 44).toFixed(1));
    }
    return 'M' + right.join(' L') + ' L' + left.join(' L') + ' Z';
  }
  function guideIconSvg(cat, val) {
    var V = 'M20 6h16v3c-2 2-3 5-3 9v25c0 4 1 5 3 7H20c2-2 3-3 3-7V18c0-4-1-7-3-9V6z';
    var inner = '';
    if (cat === 'shape') {
      var pts = SHAPE_GUIDE_PTS[val] || PRESETS.cylinder.pts;
      inner = '<path d="' + shapePathFromPts(pts) + '" fill="rgba(180,210,195,.12)" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>';
    } else if (cat === 'craft') {
      if (val === '素面') inner = '<path d="' + V + '" fill="rgba(180,210,195,.08)" stroke="currentColor"/>';
      else if (val === '莲瓣纹') inner = '<path d="M28 44c-9-4-14-12-14-22 7 2 11 7 14 13 3-6 7-11 14-13 0 10-5 18-14 22z"/><path d="M28 44V28"/><path d="M20 42c2-5 5-8 8-10"/><path d="M36 42c-2-5-5-8-8-10"/>';
      else if (val === '弦纹') inner = '<path d="M16 14h24"/><path d="M18 20h20"/><path d="M15 28c8 4 18 4 26 0"/><path d="M15 36c8 4 18 4 26 0"/><path d="M17 44c7 3 15 3 22 0"/>';
      else if (val === '刻划') inner = '<path d="M12 44L38 12l6 5L18 48z"/><path d="M34 17l6 5"/><path d="M16 38l12-14"/><path d="M20 43l12-14"/>';
      else if (val === '点彩') inner = '<path d="' + V + '" fill="rgba(180,210,195,.07)" stroke="currentColor"/><circle cx="23" cy="27" r="2.6" fill="#b43c2c" stroke="none"/><circle cx="33" cy="23" r="2.2" fill="#385e86" stroke="none"/><circle cx="30" cy="34" r="2.8" fill="#c49a3a" stroke="none"/><circle cx="21" cy="37" r="2" fill="#4d7b5e" stroke="none"/><circle cx="36" cy="40" r="1.8" fill="#6e4a72" stroke="none"/>';
      else if (val === '印花') inner = '<path d="M28 8l14 14-14 14-14-14z"/><path d="M28 17l5 5-5 5-5-5z"/><circle cx="28" cy="22" r="1.6" fill="currentColor" stroke="none"/><path d="M14 44h28"/>';
      else if (val === '贴花') inner = '<circle cx="28" cy="28" r="5"/><path d="M28 12c4 6 4 10 0 15-4-5-4-9 0-15z"/><path d="M28 29c6-4 10-4 15 0-5 4-9 4-15 0z"/><path d="M28 27c4 6 4 10 0 15-4-5-4-9 0-15z"/><path d="M27 28c-6 4-10 4-15 0 5-4 9-4 15 0z"/>';
      else if (val === '露胎') inner = '<path d="' + V + '" fill="rgba(180,210,195,.08)" stroke="currentColor"/><path d="M20 41c5 2 11 2 16 0v5H20z" fill="rgba(164,116,77,.82)" stroke="none"/>';
      else if (val === '泥条弦带') inner = '<path d="M8 27c5-6 10-6 15 0s10 6 15 0 8-4 10-1"/><path d="M8 36c5-6 10-6 15 0s10 6 15 0 8-4 10-1"/><circle cx="15" cy="24" r="2.2" fill="currentColor" stroke="none"/><circle cx="28" cy="28" r="2.2" fill="currentColor" stroke="none"/><circle cx="40" cy="24" r="2.2" fill="currentColor" stroke="none"/>';
      else if (val === '兽面耳挂环') inner = '<path d="M7 23c4-5 9-5 12 0v8c-3 5-8 5-12 0z"/><path d="M33 23c4-5 9-5 12 0v8c-3 5-8 5-12 0z"/><circle cx="12" cy="36" r="4"/><circle cx="40" cy="36" r="4"/>';
      else if (val === '镂空') inner = '<path d="' + V + '" fill="rgba(180,210,195,.04)" stroke="currentColor"/><circle cx="23" cy="25" r="3"/><circle cx="33" cy="25" r="3"/><circle cx="28" cy="34" r="3"/><circle cx="21" cy="39" r="2.2"/><circle cx="35" cy="39" r="2.2"/>';
      else if (val === '素烧') inner = '<path d="' + V + '" fill="rgba(196,154,122,.22)" stroke="#c49a7e"/><path d="M28 15c4 5 6 8 6 12a6 6 0 0 1-12 0c0-4 2-7 6-12z" fill="rgba(221,141,92,.26)" stroke="#dd8d5c"/><path d="M28 23c2 2 3 4 3 5.5a3 3 0 0 1-6 0c0-1.5 1-3.5 3-5.5z" fill="#dd8d5c" stroke="none"/>';
      else if (val === '多次施釉') inner = '<path d="M12 36c10 6 22 6 32 0" stroke="#7ea994"/><path d="M12 29c10 6 22 6 32 0" stroke="#a9c9bb"/><path d="M12 22c10 6 22 6 32 0" stroke="#d5e7dd"/><path d="M28 13v30" stroke="#8fb7a6"/><path d="M23 17l5-5 5 5" stroke="#8fb7a6"/>';
    } else if (cat === 'grade') {
      if (val === '珍品') inner = '<path d="M28 7l15 13-15 22L13 20z" fill="rgba(180,210,195,.16)" stroke="currentColor"/><path d="M13 20h30"/><path d="M28 7l-5 13 5 22 5-22z"/><path d="M18 13l-5 7M38 13l5 7"/>';
      else if (val === '佳作') inner = '<circle cx="28" cy="28" r="18"/><path d="M28 15l4 8 9 1-6.5 6.5L36 40l-8-4.5L20 40l1.5-9.5L15 24l9-1z" fill="rgba(180,210,195,.14)"/>';
      else if (val === '普品') inner = '<circle cx="28" cy="28" r="17"/><circle cx="28" cy="28" r="11" stroke-dasharray="2 4"/>';
      else if (val === '窑病') inner = '<circle cx="28" cy="28" r="17" stroke-dasharray="7 4"/><path d="M28 11l-5 10 8 6-7 8 6 10"/>';
    } else if (cat === 'mode') {
      if (val === '经典五步') inner = '<path d="M9 41h38"/><circle cx="13" cy="36" r="3.8" fill="rgba(180,210,195,.2)"/><circle cx="21" cy="31" r="3.8"/><circle cx="29" cy="26" r="3.8"/><circle cx="37" cy="21" r="3.8"/><circle cx="45" cy="16" r="3.8" fill="currentColor"/>';
      else if (val === '装饰工坊') inner = '<path d="M12 43c6-2 10-5 13-10 3 5 7 8 13 10-6 2-11 3-13 6-2-3-7-4-13-6z"/><path d="M28 24V10"/><path d="M22 12l6-4 6 4"/>';
      else if (val === '窑火实验') inner = '<path d="M28 8c7 9 14 15 14 24a14 14 0 0 1-28 0c0-5 2-9 6-13 1 5 3 8 6 10 0-8 1-14 2-21z" fill="rgba(221,141,92,.18)" stroke="#dd8d5c"/><path d="M28 26c4 4 6 7 6 11a6 6 0 0 1-12 0c0-4 2-7 6-11z" fill="rgba(221,141,92,.35)" stroke="none"/>';
    }
    return '<svg viewBox="0 0 56 56" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + inner + '</svg>';
  }

  var STEPS = [
    {
      key: 'throw', hud: '第一步 · 拉坯', primary: '完成拉坯',
      noteTitle: '拉坯，把泥立在轮心',
      noteBody: '泥团定在轮心，随轮转动，手掌蘸水沿着器壁向上提、向内推。手停在某一圈，那只瓶的线条就定在那一圈。按住瓶身左右拖动是推宽或收窄，上下拖动是拉高或压低；也可以直接借一个参照器形再接着修。',
      noteSrc: '小记：拉坯讲究一气呵成，器壁的厚薄与起伏都在转轮上完成，所以直筒、梅瓶、玉壶春的线条各有一口气在。'
    },
    {
      key: 'carve', hud: '第二步 · 刻花', primary: '完成刻花',
      noteTitle: '刻花，让刀痕透到釉下',
      noteBody: '青瓷的釉层厚而透，胎上刻划的深浅会在施釉后显出来：刀深处积釉，颜色更浓；刀浅处釉薄，颜色更淡。点一种纹样直接刻上瓶身，或选「自由刻划」，按住瓶身自己下刀。',
      noteSrc: '龙泉窑常见莲瓣、弦纹、水波等装饰；也有大量不施刻划、只靠釉色与器形取胜的素面器。'
    },
    {
      key: 'glaze', hud: '第三步 · 施釉', primary: '完成施釉',
      noteTitle: '施釉，给胎穿上一层青',
      noteBody: '釉以铁为呈色剂：铁的含量、釉层厚薄、窑温与气氛，最后都会写进颜色里。先点选一种釉，再选釉层厚薄（薄釉 0.4 mm、中釉 0.8 mm、厚釉 1.2 mm），然后按住「浸釉」或按住瓶身，看着釉线自瓶口向下流到圈足附近，松开手停住。启用「露胎」后，可在瓶身用柳叶笔式圈涂：拖出一圈，圈内上釉，留白处不施釉，烧成后露出赭色胎骨；点「整瓶浸釉」则保留圈足上方的胎带。',
      noteSrc: '《龙泉青瓷志》第四章书页 136–139：传统龙泉青瓷素烧与浸釉交替进行，3–5 次叠加，每层素烧温度递增 50℃；粉青釉含铁 1.2–1.5%、梅子青釉含铁 1.8–2.2%，釉层 0.5–0.8 mm 为佳，厚者 1–2 mm。'
    },
    {
      key: 'fire', hud: '第四步 · 烧制', primary: '点火烧制',
      noteTitle: '烧制，调准火候看成相',
      noteBody: '入窑后依次经过排湿烘干、氧化分解、恒温均热、还原升温、高温保温与缓冷。点开下方「窑火控制」调最高窑温、还原程度、保温时长与冷却速度：还原焰把釉里的三价铁还原成二价铁，青才显出来；温度过高会流釉，气氛偏氧化则会转黄。粉青宜 1230–1250℃，梅子青宜 1260–1280℃，厚釉还要保温 2–4 小时。冷却时釉面收缩形成多边形发丝裂纹，称开片：冰裂、鱼子、细密或大片，均由釉层与冷却速度决定，与胎面刻划不是同一种纹路。',
      noteSrc: '《龙泉青瓷志》第四章书页 139–140、151–152：烧成六阶；梅子青与粉青的差距约在 20–30℃；厚釉 0.8–1.2 mm 配 1250–1280℃ 成大片，薄釉 0.3–0.5 mm 配 1280–1300℃ 成细片。故宫博物院研究显示宋元龙泉窑烧成温度约 1220–1310℃。'
    },
    {
      key: 'finish', hud: '第五步 · 成器', primary: '再做一个',
      noteTitle: '成器，一泓青出窑',
      noteBody: '釉面从灰白转成一泓青。同一只瓶，换一种釉色、釉层或窑温，出窑都不会完全相同。左右拖动瓶身可以转着看；成品已自动收入「制作记录」，可按釉色、器形、工艺、品级、路线或时间筛选，也可以直接搜索器名与日期；工艺越多，器名上的卡牌式印记与雅号也会逐步展开。第一次成器后，之后每次制作都会解锁操作栏的「跳过」，可以跳过当前工序。',
      noteSrc: '分类口径：第 3 册课程图表「风格 → 釉色（十色）→ 造型 → 装饰」四层读法；图鉴条件据《龙泉青瓷志》第四章成相数据整理。'
    }
  ];

  /* ---------- 状态 ---------- */
  var state = {
    stage: 0,
    maxStage: 0,
    mode: 'classic',
    height: 1.05,
    rad: new Float32Array(NR + 1),
    rot: 0,
    carveTool: 'free',
    carveFlags: { lotus: false, line: false, free: false, print: false, applique: false },
    glazeType: 'fenqing',
    glazeThickness: 0.8,
    glazeLevel: 0,
    glazeRounds: 0,
    glazeBisqueCount: 0,
    glazeLayers: [],
    duociPassGlazes: ['fenqing', 'fenqing', 'fenqing'],
    glazeMask: new Uint8Array(NR * MU),
    glazeMaskUsed: false,
    glazeCoverage: 0,
    glazeLasso: null,
    sushaoDone: false,
    firing: { temp: 1240, reduction: 85, soak: 2, cooling: 78 },
    fire: { active: false, done: false, t0: 0 },
    result: null,
    resultName: '',
    resultCoins: 0,
    resultBonus: 0,
    atlas: [],
    skipUnlocked: false,
    atlasFilter: null,
    atlasCategory: 'all',
    atlasSearch: '',
    atlasLimit: ATLAS_PAGE,
    recordsCategory: 'all',
    recordsFilter: null,
    recordsSearch: '',
    recordsLimit: ATLAS_PAGE,
    activePreset: 'cylinder',
    modified: false,
    tween: null,
    hover: null,
    drag: null,
    pointer: null,
    strokes: [],
    activeStroke: null,
    dots: [],
    dotColor: '#8c4a27',
    dotPigment: 'mid',
    dotLayer: 'over',
    dotLegacy: false,
    appliques: [],
    appliqueStyle: 'rosette',
    appliqueColor: 'sameGlaze',
    appliqueStep: 0,
    dusuTemplate: 'bands',
    dusuBands: [0.30, 0.62],
    dusuItems: [{ type: 'band', t: 0.30 }, { type: 'band', t: 0.62 }],
    crackleLines: []
  };
  var carveCells = new Uint8Array((NR + 1) * NS);

  /* ---------- DOM ---------- */
  var stageEl = document.getElementById('stage');
  var canvas = document.getElementById('vaseCanvas');
  var fallbackEl = document.getElementById('fallback');
  var hudLeft = document.getElementById('hudLeft');
  var hudRight = document.getElementById('hudRight');
  var stageTip = document.getElementById('stageTip');
  var noteTitle = document.getElementById('noteTitle');
  var noteBody = document.getElementById('noteBody');
  var noteSrc = document.getElementById('noteSrc');
  var statsEl = document.getElementById('stats');
  var hintEl = document.getElementById('hint');
  var btnNext = document.getElementById('btnNext');
  var btnBack = document.getElementById('btnBack');
  var btnSkip = document.getElementById('btnSkip');
  var skipToast = document.getElementById('skipToast');
  var btnSave = document.getElementById('btnSave');
  var dipBtn = document.getElementById('dipBtn');
  var dipLabel = document.getElementById('dipLabel');
  var brushClear = document.getElementById('brushClear');
  var glazeModeNote = document.getElementById('glazeModeNote');
  var dotColorRow = document.getElementById('dotColorRow');
  var dotColorChips = document.getElementById('dotColorChips');
  var dotColorInput = document.getElementById('dotColorInput');
  var dotColorHex = document.getElementById('dotColorHex');
  var dotSwatches = dotColorChips ? Array.prototype.slice.call(dotColorChips.querySelectorAll('[data-dot-color]')) : [];
  var dotPigmentChips = document.getElementById('dotPigmentChips');
  var dotLayerChips = document.getElementById('dotLayerChips');
  var dotPigmentBtns = dotPigmentChips ? Array.prototype.slice.call(dotPigmentChips.querySelectorAll('[data-dot-pigment]')) : [];
  var dotLayerBtns = dotLayerChips ? Array.prototype.slice.call(dotLayerChips.querySelectorAll('[data-dot-layer]')) : [];
  var dotLab = document.getElementById('dotLab');
  var appliqueStepChips = document.getElementById('appliqueStepChips');
  var appliqueStepBtns = appliqueStepChips ? Array.prototype.slice.call(appliqueStepChips.querySelectorAll('[data-applique-step]')) : [];
  var appliqueStepNote = document.getElementById('appliqueStepNote');
  var dusuTemplateChips = document.getElementById('dusuTemplateChips');
  var dusuTemplateBtns = dusuTemplateChips ? Array.prototype.slice.call(dusuTemplateChips.querySelectorAll('[data-dusu-template]')) : [];
  var dusuBandTools = document.getElementById('dusuBandTools');
  var dusuRow = document.getElementById('dusuRow');
  var dusuBand0 = document.getElementById('dusuBand0');
  var dusuBand1 = document.getElementById('dusuBand1');
  var dusuBand0Val = document.getElementById('dusuBand0Val');
  var dusuBand1Val = document.getElementById('dusuBand1Val');
  var appliqueRow = document.getElementById('appliqueRow');
  var appliqueStyleChips = document.getElementById('appliqueStyleChips');
  var appliqueColorChips = document.getElementById('appliqueColorChips');
  var appliqueStyleBtns = appliqueStyleChips ? Array.prototype.slice.call(appliqueStyleChips.querySelectorAll('[data-applique-style]')) : [];
  var appliqueColorBtns = appliqueColorChips ? Array.prototype.slice.call(appliqueColorChips.querySelectorAll('[data-applique-color]')) : [];
  var stepBtns = Array.prototype.slice.call(document.querySelectorAll('.step-btn'));
  var presetBtns = Array.prototype.slice.call(document.querySelectorAll('[data-preset]'));
  var carveBtns = Array.prototype.slice.call(document.querySelectorAll('[data-carve]'));
  var glazeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-glaze]'));
  var thickBtns = Array.prototype.slice.call(document.querySelectorAll('[data-thick]'));
  var thickChips = document.getElementById('thickChips');
  var duociHint = document.getElementById('duociHint');
  var toolRows = Array.prototype.slice.call(document.querySelectorAll('.toolrow'));
  var atlasOpen = document.getElementById('atlasOpen');
  var atlasModal = document.getElementById('atlasModal');
  var atlasClose = document.getElementById('atlasClose');
  var atlasToRecords = document.getElementById('atlasToRecords');
  var workshopOpen = document.getElementById('workshopOpen');
  var workshopModal = document.getElementById('workshopModal');
  var workshopClose = document.getElementById('workshopClose');
  var shortcutOpen = document.getElementById('shortcutOpen');
  var shortcutModal = document.getElementById('shortcutModal');
  var shortcutClose = document.getElementById('shortcutClose');
  var shortcutStrip = document.getElementById('shortcutStrip');
  var coinInline = document.getElementById('coinInline');
  var workshopScale = document.getElementById('workshopScale');
  var workshopCoins = document.getElementById('workshopCoins');
  var workshopProgress = document.getElementById('workshopProgress');
  var workshopBarFill = document.getElementById('workshopBarFill');
  var hudPips = document.getElementById('hudPips');
  var workshopPips = document.getElementById('workshopPips');
  var workshopRouteIcon = document.getElementById('workshopRouteIcon');
  var modeGrid = document.getElementById('modeGrid');
  var bisqueToast = document.getElementById('bisqueToast');
  var craftGrid = document.getElementById('craftGrid');
  var craftTags = document.getElementById('craftTags');
  var atlasCount = document.getElementById('atlasCount');
  var atlasSpeciesCount = document.getElementById('atlasSpeciesCount');
  var atlasBarFill = document.getElementById('atlasBarFill');
  var speciesGrid = document.getElementById('speciesGrid');
  var atlasSpeciesTitle = document.getElementById('atlasSpeciesTitle');
  var atlasGuideTitle = document.getElementById('atlasGuideTitle');
  var atlasGuideGrid = document.getElementById('atlasGuideGrid');
  var atlasAllSections = document.getElementById('atlasAllSections');
  var collectionList = document.getElementById('collectionList');
  var collectionCount = document.getElementById('collectionCount');
  var collectionTitleText = document.getElementById('collectionTitleText');
  var atlasCats = document.getElementById('atlasCats');
  var atlasChips = document.getElementById('atlasChips');
  var atlasSearch = document.getElementById('atlasSearch');
  var atlasClear = document.getElementById('atlasClear');
  var atlasMoreWrap = document.getElementById('atlasMoreWrap');
  var atlasMore = document.getElementById('atlasMore');
  var atlasEmpty = document.getElementById('atlasEmpty');
  var recordsOpen = document.getElementById('recordsOpen');
  var recordsModal = document.getElementById('recordsModal');
  var recordsClose = document.getElementById('recordsClose');
  var recordsToAtlas = document.getElementById('recordsToAtlas');
  var recordsBadge = document.getElementById('recordsBadge');
  var recordsCapNum = document.getElementById('recordsCapNum');
  var recordsCapMax = document.getElementById('recordsCapMax');
  var recordsCapText = document.getElementById('recordsCapText');
  var recordsCapFill = document.getElementById('recordsCapFill');
  var recordsCapHint = document.getElementById('recordsCapHint');
  var recordsExpand = document.getElementById('recordsExpand');
  var recordsSearch = document.getElementById('recordsSearch');
  var recordsClear = document.getElementById('recordsClear');
  var recordsCats = document.getElementById('recordsCats');
  var recordsChips = document.getElementById('recordsChips');
  var recordsList = document.getElementById('recordsList');
  var recordsListCount = document.getElementById('recordsListCount');
  var recordsFilterNote = document.getElementById('recordsFilterNote');
  var recordsMoreWrap = document.getElementById('recordsMoreWrap');
  var recordsMore = document.getElementById('recordsMore');
  var recordsSelectToggle = document.getElementById('recordsSelectToggle');
  var recordsSelectBar = document.getElementById('recordsSelectBar');
  var recordsSelectCount = document.getElementById('recordsSelectCount');
  var recordsSelectAll = document.getElementById('recordsSelectAll');
  var recordsDiscardBtn = document.getElementById('recordsDiscardBtn');
  var recordsSelectDone = document.getElementById('recordsSelectDone');
  var recordsToast = document.getElementById('recordsToast');
  var confirmModal = document.getElementById('confirmModal');
  var confirmEyebrow = document.getElementById('confirmEyebrow');
  var confirmTitle = document.getElementById('confirmTitle');
  var confirmText = document.getElementById('confirmText');
  var confirmExtra = document.getElementById('confirmExtra');
  var confirmCancel = document.getElementById('confirmCancel');
  var confirmOk = document.getElementById('confirmOk');
  var tempRange = document.getElementById('tempRange');
  var redRange = document.getElementById('redRange');
  var soakRange = document.getElementById('soakRange');
  var coolRange = document.getElementById('coolRange');
  var tempVal = document.getElementById('tempVal');
  var redVal = document.getElementById('redVal');
  var soakVal = document.getElementById('soakVal');
  var coolVal = document.getElementById('coolVal');
  var tempHint = document.getElementById('tempHint');
  var redHint = document.getElementById('redHint');
  var soakHint = document.getElementById('soakHint');
  var coolHint = document.getElementById('coolHint');
  var kilnDot = document.getElementById('kilnDot');
  var kilnPreviewName = document.getElementById('kilnPreviewName');
  var kilnPreviewSub = document.getElementById('kilnPreviewSub');
  var kilnSub = document.getElementById('kilnSub');
  var kilnRelight = document.getElementById('kilnRelight');

  var ctx = null;
  try { ctx = canvas.getContext('2d'); } catch (err) { ctx = null; }
  if (!ctx) {
    fallbackEl.hidden = false;
    stageTip.hidden = true;
  }

  /* ---------- 数学与颜色工具 ---------- */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function smoothstep(a, b, x) {
    var t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function mixc(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  function normalizeHex(s) {
    if (typeof s !== 'string') return null;
    var h = s.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(h)) {
      h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    }
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
    return '#' + h.toLowerCase();
  }
  function hexToRgb(hex) {
    var h = normalizeHex(hex) || '#8c4a27';
    var n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function craftOn(id) {
    if (id === 'sushao' && workshop.selected && workshop.selected.duoci) return true;
    return !!(workshop.selected && workshop.selected[id]);
  }
  function craftUnlocked(id) { return !!(workshop.unlocked && workshop.unlocked[id]); }
  function startStageForMode() {
    if (state.mode === 'experiment') return 2;
    return 0;
  }
  function glazeRoundsNeeded() { return craftOn('duoci') ? 3 : 1; }
  // 据《龙泉青瓷志》第四章「二、多次施釉技艺」：初釉约 0.3 mm、中釉增至 0.5 mm、末次大釉 0.8–1.0 mm，取 0.9 mm 作为游戏标称。
  // v1.4 传统口径：近现代龙泉瓷厂 500–600℃ 素烧；三层合计成釉 1.7 mm。旧 800–900℃ 仅保留为实验注记，不再作为默认数字。
  var DUOCI_LAYERS = [0.3, 0.5, 0.9];
  var DUOCI_NAMES = ['初釉', '中釉', '大釉'];
  var DUOCI_BISQUE_TEMPS = [500, 550, 600];
  var SUSHAO_PRE_TEMP = 600;
  var DUOCI_TOTAL_MM = 1.7;
  function duociTotalThickness() { return craftOn('duoci') ? DUOCI_TOTAL_MM : state.glazeThickness; }
  function unlockedProcessCount() { var n=0; for (var i=0;i<PROCESS_ORDER.length;i++) if (craftUnlocked(PROCESS_ORDER[i])) n++; return n; }
  function unlockedDecorCount() { var n=0; for (var i=0;i<DECOR_ORDER.length;i++) if (craftUnlocked(DECOR_ORDER[i])) n++; return n; }
  function dotLimit() { return (typeof window !== 'undefined' && window.innerWidth <= 900) ? 16 : 20; }
  function craftConflicts(id) {
    return CRAFT_CONFLICTS[id] || [];
  }
  function selectedConflictFor(id) {
    if (!craftUnlocked(id)) return null;
    var list = craftConflicts(id);
    for (var i = 0; i < list.length; i++) {
      if (list[i] !== id && craftOn(list[i])) return list[i];
    }
    return null;
  }
  function ensureDuociPassGlazes() {
    if (!state.duociPassGlazes || state.duociPassGlazes.length !== DUOCI_NAMES.length) {
      var base = state.glazeType || 'fenqing';
      state.duociPassGlazes = [base, base, base];
    }
    for (var i = 0; i < DUOCI_NAMES.length; i++) {
      if (!GLAZES[state.duociPassGlazes[i]]) state.duociPassGlazes[i] = state.glazeType || 'fenqing';
    }
  }
  function initDuociState() {
    ensureDuociPassGlazes();
    // 启用多次施釉时，三遍默认沿用当前釉色；之后可逐遍换色。
    var base = state.glazeType || 'fenqing';
    state.duociPassGlazes = [base, base, base];
    state.glazeLayers = [];
  }
  function resetGlazeProgressForCraft() {
    state.glazeLevel = 0;
    state.glazeRounds = 0;
    state.glazeBisqueCount = 0;
    state.glazeLayers = [];
    state.sushaoDone = false;
    resetCustomGlaze();
  }
  // 每遍釉都覆盖全瓶：已有一层完成釉即视为物理覆盖 100%，进行中的当遍只决定浸釉进度，不再把累计 glazeLevel 当成覆盖高度。
  function glazeVisualCoverage() {
    if (customGlazeActive() && state.glazeMaskUsed) return state.glazeCoverage;
    if (craftOn('duoci')) {
      if (state.glazeLayers.length > 0 || state.glazeRounds > 0) return 1;
      return duociLocalProgress();
    }
    return state.glazeLevel;
  }
  function glazeLayerWeightText(layers) {
    var parts = [];
    for (var i = 0; i < layers.length; i++) {
      var g = GLAZES[layers[i].type] || GLAZES.fenqing;
      parts.push(DUOCI_NAMES[i] + ' ' + g.name + ' · ' + layers[i].thickness.toFixed(2) + ' mm');
    }
    return parts.join(' / ');
  }
  // 供成相与 HUD 使用：按遍返回实际参与的釉层（含本遍已浸出的部分权重）。
  function effectiveGlazeLayers() {
    if (!craftOn('duoci')) {
      return [{ type: state.glazeType, thickness: state.glazeThickness, weight: 1 }];
    }
    ensureDuociPassGlazes();
    var layers = [];
    var done = Math.min(state.glazeRounds, state.glazeLayers.length);
    for (var i = 0; i < done; i++) {
      var L = state.glazeLayers[i];
      if (L && GLAZES[L.type]) layers.push({ type: L.type, thickness: DUOCI_LAYERS[i], weight: DUOCI_LAYERS[i] });
    }
    if (state.glazeRounds < DUOCI_NAMES.length) {
      var idx = state.glazeRounds;
      var lp = duociLocalProgress();
      if (lp > 0.001) {
        var activeType = state.glazeType || state.duociPassGlazes[idx] || 'fenqing';
        layers.push({ type: activeType, thickness: DUOCI_LAYERS[idx], weight: DUOCI_LAYERS[idx] * lp });
      }
    }
    if (!layers.length) {
      layers.push({ type: state.glazeType || 'fenqing', thickness: DUOCI_LAYERS[0], weight: 0.0001 });
    }
    return layers;
  }
  function glazeMixNameNow() {
    var layers = effectiveGlazeLayers();
    var names = [];
    for (var i = 0; i < layers.length; i++) {
      var n = (GLAZES[layers[i].type] || GLAZES.fenqing).name;
      if (names[names.length - 1] !== n) names.push(n);
    }
    return names.join(' → ');
  }
  function duociRoundIndex() {
    return Math.max(0, Math.min(DUOCI_NAMES.length - 1, state.glazeRounds));
  }
  function duociLocalProgress() {
    var need = DUOCI_LAYERS.length;
    var idx = duociRoundIndex();
    if (state.glazeLevel >= 0.995) return 1;
    return clamp(state.glazeLevel * need - idx, 0, 1);
  }
  // 刚完成一遍、下一遍尚未起手时，厚度仍属于上一层，名称也沿用上一层
  function duociDisplayLayerIndex() {
    var idx = duociRoundIndex();
    if (idx > 0 && duociLocalProgress() <= 0.001) idx -= 1;
    return idx;
  }
  function syncDuociThickness() {
    if (!craftOn('duoci')) return;
    if (customGlazeActive() && state.glazeMaskUsed) return;
    if (state.glazeRounds >= DUOCI_LAYERS.length && state.glazeLevel >= 0.995) {
      state.glazeThickness = DUOCI_TOTAL_MM;
      return;
    }
    var idx = duociRoundIndex();
    var from = idx === 0 ? 0 : DUOCI_LAYERS[idx - 1];
    var to = DUOCI_LAYERS[idx];
    var v = from + (to - from) * duociLocalProgress();
    state.glazeThickness = Math.round(v * 100) / 100;
  }
  function sushaoPrePending() {
    return craftOn('sushao') && !state.sushaoDone && state.stage === 2;
  }
  function runSushaoPre() {
    if (!craftOn('sushao') || state.sushaoDone) return false;
    state.sushaoDone = true;
    dipHold = false; dipAuto = false; dipTouch = false; keyboardDip = false;
    if (dipBtn) dipBtn.classList.remove('holding');
    if (stageEl) {
      if (bisqueToast) bisqueToast.textContent = '施釉前素烧 ' + SUSHAO_PRE_TEMP + '℃ · 胎体固稳';
      stageEl.classList.remove('is-bisque');
      void stageEl.offsetWidth;
      stageEl.classList.add('is-bisque');
      clearTimeout(bisqueTimer);
      bisqueTimer = setTimeout(function() { stageEl.classList.remove('is-bisque'); }, 1550);
    }
    syncChips(); syncPrimary(); syncStageDecor(); syncFireControls(); lastHud = 0;
    return true;
  }
  // 每遍浸完必须入窑素烧一次，烧完才允许下一遍浸釉；第三遍（大釉）后也先素烧，再进窑火烧成。
  function duociBisquePending() {
    return craftOn('duoci') && state.glazeRounds > 0 && state.glazeBisqueCount < state.glazeRounds;
  }
  function duociBisqueTemp() {
    var idx = Math.max(0, Math.min(DUOCI_BISQUE_TEMPS.length - 1, state.glazeBisqueCount));
    return DUOCI_BISQUE_TEMPS[idx];
  }
  function duociStatusText() {
    var need = DUOCI_LAYERS.length;
    ensureDuociPassGlazes();
    function passGlazeName(i) {
      var t = (state.glazeLayers[i] && state.glazeLayers[i].type) || state.duociPassGlazes[i] || state.glazeType;
      return (GLAZES[t] || GLAZES.fenqing).name;
    }
    if (state.glazeRounds >= need) {
      var lastType = (state.glazeLayers[need - 1] && state.glazeLayers[need - 1].type) || state.duociPassGlazes[need - 1] || state.glazeType;
      if (state.glazeBisqueCount < need) {
        return '大釉 ' + (GLAZES[lastType] || GLAZES.fenqing).name + ' ' + DUOCI_LAYERS[need - 1].toFixed(2) + ' mm · 待素烧 ' + duociBisqueTemp() + '℃';
      }
      return '三浸三烧已满 · 成釉 ' + DUOCI_TOTAL_MM.toFixed(1) + ' mm · 层色 ' + state.glazeLayers.map(function(L) { return (GLAZES[L.type] || GLAZES.fenqing).name; }).join(' → ');
    }
    if (duociBisquePending()) {
      var bi = Math.max(0, state.glazeRounds - 1);
      return DUOCI_NAMES[bi] + ' ' + passGlazeName(bi) + ' ' + DUOCI_LAYERS[bi].toFixed(2) + ' mm · 待素烧 ' + duociBisqueTemp() + '℃';
    }
    if (state.glazeRounds > 0 && state.glazeBisqueCount >= state.glazeRounds && duociLocalProgress() <= 0.001) {
      var ri = state.glazeRounds - 1;
      return DUOCI_NAMES[ri] + ' ' + passGlazeName(ri) + ' 已素烧 · 下一遍' + DUOCI_NAMES[state.glazeRounds] + '（' + passGlazeName(state.glazeRounds) + '）';
    }
    if (state.glazeLevel <= 0.001) return '三浸三烧：初釉 0.3 → 中釉 0.5 → 大釉 0.9 mm，合计 1.7 mm（传统口径素烧 500/550/600℃）';
    var ci = duociRoundIndex();
    return DUOCI_NAMES[ci] + ' ' + (GLAZES[state.glazeType] || GLAZES.fenqing).name + ' ' + state.glazeThickness.toFixed(2) + ' mm · 第 ' + (ci + 1) + '/3 浸';
  }
  var bisqueTimer = null;
  function runDuociBisque() {
    if (!duociBisquePending()) return false;
    var temp = duociBisqueTemp();
    state.glazeBisqueCount += 1;
    dipHold = false; dipAuto = false; dipTouch = false; keyboardDip = false;
    if (dipBtn) dipBtn.classList.remove('holding');
    if (stageEl) {
      if (bisqueToast) bisqueToast.textContent = '层间素烧 ' + temp + '℃ · 保温 2 h · 第 ' + state.glazeBisqueCount + '/3 次';
      stageEl.classList.remove('is-bisque');
      void stageEl.offsetWidth;
      stageEl.classList.add('is-bisque');
      clearTimeout(bisqueTimer);
      bisqueTimer = setTimeout(function() { stageEl.classList.remove('is-bisque'); }, 1550);
    }
    syncDuociThickness();
    syncChips();
    syncPrimary();
    syncStageDecor();
    lastHud = 0;
    return true;
  }
  function modeLabel(mode) {
    if (mode === 'experiment') return '窑火实验';
    if (mode === 'decor') return '装饰工坊';
    return '经典五步';
  }
  function unlockedCraftCount() {
    var n = 0;
    for (var i = 0; i < CRAFT_ORDER.length; i++) if (craftUnlocked(CRAFT_ORDER[i])) n++;
    return n;
  }
  function coinsForOutcome(O) {
    if (!O) return 0;
    if (O.grade === '窑病') return 20;
    if (O.grade === '普品') return 35 + Math.floor((O.score - 55) / 2);
    if (O.grade === '佳作') return 55 + Math.floor((O.score - 70) / 2);
    return 80 + Math.floor((O.score - 86) / 2);
  }
  function activeCraftNames() {
    var out = [];
    if (state.carveFlags.lotus) out.push('莲瓣纹');
    if (state.carveFlags.line) out.push('弦纹');
    if (state.carveFlags.free) out.push('刻划');
    if (state.carveFlags.print) out.push('印花');
    if (state.carveFlags.applique) out.push('贴花');
    if (state.dots.length) out.push('点彩');
    if (craftOn('loutai')) out.push('露胎');
    if (craftOn('dusu')) out.push(state.dusuTemplate === 'ear' ? '兽面耳挂环' : '泥条弦带');
    if (craftOn('loukong')) out.push('镂空');
    if (craftOn('sushao')) out.push('素烧');
    if (craftOn('duoci')) out.push('多次施釉');
    return out;
  }
  function craftSigilList() {
    var names = activeCraftNames(), out = [];
    for (var i = 0; i < names.length; i++) {
      if (CRAFT_SIGILS[names[i]]) out.push(CRAFT_SIGILS[names[i]]);
    }
    return out;
  }
  function craftEpithet(count) {
    if (count >= 8) return '万釉';
    if (count >= 6) return '千峰';
    if (count >= 4) return '叠翠';
    if (count >= 2) return '藏锋';
    return '';
  }
  function maxRad() {
    var m = 0;
    for (var j = 0; j <= NR; j++) if (state.rad[j] > m) m = state.rad[j];
    return m;
  }
  function carveSummary() {
    var f = state.carveFlags, out = [];
    if (f.lotus) out.push('莲瓣纹');
    if (f.line) out.push('弦纹');
    if (f.free) out.push('刻划');
    if (f.print) out.push('印花');
    if (f.applique) out.push('贴花');
    if (state.dots.length) out.push('点彩');
    if (craftOn('loutai')) out.push('露胎');
    if (craftOn('dusu')) out.push(state.dusuTemplate === 'ear' ? '兽面耳挂环' : '泥条弦带');
    if (craftOn('loukong')) out.push('镂空');
    return out.length ? out.join('、') : '素面';
  }
  function carveRatio() {
    var n = 0, total = (NR + 1) * NS;
    for (var i = 0; i < total; i++) if (carveCells[i]) n++;
    n += state.appliques.length * 46;
    return Math.min(1, n / total);
  }
  function shapeName() {
    if (state.activePreset && PRESETS[state.activePreset]) return PRESETS[state.activePreset].label;
    var m = maxRad(), best = 0;
    for (var j = 0; j <= NR; j++) if (state.rad[j] > state.rad[best]) best = j;
    var tm = best / NR;
    var topR = state.rad[NR] / m;
    if (topR > 0.72) return '直筒式小瓶';
    if (tm > 0.58) return topR < 0.45 ? '梅瓶式' : '丰肩瓶';
    if (tm > 0.4) return '鼓腹式';
    return '小口瓶';
  }

  /* ---------- 窑火—成相模型（据《龙泉青瓷志》第四章整理） ---------- */
  function atmosphereLabel(red) {
    if (red < 25) return '氧化焰';
    if (red < 55) return '弱还原焰';
    return '强还原焰';
  }
  function coolingLabel(cool) {
    if (cool >= 70) return '缓冷 24h';
    if (cool >= 40) return '中速冷却';
    return '急冷';
  }
  function thicknessLabel(mm) {
    if (mm <= 0.55) return '薄釉 ' + mm.toFixed(1) + ' mm';
    if (mm <= 1.05) return '中釉 ' + mm.toFixed(1) + ' mm';
    return '厚釉 ' + mm.toFixed(1) + ' mm';
  }
  function jadeLabel(j) {
    if (j >= 0.62) return '强';
    if (j >= 0.3) return '中';
    return '弱';
  }
  function rgbStr(rgb) {
    return 'rgb(' + Math.round(rgb[0]) + ',' + Math.round(rgb[1]) + ',' + Math.round(rgb[2]) + ')';
  }

  function resolveGlazeColor(type, thick, temp, red, soak) {
    var G = GLAZES[type] || GLAZES.fenqing;
    var color = '', defect = false, defectNote = '';
    // 1. 先判生烧 / 过火：1200℃ 以下胎釉未熟；1308℃ 以上过熔流釉
    if (temp < 1200) {
      color = '生烧微青'; defect = true;
      defectNote = '窑温低于 1200℃，胎釉未熟';
    } else if (temp > 1308) {
      color = '过火流釉'; defect = true;
      defectNote = '窑温高于 1308℃，釉料过熔易流';
    } else if (type === 'mihuang') {
      color = '米黄';
    } else if (type === 'fenqing') {
      if (red < 25) color = '米黄';
      else if (red < 55) color = '豆青';
      else if (temp < 1228) color = '淡青';
      else if (temp <= 1252 && thick >= 0.7) color = '粉青';
      else if (temp > 1252) color = '豆青';
      else color = '粉青';
    } else if (type === 'meiziqing') {
      if (red < 25) color = '米黄';
      else if (red < 55) color = '豆青';
      else if (temp < 1230) color = '淡青';
      else if (temp < 1255 || thick < 0.9 || soak < 1.5) color = '粉青';
      else if (temp <= 1285) color = '梅子青';
      else color = '豆青';
    } else if (type === 'tianqing') {
      if (red < 25) color = '米黄';
      else if (red < 55) color = '灰青';
      else if (temp < 1235) color = '淡青';
      else if (temp > 1278) color = '翠青';
      else if (thick <= 0.45 || soak < 0.8) color = '月白';
      else color = '天青';
    } else if (type === 'yuebai') {
      if (red < 25) color = '米黄';
      else if (red < 55) color = '艾青';
      else if (temp < 1230) color = '淡青';
      else if (temp > 1278 || thick >= 0.9) color = '天青';
      else color = '月白';
    }
    if (!color) color = G.ideal;
    return { color: color, defect: defect, defectNote: defectNote, G: G, pal: PALETTE[color] || PALETTE[G.ideal] };
  }

  function evaluateFiring() {
    var F = state.firing;
    var temp = F.temp, red = F.reduction, soak = F.soak, cool = F.cooling;
    var isDuoci = craftOn('duoci');
    var nominalThick = isDuoci ? DUOCI_TOTAL_MM : state.glazeThickness;
    // 露胎留白比例进入成相：整瓶浸釉后擦釉留白、手绘圈涂都按实际已上釉面积折算。
    var loutaiOn = craftOn('loutai');
    var glazeCoverage = loutaiOn ? (state.glazeMaskUsed ? clamp(state.glazeCoverage, 0, 1) : 0.90) : 1;
    var appliqueLoutai = 0;
    for (var al = 0; al < state.appliques.length; al++) if (state.appliques[al].color === 'loutai') appliqueLoutai++;
    if (appliqueLoutai) glazeCoverage = clamp(glazeCoverage - 0.012 * appliqueLoutai, 0.4, 1);
    var bareRatio = clamp(1 - glazeCoverage, 0, 1);
    var sushaoApplied = craftOn('sushao') && state.sushaoDone;
    // 缺釉处实际釉层更薄；素烧胎体更稳，但不替代釉层厚度。
    var thick = nominalThick * (1 - bareRatio * 0.42);
    var layers = effectiveGlazeLayers();
    var totalWeight = 0, rgbSum = [0, 0, 0], feSum = 0, mihuangWeight = 0;
    var dominant = null, defect = false, defectNote = '';
    var layerResults = [];
    for (var li = 0; li < layers.length; li++) {
      var singleLayer = layers.length <= 1;
      var ly = layers[li];
      var lw = Math.max(0.0001, ly.weight || 0);
      var lthick = singleLayer ? thick : (ly.thickness || DUOCI_LAYERS[Math.min(li, DUOCI_LAYERS.length - 1)]);
      var res = resolveGlazeColor(ly.type, lthick, temp, red, soak);
      var G0 = res.G, pal0 = res.pal;
      // 2. 单层成相颜色：在釉相标准色上混入一点所选釉料的底色，再按釉层与火候微调明度
      var rgb0;
      if (res.color === '生烧微青') {
        rgb0 = mixc(mixc(G0.final, [198, 192, 168], 0.72), [214, 208, 190], 0.25);
      } else if (res.color === '过火流釉') {
        rgb0 = mixc(mixc(G0.final, [117, 136, 88], 0.62), [86, 100, 64], 0.22);
      } else {
        rgb0 = mixc(pal0.rgb, G0.final, 0.16);
        var dk0 = clamp((lthick - 0.8) * 0.2 + (temp - 1250) * 0.0009 + (soak - 2) * 0.012, -0.16, 0.18);
        if (dk0 > 0) rgb0 = mixc(rgb0, [rgb0[0] * 0.8, rgb0[1] * 0.86, rgb0[2] * 0.84], dk0);
        else rgb0 = mixc(rgb0, [240, 244, 238], -dk0 * 0.58);
      }
      var one = { type: ly.type, thickness: ly.thickness, weight: lw, G: G0, color: res.color, defect: res.defect, note: res.defectNote, pal: pal0, rgb: rgb0 };
      layerResults.push(one);
      totalWeight += lw;
      rgbSum[0] += rgb0[0] * lw; rgbSum[1] += rgb0[1] * lw; rgbSum[2] += rgb0[2] * lw;
      feSum += G0.fe * lw;
      if (ly.type === 'mihuang') mihuangWeight += lw;
      if (!dominant || lw > dominant.weight) dominant = one;
      if (res.defect) { defect = true; defectNote = res.defectNote; }
    }
    if (!dominant) {
      var fallback = resolveGlazeColor(state.glazeType, thick, temp, red, soak);
      dominant = { type: state.glazeType, G: fallback.G, color: fallback.color, weight: 1, pal: fallback.pal, rgb: fallback.G.final };
      layerResults = [dominant];
      totalWeight = 1; rgbSum = [fallback.G.final[0], fallback.G.final[1], fallback.G.final[2]]; feSum = fallback.G.fe;
    }
    var G = dominant.G;
    var color = dominant.color;
    var pal = dominant.pal;
    var multiLayer = layerResults.length > 1;
    var finalRgb = [
      clamp(rgbSum[0] / totalWeight, 0, 255),
      clamp(rgbSum[1] / totalWeight, 0, 255),
      clamp(rgbSum[2] / totalWeight, 0, 255)
    ];
    if (bareRatio > 0.01) {
      // 留白处是赭红胎骨，缩略色与图鉴色相随留白比例略向胎色偏移。
      var bareMix = clamp(bareRatio * 0.28, 0, 0.22);
      finalRgb = mixc(finalRgb, [176, 112, 76], bareMix);
    }
    var mixNames = [];
    for (var mi = 0; mi < layerResults.length; mi++) {
      var mn = layerResults[mi].G.name;
      if (mixNames[mixNames.length - 1] !== mn) mixNames.push(mn);
    }
    var glazeMixName = multiLayer ? mixNames.join(' → ') : G.name;
    var glazeMixDetail = multiLayer ? glazeLayerWeightText(layerResults) : '';
    var feAvg = totalWeight > 0 ? feSum / totalWeight : G.fe;

    // 3. 玉质感：熔融温度窗口窄，厚釉 + 足温 + 足时保温才出乳浊如脂
    var offT = 0;
    if (temp < G.best[0]) offT = G.best[0] - temp;
    else if (temp > G.best[1]) offT = temp - G.best[1];
    var jade = clamp(1 - offT / 42, 0, 1)
      * clamp((thick - 0.32) / 0.55, 0, 1)
      * (soak >= 1.5 ? 1 : 0.62 + soak * 0.2)
      * (red >= 58 ? 1 : 0.5);
    if (loutaiOn) jade *= (0.42 + 0.58 * glazeCoverage);
    if (sushaoApplied) jade = Math.min(1, jade * 1.05);
    if (defect) jade *= 0.12;

    // 4. 开片：釉层厚薄 × 窑温 × 冷却速度 × 胎釉收缩差（米黄釉最易开片）
    var raw = 0;
    if (mihuangWeight > 0 && color === '米黄') raw += 0.78 * Math.min(1, mihuangWeight / totalWeight);
    if (thick >= 1.1) raw += 0.30;
    else if (thick >= 0.75) raw += 0.14;
    raw += clamp((temp - 1250) / 70, -0.15, 0.3) * 0.35;
    raw += (1 - clamp(cool, 0, 100) / 100) * 0.45;
    if (soak > 2.5) raw += (soak - 2.5) * 0.10;
    if (red >= 60) raw -= 0.06;
    else if (red < 25) raw += 0.05;
    if (loutaiOn) raw *= (0.45 + 0.55 * glazeCoverage);
    if (sushaoApplied) raw *= 0.86; // 素烧胎体更稳，开片风险略降
    var crackle = clamp((raw - 0.50) / 0.42, 0, 1);
    if (color === '生烧微青') crackle *= 0.2;
    if (color === '过火流釉') crackle = Math.max(crackle, 0.85);

    var crackleType = '无开片';
    if (crackle > 0.04) {
      if (color === '生烧微青') crackleType = '无开片';
      else if (color === '过火流釉' || (cool < 18 && thick >= 1.1)) crackleType = '惊裂';
      else if (thick >= 1.1 && temp <= 1262) crackleType = '冰裂纹';
      else if (thick <= 0.45 && temp >= 1275) crackleType = '细密开片';
      else if (Math.abs(thick - 0.6) < 0.06 && temp >= 1270) crackleType = '鱼子纹';
      else if (thick >= 0.8) crackleType = '大片开片';
      else crackleType = '细开片';
    }
    var crackleTone;
    if (crackleType === '惊裂') crackleTone = 'rgba(78,52,36,';
    else if (color === '天青' || color === '灰青') crackleTone = 'rgba(58,86,84,';
    else if (dominant.type === 'mihuang' || color === '米黄') crackleTone = 'rgba(126,98,56,';
    else crackleTone = 'rgba(70,86,66,';

    // 5. 评分与等级：四项检验（外观、结构、釉面、功能）的简化合分
    var score;
    if (defect) {
      score = Math.max(22, Math.round(44 - Math.abs(temp - (temp < 1200 ? 1200 : 1308)) * 0.8));
    } else {
      score = 100;
      score -= offT * 1.1;
      score -= Math.max(0, 65 - red) * 0.22;
      score -= Math.max(0, 1.5 - soak) * 4;
      score -= Math.abs(thick - (isDuoci ? G.thickness + 0.5 : G.thickness)) * (isDuoci ? 16 : 24);
      if (cool < 40) score -= (40 - cool) * 0.25;
      if (color !== G.ideal && !(G.ideal === '米黄' && color === '米黄')) score -= multiLayer ? 4 : 8;
      if (loutaiOn) score -= bareRatio * 16; // 留白越多，釉面完整性分越低
      if (sushaoApplied) score += 3;
      score = clamp(Math.round(score), 20, 100);
    }
    var grade = defect ? '窑病' : (score >= 86 ? '珍品' : (score >= 70 ? '佳作' : (score >= 55 ? '普品' : '窑病')));
    var gradeNote = defect ? defectNote
      : (score >= 86 ? '火候与釉层都落在适烧窗口，成相最稳。'
        : (score >= 70 ? '成相可用，略有偏差；调整窑温或还原度会更稳。'
          : (score >= 55 ? '有窑变趣味，但釉面或发色不太理想。' : '参数偏离较多，成相欠佳。')));
    var atmo = atmosphereLabel(red);
    var style = dominant.type === 'mihuang' ? '哥窑风' : G.style;

    return {
      colorName: color,
      family: pal.family,
      style: style,
      ideal: G.ideal,
      final: finalRgb,
      jade: jade,
      gloss: defect ? 0.58 : 0.55 + 0.4 * jade,
      crackle: crackle,
      crackleType: crackleType,
      crackleTone: crackleTone,
      atmosphere: atmo,
      temp: temp,
      reduction: red,
      soak: soak,
      cooling: cool,
      coolingText: coolingLabel(cool),
      thickness: nominalThick,
      effectiveThickness: thick,
      glazeCoverage: glazeCoverage,
      bareRatio: bareRatio,
      sushaoApplied: sushaoApplied,
      appliqueLoutai: appliqueLoutai,
      dotLayer: state.dotLayer || 'over',
      glazeId: dominant.type,
      glazeName: glazeMixName,
      glazeMix: glazeMixDetail,
      fe: feAvg,
      score: score,
      grade: grade,
      gradeNote: gradeNote,
      defect: defect
    };
  }

  function buildAtlasName(style, outcome) {
    var f = state.carveFlags;
    var decoPart;
    if (f.lotus && f.line && !f.free) decoPart = '刻莲瓣弦纹';
    else if (f.lotus && !f.line && !f.free) decoPart = '刻莲瓣纹';
    else if (f.line && !f.lotus && !f.free) decoPart = '划弦纹';
    else if (f.free && !f.lotus && !f.line) decoPart = '刻划纹';
    else if (f.free || f.lotus || f.line) decoPart = '刻划纹';
    else decoPart = '';
    var extras = [];
    if (f.print) extras.push('印花');
    if (f.applique) extras.push('贴花');
    if (state.dots.length) extras.push('点彩');
    if (craftOn('loutai')) extras.push('露胎');
    if (craftOn('dusu')) extras.push(state.dusuTemplate === 'ear' ? '兽面耳挂环' : '泥条弦带');
    if (craftOn('loukong')) extras.push('镂空');
    if (craftOn('sushao')) extras.push('素烧');
    if (craftOn('duoci')) extras.push('多次施釉');
    decoPart = (decoPart + extras.join('')) || '素面';
    var crack = (outcome.crackle > 0.25 && outcome.crackleType !== '无开片' && outcome.crackleType !== '惊裂') ? outcome.crackleType : '';
    if (outcome.crackleType === '惊裂') crack = '惊裂';
    var glazePart = (outcome.colorName === '生烧微青' || outcome.colorName === '过火流釉')
      ? outcome.colorName : outcome.colorName + '釉';
    var craftNames = activeCraftNames();
    var sigils = craftSigilList();
    var sigilPart = '';
    if (sigils.length) {
      var shown = sigils.slice(0, 4);
      if (sigils.length > 4) shown.push('另' + (sigils.length - 4) + '印');
      sigilPart = '【' + shown.join('·') + '】';
    }
    var epithet = craftEpithet(craftNames.length);
    var rankPart = epithet ? '「' + epithet + '」' : '';
    return rankPart + '龙泉窑 · ' + style + ' ' + sigilPart + glazePart + crack + decoPart + shapeName();
  }

  function captureThumb() {
    if (!ctx) return '';
    try {
      var tc = document.createElement('canvas');
      tc.width = 300; tc.height = 384;
      var tg = tc.getContext('2d');
      var bg = tg.createLinearGradient(0, 0, 0, 384);
      bg.addColorStop(0, '#22302a');
      bg.addColorStop(1, '#111916');
      tg.fillStyle = bg;
      tg.fillRect(0, 0, 300, 384);
      var sc = Math.max(300 / W, 384 / H);
      var dw = W * sc, dh = H * sc;
      tg.drawImage(canvas, (300 - dw) / 2, (384 - dh) / 2, dw, dh);
      return tc.toDataURL('image/jpeg', 0.78);
    } catch (err) {
      return '';
    }
  }

  var recordsCapExpanded = false;
  function setRecordsCapFlag(value) {
    try { if (window.localStorage) window.localStorage.setItem(RECORDS_CAP_KEY, String(value)); } catch (err) {}
  }
  function loadRecordsCap() {
    recordsCapExpanded = false;
    var flag = null;
    try { flag = window.localStorage ? window.localStorage.getItem(RECORDS_CAP_KEY) : null; } catch (err) {}
    if (flag === '200') recordsCapExpanded = true;
    else if (flag === '24') recordsCapExpanded = false;
    else if (state.atlas.length > RECORDS_BASE_MAX) {
      /* 旧存档（无扩容标记但已有超过 24 件）直接按已扩容处理，不截断 */
      recordsCapExpanded = true;
      setRecordsCapFlag('200');
    }
  }
  function loadStorageNotice() {
    storageNotice = { full24: false, full200: false };
    try {
      var raw = window.localStorage ? window.localStorage.getItem(STORAGE_NOTICE_KEY) : null;
      if (raw) {
        var obj = JSON.parse(raw);
        if (obj && typeof obj === 'object') {
          storageNotice.full24 = !!obj.full24;
          storageNotice.full200 = !!obj.full200;
        }
      }
    } catch (err) {}
  }
  function saveStorageNotice() {
    try {
      if (window.localStorage) window.localStorage.setItem(STORAGE_NOTICE_KEY, JSON.stringify(storageNotice));
    } catch (err) {}
  }
  function resetStorageNotice() {
    if (!storageNotice.full24 && !storageNotice.full200) return;
    storageNotice.full24 = false;
    storageNotice.full200 = false;
    saveStorageNotice();
  }
  function openConfirm(opts) {
    if (!confirmModal) return;
    opts = opts || {};
    confirmEyebrow.textContent = opts.eyebrow || '确认操作';
    confirmTitle.textContent = opts.title || '请确认';
    confirmText.textContent = opts.text || '';
    if (confirmExtra) {
      if (opts.extra) { confirmExtra.hidden = false; confirmExtra.textContent = opts.extra; }
      else { confirmExtra.hidden = true; confirmExtra.textContent = ''; }
    }
    if (confirmOk) {
      confirmOk.textContent = opts.primary || '确认';
      confirmOk.classList.toggle('is-danger', !!opts.danger);
    }
    if (confirmCancel) confirmCancel.textContent = opts.cancel || '取消';
    confirmAction = typeof opts.onConfirm === 'function' ? opts.onConfirm : null;
    confirmCancelAction = typeof opts.onCancel === 'function' ? opts.onCancel : null;
    confirmModal.hidden = false;
    setTimeout(function() { try { confirmCancel.focus(); } catch (err) {} }, 30);
  }
  function closeConfirm() {
    if (!confirmModal || confirmModal.hidden) return;
    confirmModal.hidden = true;
    confirmAction = null;
    confirmCancelAction = null;
  }
  function showStorage200Notice() {
    if (confirmModal && !confirmModal.hidden) return;
    openConfirm({
      eyebrow: '仓库提醒 · 200 / 200',
      title: '仓库已存满 200 件',
      text: '第 200 件瓷器已收入仓库，达到扩容后的容量上限。接下来每出窑一件，会自动移除最老的一件制作记录，仓库始终保持最新的 200 件。',
      extra: '可在制作记录页用「批量选择」弃置不需要的瓷器，腾出空间。本次满仓只提醒一次。',
      primary: '去管理记录',
      cancel: '知道了',
      onConfirm: function() { closeConfirm(); openRecords(); },
      onCancel: function() { closeConfirm(); }
    });
  }
  function runWithFullWarning(continueFn) {
    var cap = recordsCapMaxValue();
    var full = state.atlas.length >= cap;
    if (!full) { continueFn(); return false; }
    if (cap < RECORDS_EXPANDED_MAX) {
      if (storageNotice.full24) { continueFn(); return false; }
      storageNotice.full24 = true;
      saveStorageNotice();
      var canExpand = workshop.coins >= RECORDS_EXPAND_COST;
      var shortBy = RECORDS_EXPAND_COST - workshop.coins;
      openConfirm({
        eyebrow: '仓库提醒 · ' + state.atlas.length + ' / ' + cap,
        title: '仓库已满，下一件会挤掉最老的记录',
        text: '当前仓库已满。继续制作并出窑时，会自动移除最老的一件制作记录，为新瓷器腾出位置；本次满仓只提醒一次，之后不再打断制作。',
        extra: canExpand
          ? '可花 ' + RECORDS_EXPAND_COST + ' 铜币把仓库从 24 件扩容到 200 件（当前铜币 ' + workshop.coins + '）。'
          : '仓库扩容需 ' + RECORDS_EXPAND_COST + ' 铜币，当前 ' + workshop.coins + '，还差 ' + shortBy + ' 铜币；也可先继续制作，之后在制作记录页扩容。',
        primary: canExpand ? '扩容并继续（100 铜币）' : '去仓库看看',
        cancel: '继续制作',
        onConfirm: function() {
          if (canExpand) {
            if (expandRecords(true)) { closeConfirm(); continueFn(); return; }
          }
          closeConfirm();
          openRecords();
        },
        onCancel: function() { closeConfirm(); continueFn(); }
      });
      return true;
    }
    if (storageNotice.full200) { continueFn(); return false; }
    storageNotice.full200 = true;
    saveStorageNotice();
    openConfirm({
      eyebrow: '仓库提醒 · 200 / 200',
      title: '仓库已达 200 件上限',
      text: '当前仓库已存满 200 件。继续制作并出窑时，会自动移除最老的一件制作记录，仓库始终保持最新的 200 件；本次满仓只提醒一次。',
      extra: '如需腾出空间，可先到制作记录页用「批量选择」弃置不需要的瓷器。',
      primary: '去管理记录',
      cancel: '继续制作',
      onConfirm: function() { closeConfirm(); openRecords(); },
      onCancel: function() { closeConfirm(); continueFn(); }
    });
    return true;
  }
  function recordsCapMaxValue() {
    return recordsCapExpanded ? RECORDS_EXPANDED_MAX : RECORDS_BASE_MAX;
  }
  function expandRecords(silent) {
    if (recordsCapExpanded) return true;
    if (workshop.coins < RECORDS_EXPAND_COST) {
      if (!silent) {
        var shortfall = RECORDS_EXPAND_COST - workshop.coins;
        if (recordsCapHint) recordsCapHint.textContent = '铜币不足：仓库扩容需 ' + RECORDS_EXPAND_COST + ' 铜币，当前 ' + workshop.coins + '，还差 ' + shortfall + '。';
        if (recordsExpand) {
          recordsExpand.classList.remove('is-shake');
          void recordsExpand.offsetWidth;
          recordsExpand.classList.add('is-shake');
        }
      }
      return false;
    }
    workshop.coins -= RECORDS_EXPAND_COST;
    saveWorkshop();
    recordsCapExpanded = true;
    setRecordsCapFlag('200');
    resetStorageNotice();
    syncWorkshopUI();
    syncAtlasBadge();
    if (recordsModal && !recordsModal.hidden) renderRecords();
    if (!silent && recordsCapHint) recordsCapHint.textContent = '已花费 ' + RECORDS_EXPAND_COST + ' 铜币完成仓库扩容，可收录至 200 件；全部记录可检索。';
    return true;
  }
  function loadAtlas() {
    state.atlas = [];
    try {
      var raw = window.localStorage ? window.localStorage.getItem(ATLAS_KEY) : null;
      if (raw) {
        var arr = JSON.parse(raw);
        if (arr && arr.length) {
          // v1.4 旧档迁移：点彩 HEX、贴花旧呈色、泥条位置均补成新字段，不改旧成品颜色与记录。
          arr.forEach(function(e) {
            if (!e || typeof e !== 'object') return;
            if (Array.isArray(e.dots)) e.dots = e.dots.map(function(d) {
              if (d && typeof d === 'object') return d;
              return { pigment: 'legacy', iron: 0.12, layer: 'over', color: d, colorLegacy: true };
            });
            if (Array.isArray(e.appliques)) e.appliques = e.appliques.map(function(a) {
              if (a && typeof a === 'object') { a.color = normalizeAppliqueColor(a.color); return a; }
              return { style: 'rosette', color: normalizeAppliqueColor(a) };
            });
            if (!e.dusuItems && Array.isArray(e.dusuBands)) e.dusuItems = e.dusuBands.map(function(t) { return { type: 'band', t: t }; });
          });
          state.atlas = arr.slice(0, ATLAS_MAX);
        }
      }
    } catch (err) {
      state.atlas = [];
    }
    syncAtlasBadge();
  }
  function saveAtlas() {
    try {
      if (window.localStorage) window.localStorage.setItem(ATLAS_KEY, JSON.stringify(state.atlas.slice(0, ATLAS_MAX)));
    } catch (err) {}
  }
  function saveSkipUnlock() {
    try { if (window.localStorage) window.localStorage.setItem(SKIP_UNLOCK_KEY, '1'); } catch (err) {}
  }
  function loadSkipUnlock() {
    state.skipUnlocked = false;
    try {
      if (window.localStorage && window.localStorage.getItem(SKIP_UNLOCK_KEY) === '1') state.skipUnlocked = true;
    } catch (err) {}
    // 旧存档已有制作记录时，视为已完成过第一次制作，直接补发跳过权限
    if (!state.skipUnlocked && state.atlas.length > 0) {
      state.skipUnlocked = true;
      saveSkipUnlock();
    }
  }
  function showSkipToast(msg) {
    if (!skipToast) return;
    skipToast.textContent = msg;
    skipToast.hidden = false;
    if (skipToastTimer) clearTimeout(skipToastTimer);
    skipToastTimer = setTimeout(function() { skipToast.hidden = true; }, 3200);
  }
  function unlockSkip(announce) {
    if (state.skipUnlocked) return false;
    state.skipUnlocked = true;
    saveSkipUnlock();
    if (announce) showSkipToast('已解锁「跳过」：再制作时可跳过当前工序');
    return true;
  }
  function syncAtlasBadge() {
    var seen = {};
    state.atlas.forEach(function(e) {
      if (e && e.colorName && SPECIES_ORDER.indexOf(e.colorName) >= 0) seen[e.colorName] = true;
    });
    var seenCount = 0;
    SPECIES_ORDER.forEach(function(name) { if (seen[name]) seenCount++; });
    if (atlasCount) atlasCount.textContent = String(seenCount);
    if (recordsBadge) recordsBadge.textContent = String(state.atlas.length);
    if (recordsCapNum) recordsCapNum.textContent = String(state.atlas.length);
    if (recordsCapMax) recordsCapMax.textContent = String(recordsCapMaxValue());
  }

  /* ---------- 工坊：铜币、工艺谱与玩法路线 ---------- */
  function loadWorkshop() {
    try {
      var raw = window.localStorage ? window.localStorage.getItem(WORKSHOP_KEY) : null;
      if (raw) {
        var obj = JSON.parse(raw);
        if (obj && typeof obj === 'object') {
          workshop.coins = obj.coins;
          workshop.unlocked = obj.unlocked;
          workshop.selected = obj.selected;
          workshop.firstBonus = !!obj.firstBonus;
          if (obj.mode === 'classic' || obj.mode === 'experiment' || obj.mode === 'decor') state.mode = obj.mode;
        }
      }
    } catch (err) {}
    normalizeWorkshop();
    saveWorkshop();
    syncWorkshopUI();
  }
  function saveWorkshop() {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(WORKSHOP_KEY, JSON.stringify({
          schemaVersion: WORKSHOP_SCHEMA,
          coins: workshop.coins,
          unlocked: workshop.unlocked,
          selected: workshop.selected,
          firstBonus: workshop.firstBonus,
          mode: state.mode
        }));
      }
    } catch (err) {}
  }
  function normalizeWorkshop() {
    workshop.coins = Math.max(0, parseInt(workshop.coins, 10) || 0);
    if (!workshop.unlocked || typeof workshop.unlocked !== 'object') workshop.unlocked = {};
    if (!workshop.selected || typeof workshop.selected !== 'object') workshop.selected = {};
    for (var i = 0; i < CRAFT_ORDER.length; i++) {
      var id = CRAFT_ORDER[i];
      if (workshop.unlocked[id]) {
        if (typeof workshop.selected[id] !== 'boolean') workshop.selected[id] = true;
      } else {
        workshop.selected[id] = false;
      }
    }
    // v1.4 迁移：旧档若同时勾选露胎 / 素烧 / 多次施釉，三项全部保留；多次施釉自动带出前置素烧。
    if (workshop.selected.duoci && craftUnlocked('sushao')) workshop.selected.sushao = true;
  }
  function setPipProgress(el, n) {
    if (!el) return;
    var pips = el.children;
    for (var i = 0; i < pips.length; i++) pips[i].classList.toggle('is-on', i < n);
  }
  function workshopCountsText() {
    return '工序 ' + unlockedProcessCount() + ' / ' + PROCESS_ORDER.length + ' · 装饰 ' + unlockedDecorCount() + ' / ' + DECOR_ORDER.length;
  }
  function syncWorkshopUI() {
    var p = unlockedProcessCount(), d = unlockedDecorCount(), n = p + d;
    if (coinInline) coinInline.textContent = String(workshop.coins);
    if (workshopScale) workshopScale.textContent = modeLabel(state.mode) + ' · 工序 ' + p + '/' + PROCESS_ORDER.length + ' · 装饰 ' + d + '/' + DECOR_ORDER.length;
    if (workshopCoins) workshopCoins.textContent = String(workshop.coins);
    if (workshopProgress) workshopProgress.textContent = workshopCountsText();
    if (workshopBarFill) workshopBarFill.style.width = (n / CRAFT_ORDER.length * 100) + '%';
    var routeIcons = { classic: 'route_jingdian.webp', experiment: 'route_yaohuo.webp', decor: 'route_zhuangshi.webp' };
    if (workshopRouteIcon && routeIcons[state.mode]) workshopRouteIcon.src = 'assets/icons/' + routeIcons[state.mode];
    setPipProgress(hudPips, n);
    setPipProgress(workshopPips, n);
    syncCraftTools();
    if (workshopModal && !workshopModal.hidden) renderWorkshop();
  }
  function resolveCraftConflicts(id) {
    var list = craftConflicts(id), changed = false;
    for (var i = 0; i < list.length; i++) {
      var o = list[i];
      if (o !== id && workshop.selected[o]) {
        workshop.selected[o] = false;
        changed = true;
      }
    }
    return changed;
  }
  function afterCraftToggle(id, turningOn, conflictsChanged) {
    if (turningOn && id === 'duoci') {
      initDuociState();
      if (craftUnlocked('sushao')) workshop.selected.sushao = true; // 多次施釉自动带出前置素烧
    }
    var glazeFlowChanged = id === 'loutai' || id === 'duoci' || id === 'sushao';
    if (glazeFlowChanged) {
      resetGlazeProgressForCraft();
      if (craftOn('duoci')) {
        ensureDuociPassGlazes();
        state.glazeType = state.duociPassGlazes[0] || state.glazeType;
        state.glazeThickness = DUOCI_LAYERS[0];
      } else {
        state.glazeThickness = (GLAZES[state.glazeType] || GLAZES.fenqing).thickness;
      }
      if (customGlazeActive()) state.rot = 0;
    }
  }
  function toggleCraftSelected(id) {
    if (!craftUnlocked(id)) return;
    if (id === 'sushao' && craftOn('duoci') && craftOn('sushao')) return; // 多次施釉的前置素烧不可单独关掉
    var turningOn = !craftOn(id);
    var conflictsChanged = false;
    workshop.selected[id] = turningOn;
    afterCraftToggle(id, turningOn, conflictsChanged);
    saveWorkshop();
    syncWorkshopUI();
    syncAll();
  }
  function syncCraftTools() {
    carveBtns.forEach(function(btn) {
      var cid = btn.getAttribute('data-craft-chip');
      if (!cid) return;
      var on = craftOn(cid);
      btn.hidden = !on;
      if (!on) {
        var c = btn.getAttribute('data-carve');
        if ((c === 'print' && state.carveTool === 'print') ||
            (c === 'applique' && state.carveTool === 'applique') ||
            (c === 'dot' && state.carveTool === 'dot')) {
          state.carveTool = 'free';
        }
      }
    });
    if (!craftTags) return;
    var groups = [
      { key: 'process', label: '工序', ids: PROCESS_ORDER },
      { key: 'decor', label: '装饰', ids: DECOR_ORDER }
    ];
    var any = false;
    craftTags.innerHTML = '';
    craftTags.setAttribute('role', 'group');
    craftTags.setAttribute('aria-label', '工艺快捷开关：工序与装饰可叠加启用');
    groups.forEach(function(g) {
      var ids = g.ids.filter(function(id) { return craftUnlocked(id); });
      if (!ids.length) return;
      any = true;
      var wrap = document.createElement('div');
      wrap.className = 'craft-tag-group';
      var lab = document.createElement('b');
      lab.textContent = g.label;
      wrap.appendChild(lab);
      ids.forEach(function(id) {
        var on = craftOn(id);
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'craft-tag' + (on ? ' is-on' : '');
        btn.setAttribute('data-craft-toggle', id);
        btn.setAttribute('data-craft-group', g.key);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.title = (on ? '点击停用：' : '点击启用：') + CRAFTS[id].name + (g.key === 'process' ? '（工序，可与装饰叠加）' : '（装饰，可与工序叠加）');
        btn.textContent = CRAFTS[id].name;
        if (id === 'sushao' && craftOn('duoci')) {
          btn.disabled = true;
          btn.title = '多次施釉自动带出前置素烧';
        }
        wrap.appendChild(btn);
      });
      craftTags.appendChild(wrap);
    });
    craftTags.hidden = !any;
  }
  function renderWorkshop() {
    if (!modeGrid || !craftGrid) return;
    var p = unlockedProcessCount(), d = unlockedDecorCount(), n = p + d;
    if (workshopCoins) workshopCoins.textContent = String(workshop.coins);
    if (workshopProgress) workshopProgress.textContent = workshopCountsText();
    if (workshopBarFill) workshopBarFill.style.width = (n / CRAFT_ORDER.length * 100) + '%';
    setPipProgress(workshopPips, n);
    var modeBtns = modeGrid.querySelectorAll('.mode-card');
    Array.prototype.forEach.call(modeBtns, function(btn) {
      var on = btn.getAttribute('data-mode') === state.mode;
      btn.classList.toggle('is-active', on);
      var st = btn.querySelector('.mode-state');
      if (st) st.textContent = on ? '当前路线 · 使用中' : '点击切换';
    });
    craftGrid.innerHTML = '';
    var lastTier = '';
    CRAFT_ORDER.forEach(function(id) {
      var c = CRAFTS[id], unlocked = craftUnlocked(id), selected = craftOn(id);
      var can = !unlocked && workshop.coins >= c.price;
      if (c.tier !== lastTier) {
        lastTier = c.tier;
        var group = document.createElement('div');
        group.className = 'craft-group-title';
        var tierCount = CRAFT_ORDER.filter(function(cid) { return CRAFTS[cid].tier === c.tier; }).length;
        group.innerHTML = c.tier + ' <span>· 可叠加 · ' + tierCount + ' 项</span>';
        craftGrid.appendChild(group);
      }
      var card = document.createElement('article');
      card.className = 'craft-card' + (c.group === 'process' ? ' is-process' : '')
        + (unlocked ? (selected ? ' is-unlocked is-selected' : ' is-unlocked') : (can ? ' is-affordable' : ' is-locked'));
      card.setAttribute('data-craft-card', id);
      card.setAttribute('data-tier', c.tier);
      card.setAttribute('data-craft-group', c.group);
      var ico = document.createElement('span');
      ico.className = 'craft-ico';
      var iconFile = GUIDE_ICON_MAP.craft && GUIDE_ICON_MAP.craft[c.name];
      if (iconFile) {
        var iconImg = document.createElement('img');
        iconImg.src = 'assets/icons/' + iconFile;
        iconImg.alt = '';
        iconImg.width = 44;
        iconImg.height = 44;
        iconImg.loading = 'lazy';
        ico.appendChild(iconImg);
      }
      card.appendChild(ico);
      var head = document.createElement('div');
      head.className = 'craft-head';
      var nm = document.createElement('span');
      nm.className = 'craft-name';
      nm.textContent = c.name;
      var tier = document.createElement('span');
      tier.className = 'craft-tier';
      tier.textContent = c.tier;
      var price = document.createElement('span');
      price.className = 'craft-price';
      price.textContent = unlocked ? (selected ? '使用中' : '已解锁') : (can ? '可解锁' : ('币 ' + c.price));
      head.appendChild(nm); head.appendChild(tier);
      head.appendChild(price);
      card.appendChild(head);
      var desc = document.createElement('p');
      desc.className = 'craft-desc';
      desc.textContent = c.desc;
      desc.title = c.desc;
      card.appendChild(desc);
      var act = document.createElement('button');
      act.type = 'button';
      act.className = 'craft-action';
      act.setAttribute('data-craft-action', id);
      if (unlocked) {
        var lockedByDuoci = id === 'sushao' && craftOn('duoci');
        act.textContent = selected ? (lockedByDuoci ? '随多次施釉自动启用' : '使用中 · 点击停用') : '已停用 · 点击启用';
        if (selected) act.className += ' is-on';
        if (lockedByDuoci) act.disabled = true;
        act.addEventListener('click', function() {
          toggleCraftSelected(id);
        });
      } else {
        act.textContent = can ? ('解锁 · ' + c.price + ' 铜币') : ('还差 ' + (c.price - workshop.coins) + ' 铜币');
        act.disabled = !can;
        act.addEventListener('click', function() {
          if (workshop.coins < c.price || craftUnlocked(id)) return;
          workshop.coins -= c.price;
          workshop.unlocked[id] = true;
          var conflictsChanged = resolveCraftConflicts(id);
          workshop.selected[id] = true;
          afterCraftToggle(id, true, conflictsChanged);
          saveWorkshop();
          syncWorkshopUI();
          syncAll();
        });
      }
      card.appendChild(act);
      card.addEventListener('click', function(e) {
        if (e.target && e.target.closest && e.target.closest('[data-craft-action]')) return;
        card.classList.toggle('is-expanded');
      });
      craftGrid.appendChild(card);
    });
  }
  function openWorkshop() {
    if (!workshopModal) return;
    if (atlasModal && !atlasModal.hidden) closeAtlas({ silent: true });
    if (recordsModal && !recordsModal.hidden) closeRecords({ silent: true });
    renderWorkshop();
    workshopModal.hidden = false;
    document.body.classList.add('is-workshop-open');
  }
  function closeWorkshop() {
    if (!workshopModal) return;
    workshopModal.hidden = true;
    document.body.classList.remove('is-workshop-open');
  }
  function openShortcut() {
    if (!shortcutModal || !shortcutModal.hidden) return;
    if (atlasModal && !atlasModal.hidden) closeAtlas({ silent: true });
    if (workshopModal && !workshopModal.hidden) closeWorkshop();
    shortcutModal.hidden = false;
    document.body.classList.add('is-shortcut-open');
    setTimeout(function() { try { shortcutClose.focus(); } catch (err) {} }, 30);
  }
  function closeShortcut() {
    if (!shortcutModal || shortcutModal.hidden) return;
    shortcutModal.hidden = true;
    document.body.classList.remove('is-shortcut-open');
    try { if (shortcutOpen) shortcutOpen.focus(); } catch (err) {}
  }
  function addAtlasEntry(outcome) {
    var G = GLAZES[state.glazeType];
    var craftNames = activeCraftNames();
    var entry = {
      id: Date.now(),
      ts: Date.now(),
      name: buildAtlasName(outcome.style, outcome),
      category: outcome.family === '窑病' ? '窑病 · ' + outcome.colorName : outcome.style + ' · ' + outcome.colorName + '釉',
      shape: shapeName(),
      shapeGroup: '瓶与尊',
      decor: carveSummary(),
      crafts: craftNames,
      craftCount: craftNames.length,
      sigils: craftSigilList(),
      epithet: craftEpithet(craftNames.length),
      mode: state.mode,
      modeLabel: modeLabel(state.mode),
      style: outcome.style,
      colorName: outcome.colorName,
      family: outcome.family,
      crackleType: outcome.crackleType,
      crackle: Math.round(outcome.crackle * 100) / 100,
      grade: outcome.grade,
      score: outcome.score,
      jade: Math.round(outcome.jade * 100) / 100,
      finalRGB: [Math.round(outcome.final[0]), Math.round(outcome.final[1]), Math.round(outcome.final[2])],
      glazeId: outcome.glazeId || state.glazeType,
      glazeName: outcome.glazeName || G.name,
      fe: (outcome.fe != null) ? outcome.fe : G.fe,
      glazeMix: outcome.glazeMix || '',
      glazeThickness: state.glazeThickness,
      glazeLevel: (customGlazeActive() && state.glazeMaskUsed) ? 100 : Math.round(glazeVisualCoverage() * 100),
      glazeCustom: !!(customGlazeActive() && state.glazeMaskUsed),
      glazeCoverage: Math.round((outcome.glazeCoverage != null ? outcome.glazeCoverage : 1) * 100),
      bareRatio: Math.round((outcome.bareRatio || 0) * 100),
      sushaoDone: !!outcome.sushaoApplied,
      dotPigments: state.dots.map(function(d) { return d.pigment || 'legacy'; }),
      appliqueModes: state.appliques.map(function(a) { return a.color || 'sameGlaze'; }),
      fire: {
        temp: outcome.temp,
        reduction: outcome.reduction,
        atmosphere: outcome.atmosphere,
        soak: outcome.soak,
        cooling: outcome.cooling
      },
      heightCm: (state.height * CM_PER_UNIT).toFixed(1),
      bellyCm: (maxRad() * 2 * CM_PER_UNIT).toFixed(1),
      is3d: !!(window.__QINGCI_3D__ || window.__QC3D_ACTIVE__),
      thumb: captureThumb()
    };
    state.atlas.unshift(entry);
    var cap = recordsCapMaxValue();
    if (state.atlas.length > cap) state.atlas.length = cap; // 满仓后新增：移除最旧记录
    if (state.atlas.length > ATLAS_MAX) state.atlas.length = ATLAS_MAX;
    var reached200 = cap >= RECORDS_EXPANDED_MAX && state.atlas.length >= RECORDS_EXPANDED_MAX;
    if (reached200 && !storageNotice.full200) {
      storageNotice.full200 = true;
      saveStorageNotice();
      setTimeout(showStorage200Notice, 550);
    }
    saveAtlas();
    syncAtlasBadge();
    if (recordsModal && !recordsModal.hidden) renderRecords();
    state.resultName = entry.name;
    return entry;
  }

  /* ---------- 轮廓采样 ---------- */
  function sampleCurve(pts, t) {
    var i = 0;
    while (i < pts.length - 2 && t > pts[i + 1][0]) i++;
    var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    var u = (t - p1[0]) / (p2[0] - p1[0]);
    var u2 = u * u, u3 = u2 * u;
    var v = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * u + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3);
    return v;
  }
  function presetRads(key) {
    var pr = PRESETS[key];
    var arr = new Float32Array(NR + 1);
    for (var j = 0; j <= NR; j++) arr[j] = clamp(sampleCurve(pr.pts, j / NR), 0.055, 0.58);
    return { rad: arr, height: pr.h };
  }
  function applyPreset(key, animate) {
    var target = presetRads(key);
    state.activePreset = key;
    if (animate && !prefersReduced) {
      state.tween = {
        fromRad: state.rad.slice(), fromH: state.height,
        toRad: target.rad, toH: target.height,
        t0: performance.now(), dur: 380
      };
    } else {
      state.rad.set(target.rad);
      state.height = target.height;
      state.tween = null;
    }
    state.modified = true;
    syncAll();
  }

  /* ---------- 冰裂纹（开片）生成 ---------- */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function() {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clipCracklePoly(poly, ax, ay, c) {
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i], q = poly[(i + 1) % poly.length];
      var fp = ax * p[0] + ay * p[1] - c;
      var fq = ax * q[0] + ay * q[1] - c;
      if (fp <= 0) out.push(p);
      if ((fp < 0 && fq > 0) || (fp > 0 && fq < 0)) {
        var k = fp / (fp - fq);
        out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]);
      }
    }
    return out;
  }
  // 真实瓷器开片：在圆柱展开面上做周期 Voronoi 分割，得到多边形龟裂网络，
  // 线条细如发丝、在釉面内自然收束，不再使用随机折线。
  function buildCrackleNetwork(seed, count) {
    var rnd = mulberry32(seed);
    var seeds = [];
    for (var i = 0; i < count; i++) {
      seeds.push({ x: rnd() * 2, y: 0.075 + rnd() * 0.85 });
    }
    var edges = [];
    var seen = {};
    var yMin = 0.055, yMax = 0.945;
    for (var a = 0; a < seeds.length; a++) {
      var s = seeds[a];
      var xEdge = 1.15;
      var poly = [
        [s.x - xEdge, yMin], [s.x + xEdge, yMin],
        [s.x + xEdge, yMax], [s.x - xEdge, yMax]
      ];
      for (var b = 0; b < seeds.length && poly.length; b++) {
        if (b === a) continue;
        var o = seeds[b];
        for (var kk = -1; kk <= 1 && poly.length; kk++) {
          var qx = o.x + kk * 2, qy = o.y;
          var ax = 2 * (qx - s.x), ay = 2 * (qy - s.y);
          var c = qx * qx + qy * qy - s.x * s.x - s.y * s.y;
          poly = clipCracklePoly(poly, ax, ay, c);
        }
      }
      for (var e = 0; e < poly.length; e++) {
        var p1 = poly[e], p2 = poly[(e + 1) % poly.length];
        var ddx = p2[0] - p1[0], ddy = p2[1] - p1[1];
        if (Math.abs(ddx) + Math.abs(ddy) < 0.018) continue;
        // 去掉裁切盒上下沿与左右沿产生的假边
        if (Math.abs(p1[1] - yMin) < 1e-5 && Math.abs(p2[1] - yMin) < 1e-5) continue;
        if (Math.abs(p1[1] - yMax) < 1e-5 && Math.abs(p2[1] - yMax) < 1e-5) continue;
        if (Math.abs(Math.abs(p1[0] - s.x) - xEdge) < 1e-5 && Math.abs(Math.abs(p2[0] - s.x) - xEdge) < 1e-5) continue;
        var u1 = p1[0] / 2, u2 = p2[0] / 2;
        var ua = ((u1 % 1) + 1) % 1, ub = ((u2 % 1) + 1) % 1;
        var ka = Math.round(ua * 1000) + ',' + Math.round(clamp(p1[1], 0, 1) * 1000);
        var kb = Math.round(ub * 1000) + ',' + Math.round(clamp(p2[1], 0, 1) * 1000);
        var key = ka < kb ? (ka + '|' + kb) : (kb + '|' + ka);
        if (seen[key]) continue;
        seen[key] = 1;
        edges.push({
          t1: p1[1], u1: u1, t2: p2[1], u2: u2,
          bend: (rnd() - 0.5) * 0.035,
          pr: rnd(),
          op: 0.55 + rnd() * 0.45
        });
      }
    }
    edges.sort(function(x, y) { return x.pr - y.pr; });
    return edges;
  }
  var CRACKLE_SPECS = {
    '惊裂':     { seed: 9041, count: 22, lw: 0.72 },
    '冰裂纹':   { seed: 20261223, count: 28, lw: 0.55 },
    '鱼子纹':   { seed: 4107, count: 88, lw: 0.38 },
    '细密开片': { seed: 5309, count: 72, lw: 0.40 },
    '大片开片': { seed: 3301, count: 32, lw: 0.52 },
    '细开片':   { seed: 2203, count: 52, lw: 0.44 },
    'default':  { seed: 7711, count: 44, lw: 0.48 }
  };
  var crackleNetCache = {};
  function getCrackleNet(type) {
    var spec = CRACKLE_SPECS[type] || CRACKLE_SPECS['default'];
    var key = type in CRACKLE_SPECS ? type : 'default';
    if (!crackleNetCache[key]) {
      crackleNetCache[key] = {
        spec: spec,
        edges: buildCrackleNetwork(spec.seed, spec.count),
        fine: key === '冰裂纹' ? buildCrackleNetwork(spec.seed + 77, Math.round(spec.count * 1.9)) : null
      };
    }
    return crackleNetCache[key];
  }

  /* ---------- 刻划（曲面矢量刀痕） ---------- */
  function markCarveCells(t, u) {
    var j = clamp(Math.round(t * NR), 0, NR);
    var i0 = ((Math.round(u * NS) % NS) + NS) % NS;
    for (var dj = -1; dj <= 1; dj++) {
      var jj = j + dj;
      if (jj < 0 || jj > NR) continue;
      for (var di = -1; di <= 1; di++) {
        carveCells[jj * NS + ((i0 + di + NS) % NS)] = 1;
      }
    }
  }
  function addStroke(pts, tAvg) {
    if (!pts || !pts.length) return;
    state.strokes.push({ pts: pts, tAvg: tAvg });
  }
  function addRingStroke(t) {
    state.strokes.push({ ring: t, tAvg: t });
    for (var k = 0; k < NS; k += 2) markCarveCells(t, k / NS);
  }
  function stampLotus() {
    var petals = 8, t0 = 0.13, t1 = 0.60;
    for (var p = 0; p < petals; p++) {
      var uc = (p + 0.5) / petals;
      for (var side = -1; side <= 1; side += 2) {
        var pts = [];
        for (var s = 0; s <= 16; s++) {
          var q = s / 16;
          var t = t0 + q * (t1 - t0);
          var halfW = 0.45 * Math.pow(Math.sin(Math.PI * (0.02 + q * 0.96)), 0.75);
          var u = uc + side * halfW / petals;
          pts.push([t, u]);
          markCarveCells(t, u);
        }
        addStroke(pts, (t0 + t1) / 2);
      }
      var vein = [];
      for (var s2 = 3; s2 <= 13; s2++) {
        var t2 = t0 + (s2 / 16) * (t1 - t0);
        vein.push([t2, uc]);
        markCarveCells(t2, uc);
      }
      addStroke(vein, (t0 + t1) / 2);
    }
    addRingStroke(0.615);
  }
  function stampLines() {
    var bands = [0.10, 0.17, 0.24, 0.31, 0.72, 0.79, 0.86];
    for (var b = 0; b < bands.length; b++) addRingStroke(bands[b]);
  }
  function stampPrint() {
    var count = 10, t0 = 0.30, t1 = 0.50, mid = (t0 + t1) / 2, halfU = 0.032;
    for (var p = 0; p < count; p++) {
      var uc = (p + 0.5) / count;
      var corners = [[t0, uc], [mid, uc + halfU], [t1, uc], [mid, uc - halfU], [t0, uc]];
      var pts = [];
      for (var s = 0; s < corners.length - 1; s++) {
        for (var k = 0; k <= 4; k++) {
          var q = k / 4;
          var t = corners[s][0] + (corners[s + 1][0] - corners[s][0]) * q;
          var u = corners[s][1] + (corners[s + 1][1] - corners[s][1]) * q;
          pts.push([t, u]);
          markCarveCells(t, u);
        }
      }
      addStroke(pts, mid);
    }
    addRingStroke(0.265);
    addRingStroke(0.535);
  }
  function normalizeAppliqueColor(c) {
    if (c === 'glaze' || c === 'sameGlaze' || !c) return 'sameGlaze';
    if (c === 'brown') return 'zijin';
    if (c === 'white') return 'experimentalWhite';
    if (c === 'loutai' || c === 'zijin' || c === 'experimentalWhite') return c;
    return 'sameGlaze';
  }
  function stampApplique() {
    var count = 6, t = 0.42;
    state.appliques = [];
    for (var p = 0; p < count; p++) {
      var uc = (p + 0.5) / count;
      state.appliques.push({
        t: t, u: uc,
        style: state.appliqueStyle || 'rosette',
        color: normalizeAppliqueColor(state.appliqueColor),
        pressed: true
      });
      // 贴花是模印泥片修边后贴合，不额外刻一圈轮廓刀痕；只给中心略记刻纹覆盖。
      markCarveCells(t, uc);
    }
  }
  function carvePick(px, py, lastT) {
    var hit = pickSurface(px, py, lastT == null ? null : lastT * NR);
    if (!hit) return null;
    return { t: hit.j / NR, u: (hit.a - state.rot) / TAU };
  }
  function startFreeStroke(px, py) {
    var c = carvePick(px, py);
    if (!c) return false;
    state.strokes.push({ pts: [[c.t, c.u]], tAvg: c.t });
    state.activeStroke = state.strokes.length - 1;
    state.carveFlags.free = true;
    markCarveCells(c.t, c.u);
    return true;
  }
  function extendFreeStroke(x0, y0, x1, y1) {
    if (state.activeStroke == null) return;
    var st = state.strokes[state.activeStroke];
    if (!st || !st.pts) return;
    var dist = Math.hypot(x1 - x0, y1 - y0);
    var steps = Math.max(1, Math.ceil(dist / 7));
    var lastU = st.pts[st.pts.length - 1][1];
    var lastT = st.pts[st.pts.length - 1][0];
    var added = false;
    for (var k = 1; k <= steps; k++) {
      var f = k / steps;
      var c = carvePick(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, lastT);
      if (!c) { st.gap = true; continue; }
      var u = c.u + Math.round(lastU - c.u); // 跨过 u 的接缝时保持连续
      // 瓶身束腰/凸腹处会有一圈在屏幕上完全遮住下一圈；若拾取到的层突然跳变，
      // 不能把两点直接连成穿过空气的弦，必须断笔另起一段。
      if (st.gap || Math.abs(c.t - lastT) > 0.08) {
        st = { pts: [[c.t, u]], tAvg: c.t };
        state.strokes.push(st);
        state.activeStroke = state.strokes.length - 1;
        lastT = c.t;
        lastU = u;
        markCarveCells(c.t, u);
        added = true;
        continue;
      }
      st.gap = false;
      st.pts.push([c.t, u]);
      markCarveCells(c.t, u);
      lastT = c.t;
      lastU = u;
      added = true;
    }
    if (added) {
      var sum = 0;
      for (var m = 0; m < st.pts.length; m++) sum += st.pts[m][0];
      st.tAvg = sum / st.pts.length;
    }
  }

  /* ---------- 回调与切步 ---------- */
  function resetFire() {
    state.fire = { active: false, done: false, t0: 0 };
    state.result = null;
    state.resultName = '';
    state.resultSaved = false;
    state.resultCoins = 0;
    state.resultBonus = 0;
  }
  function resetCustomGlaze() {
    state.glazeMask.fill(0);
    state.glazeMaskUsed = false;
    state.glazeCoverage = 0;
    state.glazeMaskTouched = false;
    state.glazeLasso = null;
  }
  function customGlazeActive() {
    return craftOn('loutai');
  }
  function glazeReady() {
    if (craftOn('duoci')) {
      var duociDone = state.glazeRounds >= DUOCI_LAYERS.length && state.glazeLevel >= 0.995 && state.glazeBisqueCount >= DUOCI_LAYERS.length;
      if (!duociDone) return false;
      if (customGlazeActive() && state.glazeMaskUsed) return state.glazeCoverage >= GLAZE_CUSTOM_MIN;
      return true;
    }
    if (customGlazeActive() && state.glazeMaskUsed) return state.glazeCoverage >= GLAZE_CUSTOM_MIN;
    return state.glazeLevel >= 0.88;
  }
  function loutaiCoveragePct() {
    if (state.glazeMaskUsed) return clamp(state.glazeCoverage, 0, 1);
    return state.glazeLevel >= 0.88 ? 0.90 : 0;
  }
  function loutaiOnCoverage() { return customGlazeActive() ? loutaiCoveragePct() : 0; }
  function glazePercent() {
    if (customGlazeActive() && state.glazeMaskUsed) return Math.round(state.glazeCoverage * 100);
    return Math.round(glazeVisualCoverage() * 100);
  }
  function glazeMaskOn(j, am, rot) {
    var ang = am - rot;
    var u = Math.sin(ang);
    if (Math.cos(ang) < 0) u = -u;
    var mi = Math.floor((u + 1) * 0.5 * MU);
    if (mi < 0) mi = 0;
    if (mi >= MU) mi = MU - 1;
    return state.glazeMask[j * MU + mi] === 1;
  }
  function polyArea(pts) {
    var a = 0;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      a += pts[j].x * pts[i].y - pts[i].x * pts[j].y;
    }
    return Math.abs(a) * 0.5;
  }
  function pointInPoly(x, y, pts) {
    var inside = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }
  function finishGlazeMask() {
    var cnt = 0, tot = 0;
    for (var j = 0; j < NR; j++) {
      var t = (j + 0.5) / NR;
      if (t < 0.045) continue;
      for (var m = 0; m < MU; m++) {
        tot++;
        if (state.glazeMask[j * MU + m]) cnt++;
      }
    }
    state.glazeCoverage = tot ? cnt / tot : 0;
    // 只要有过露胎涂画痕迹就算使用了遮罩；全擦掉则回到整瓶釉。
    var touched = 0;
    for (var q = 0; q < state.glazeMask.length; q++) if (state.glazeMask[q]) { touched++; break; }
    state.glazeMaskUsed = !!(touched || state.glazeMaskTouched);
    if (state.glazeMaskUsed && cnt === 0) state.glazeMaskUsed = false;
  }
  function markGlazeTouched() { state.glazeMaskTouched = true; }
  function ensureFullGlazeMask() {
    if (state.glazeMaskUsed) return;
    for (var j = 0; j < NR; j++) {
      var t = (j + 0.5) / NR;
      if (t < 0.045) continue;
      for (var m = 0; m < MU; m++) state.glazeMask[j * MU + m] = 1;
    }
    state.glazeMaskTouched = true;
    finishGlazeMask();
  }
  function paintGlazeLasso(pts) {
    if (!pts || pts.length < 3) return;
    var height = state.height;
    for (var j = 0; j < NR; j++) {
      var t = (j + 0.5) / NR;
      if (t < 0.045) continue;
      var r = state.rad[j] * S;
      var y0 = floorY - t * height * S;
      for (var m = 0; m < MU; m++) {
        var u = -1 + (m + 0.5) / MU * 2;
        var x = cx + u * r;
        var y = y0 + r * Math.sqrt(Math.max(0, 1 - u * u)) * K;
        if (pointInPoly(x, y, pts)) state.glazeMask[j * MU + m] = 1;
      }
    }
    state.glazeMaskTouched = true;
    finishGlazeMask();
  }
  function paintGlazeDab(px, py, radius, val) {
    var value = val === 0 ? 0 : 1;
    var height = state.height;
    for (var j = 0; j < NR; j++) {
      var t = (j + 0.5) / NR;
      if (t < 0.045) continue;
      var r = state.rad[j] * S;
      var y0 = floorY - t * height * S;
      for (var m = 0; m < MU; m++) {
        var u = -1 + (m + 0.5) / MU * 2;
        var x = cx + u * r;
        var y = y0 + r * Math.sqrt(Math.max(0, 1 - u * u)) * K;
        if (Math.hypot(x - px, y - py) <= radius) state.glazeMask[j * MU + m] = value;
      }
    }
    finishGlazeMask();
  }
  function finishGlazeLasso() {
    var lasso = state.glazeLasso;
    state.glazeLasso = null;
    if (!lasso || !lasso.pts.length) return;
    var pts = lasso.pts;
    if (pts.length < 3 || polyArea(pts) < 140) {
      paintGlazeDab(pts[0].x, pts[0].y, Math.max(13, S * 0.12), 1);
      state.glazeMaskTouched = true;
    } else {
      paintGlazeLasso(pts);
    }
    lastHud = 0;
    syncStageDecor();
    syncPrimary();
    syncChips();
    syncFireControls();
  }
  function syncDipUI() {
    var custom = customGlazeActive();
    var pre = sushaoPrePending();
    var pending = duociBisquePending();
    var need = glazeRoundsNeeded();
    var full = state.glazeLevel >= 0.995;
    var maskMode = custom && state.stage === 2 && state.glazeMaskUsed;
    var eraseMode = custom && state.glazeLevel >= 0.88;
    dipBtn.classList.toggle('full', full && !pending && !pre);
    dipBtn.classList.toggle('await-bisque', pending || pre);
    dipBtn.classList.remove('is-conflict');
    dipBtn.disabled = pending || pre;
    if (brushClear) {
      brushClear.hidden = !maskMode;
      brushClear.classList.remove('is-conflict');
      brushClear.textContent = eraseMode ? '清除留白 · 恢复满釉' : '重涂露胎';
      brushClear.title = eraseMode ? '清除当前留白，恢复全瓶上釉' : '清除当前手绘露胎遮罩，重新圈涂';
    }
    if (glazeModeNote) {
      glazeModeNote.hidden = !maskMode;
      if (maskMode) {
        var gp = Math.round(clamp(state.glazeCoverage, 0, 1) * 100);
        var bp = 100 - gp;
        glazeModeNote.textContent = eraseMode
          ? '瓶身当前为擦釉：已上釉 ' + gp + '% / 留白 ' + bp + '% · 拖动擦出留白'
          : '已上釉 ' + gp + '% / 留白 ' + bp + '% · 圈涂上釉，留白处露胎';
      }
    }
    if (dipBtn) {
      dipBtn.title = pre ? '先素烧胎体 600℃，再施釉'
        : (pending ? '先入窑素烧固釉，之后才能施下一遍'
          : (maskMode ? '整瓶浸釉：保留现有手绘留白' : '按住浸釉（施釉时也可按住空格）'));
    }
    var label;
    if (pre) {
      label = need > 1 ? '先素烧胎体 600℃' : '素烧胎体 600℃';
    } else if (pending) {
      label = '待素烧 ' + duociBisqueTemp() + '℃';
    } else if (need > 1) {
      if (full && state.glazeBisqueCount >= DUOCI_LAYERS.length) label = '三浸三烧已满 · 1.7 mm';
      else {
        var di = duociRoundIndex();
        label = '第 ' + (di + 1) + ' 浸 · ' + DUOCI_NAMES[di] + ' / 共 3 浸';
      }
    } else if (custom && eraseMode) {
      label = '已满釉 · 可擦釉留白';
    } else if (custom && state.glazeMaskUsed) {
      label = state.glazeCoverage >= GLAZE_CUSTOM_MIN ? '整瓶浸釉' : '整瓶浸釉';
    } else {
      label = full ? '已浸满釉' : '按住浸釉';
    }
    if (dipLabel.textContent !== label) dipLabel.textContent = label;
  }
  function applyGlazeDefaults(id) {
    var G = GLAZES[id] || GLAZES.fenqing;
    state.glazeThickness = G.thickness;
    state.firing = {
      temp: G.defaultFire.temp,
      reduction: G.defaultFire.reduction,
      soak: G.defaultFire.soak,
      cooling: G.defaultFire.cooling
    };
  }
  function resetAll() {
    var start = startStageForMode();
    state.stage = start;
    state.maxStage = start;
    state.rot = 0;
    resetFire();
    state.strokes = [];
    state.activeStroke = null;
    carveCells.fill(0);
    state.carveFlags = { lotus: false, line: false, free: false, print: false, applique: false };
    state.carveTool = 'free';
    state.dots = [];
    state.dotColor = '#8c4a27';
    state.dotPigment = 'mid';
    state.dotLayer = 'over';
    state.dotLegacy = false;
    state.appliques = [];
    state.appliqueStyle = 'rosette';
    state.appliqueColor = 'sameGlaze';
    state.appliqueStep = 0;
    state.dusuTemplate = 'bands';
    state.dusuBands = [0.30, 0.62];
    state.dusuItems = [{ type: 'band', t: 0.30 }, { type: 'band', t: 0.62 }];
    state.sushaoDone = false;
    state.glazeType = 'fenqing';
    state.glazeLevel = 0;
    state.glazeRounds = 0;
    state.glazeBisqueCount = 0;
    state.glazeLayers = [];
    state.duociPassGlazes = ['fenqing', 'fenqing', 'fenqing'];
    resetCustomGlaze();
    if (stageEl) stageEl.classList.remove('is-bisque');
    applyGlazeDefaults('fenqing');
    if (craftOn('duoci')) {
      initDuociState();
      state.glazeType = state.duociPassGlazes[0] || 'fenqing';
      state.glazeThickness = DUOCI_LAYERS[0];
    }
    if (customGlazeActive()) state.rot = 0;
    state.atlasFilter = null;
    state.atlasCategory = 'all';
    state.modified = false;
    state.hover = null;
    state.drag = null;
    state.pointer = null;
    state.activePreset = 'cylinder';
    state.tween = null;
    var target = presetRads('cylinder');
    state.rad.set(target.rad);
    state.height = target.height;
    dipHold = false; dipAuto = false; dipTouch = false; keyboardDip = false;
    syncAll();
  }
  function jumpTo(i) {
    var floor = startStageForMode();
    if (i < floor) return;
    if (i > state.maxStage) return;
    if (i === 4 && !state.fire.done) return;
    if (i < 3) resetFire();
    state.stage = i;
    state.drag = null; state.hover = null; state.pointer = null; state.glazeLasso = null;
    if (i === 2 && customGlazeActive()) state.rot = 0;
    syncAll();
    scrollStageIntoView();
  }
  function scrollStageIntoView() {
    // 手机端切换步骤后把锁定窗格拉回视野顶部，保证瓷器始终可见
    if (!stageEl || window.innerWidth > 900) return;
    try {
      var cs = window.getComputedStyle(document.documentElement);
      var topVar = parseFloat(cs.getPropertyValue('--content-top'));
      var stickyTop = isFinite(topVar) ? topVar : 8;
      var y = stageEl.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0) - stickyTop;
      window.scrollTo(0, Math.max(0, y));
    } catch (err) {}
  }
  function goBack() {
    var s = state.stage;
    if (s <= startStageForMode()) return;
    if (s === 3 && state.fire.active) return;
    if (s === 4) {
      resetFire();
      state.stage = 3;
    } else if (s === 3) {
      resetFire();
      state.stage = 2;
    } else {
      state.stage = s - 1;
    }
    state.drag = null; state.hover = null; state.pointer = null; state.glazeLasso = null;
    if (state.stage === 2 && customGlazeActive()) state.rot = 0;
    syncAll();
    scrollStageIntoView();
  }
  function completeFiring(now) {
    if (state.fire.done && state.result) return;
    state.fire.active = false;
    state.fire.done = true;
    state.maxStage = Math.max(state.maxStage, 4);
    state.stage = 4;
    state.drag = null; state.hover = null; state.pointer = null;
    state.result = evaluateFiring();
    // 先把成品画到画布上，再采集图鉴缩略图
    draw(now || performance.now());
    if (!state.resultSaved) {
      addAtlasEntry(state.result);
      state.resultSaved = true;
      if (state.mode !== 'experiment') {
        var earned = coinsForOutcome(state.result);
        var bonus = workshop.firstBonus ? 0 : 20;
        workshop.firstBonus = true;
        workshop.coins += earned + bonus;
        state.resultCoins = earned;
        state.resultBonus = bonus;
        saveWorkshop();
        syncWorkshopUI();
      }
    }
    unlockSkip(true);
    syncAll();
  }
  function startFiring() {
    if (prefersReduced) {
      state.fire = { active: false, done: false, t0: performance.now() };
      completeFiring(performance.now());
      return;
    }
    state.fire = { active: true, done: false, t0: performance.now() };
    syncAll();
    // 手机端「点火烧制」按钮在控制区底部，点火后立即回到页首，让窑火与成相过程留在视野里。
    if (window.innerWidth <= 900) window.scrollTo(0, 0);
  }
  function skipStep() {
    if (!state.skipUnlocked) return;
    var s = state.stage;
    if (s >= 4 || (s === 3 && state.fire.done)) return;
    if (s === 0) {
      state.maxStage = Math.max(state.maxStage, 1);
      state.stage = 1;
    } else if (s === 1) {
      state.maxStage = Math.max(state.maxStage, 2);
      state.stage = 2;
      if (customGlazeActive()) state.rot = 0;
    } else if (s === 2) {
      // 跳过着釉时按当前釉料补满釉层；多次施釉直接补到三浸三烧完成态
      state.glazeLevel = 1;
      state.sushaoDone = craftOn('sushao');
      if (craftOn('duoci')) {
        ensureDuociPassGlazes();
        state.glazeRounds = DUOCI_LAYERS.length;
        state.glazeBisqueCount = DUOCI_LAYERS.length;
        state.glazeLayers = [];
        for (var di = 0; di < DUOCI_LAYERS.length; di++) {
          state.glazeLayers.push({ type: state.duociPassGlazes[di] || state.glazeType, thickness: DUOCI_LAYERS[di] });
        }
        state.glazeType = state.glazeLayers[state.glazeLayers.length - 1].type;
      } else {
        state.glazeLayers = [];
      }
      resetCustomGlaze();
      syncDuociThickness();
      if (craftOn('duoci')) state.glazeThickness = DUOCI_TOTAL_MM;
      state.maxStage = Math.max(state.maxStage, 3);
      resetFire();
      state.stage = 3;
    } else if (s === 3) {
      if (state.fire.active) {
        completeFiring(performance.now());
        return;
      }
      if (runWithFullWarning(function() { completeFiring(performance.now()); })) return;
      return;
    }
    state.drag = null; state.hover = null; state.pointer = null; state.glazeLasso = null;
    syncAll();
    if (state.stage !== s) scrollStageIntoView();
  }
  function onNext() {
    var s = state.stage;
    if (s === 0) {
      state.maxStage = Math.max(state.maxStage, 1);
      state.stage = 1;
    } else if (s === 1) {
      state.maxStage = Math.max(state.maxStage, 2);
      state.stage = 2;
      if (customGlazeActive()) state.rot = 0;
    } else if (s === 2) {
      if (sushaoPrePending()) { runSushaoPre(); return; }
      if (duociBisquePending()) { runDuociBisque(); return; }
      if (!glazeReady()) return;
      state.maxStage = Math.max(state.maxStage, 3);
      resetFire();
      state.stage = 3;
    } else if (s === 3) {
      if (state.fire.active) return;
      if (state.fire.done) {
        state.stage = 4;
        state.maxStage = Math.max(state.maxStage, 4);
      } else {
        if (runWithFullWarning(function() { startFiring(); })) return;
        if (state.stage === 4) return;
      }
    } else if (s === 4) {
      if (runWithFullWarning(function() { resetAll(); scrollStageIntoView(); })) return;
      return;
    }
    state.drag = null; state.hover = null; state.pointer = null; state.glazeLasso = null;
    syncAll();
    if (state.stage !== s) scrollStageIntoView();
  }

  /* ---------- 界面同步 ---------- */
  function syncDotColorUI() {
    var legacy = !!state.dotLegacy || !DOT_PIGMENTS[state.dotPigment];
    var pig = legacy ? 'legacy' : state.dotPigment;
    var cur = legacy ? (state.dotColor || '#8c4a27') : DOT_PIGMENTS[pig].color;
    dotPigmentBtns.forEach(function(btn) {
      var on = !legacy && btn.dataset.dotPigment === pig;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    dotLayerBtns.forEach(function(btn) {
      var on = btn.dataset.dotLayer === (state.dotLayer || 'over');
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    dotSwatches.forEach(function(sw) {
      var on = legacy && normalizeHex(sw.dataset.dotColor) === normalizeHex(cur);
      sw.classList.toggle('active', on);
      sw.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (dotColorInput) dotColorInput.value = normalizeHex(cur) || '#8c4a27';
    if (dotColorHex && document.activeElement !== dotColorHex) dotColorHex.value = (normalizeHex(cur) || '#8c4a27').toUpperCase();
  }
  function setDotColor(hex) {
    var norm = normalizeHex(hex);
    if (!norm) return false;
    state.dotColor = norm;
    state.dotLegacy = true;
    syncDotColorUI();
    return true;
  }
  function setDotPigment(id) {
    if (!DOT_PIGMENTS[id]) return false;
    state.dotPigment = id;
    state.dotLegacy = false;
    state.dotColor = DOT_PIGMENTS[id].color;
    syncDotColorUI();
    return true;
  }
  function syncDusuUI() {
    var b0 = clamp(state.dusuBands[0], 0.16, 0.86), b1 = clamp(state.dusuBands[1], 0.16, 0.86);
    if (dusuBand0) dusuBand0.value = String(Math.round(b0 * 100));
    if (dusuBand1) dusuBand1.value = String(Math.round(b1 * 100));
    if (dusuBand0Val) dusuBand0Val.textContent = Math.round(b0 * 100) + '%';
    if (dusuBand1Val) dusuBand1Val.textContent = Math.round(b1 * 100) + '%';
    dusuTemplateBtns.forEach(function(btn) {
      var on = btn.dataset.dusuTemplate === (state.dusuTemplate || 'bands');
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (dusuBandTools) dusuBandTools.hidden = (state.dusuTemplate || 'bands') !== 'bands';
  }
  function syncAppliqueStepUI() {
    var step = state.appliqueStep || 0;
    appliqueStepBtns.forEach(function(btn) {
      var n = parseInt(btn.dataset.appliqueStep, 10);
      btn.disabled = n > step + 1;
      btn.classList.toggle('active', n <= step);
      btn.classList.toggle('is-current', n === step + 1);
      btn.setAttribute('aria-pressed', n <= step ? 'true' : 'false');
    });
    if (appliqueStepNote) {
      if (step >= 3) appliqueStepNote.textContent = '花片已贴合瓶腹；可继续换样式或呈色，也可再点其他装饰。';
      else if (step === 2) appliqueStepNote.textContent = '第 3 步：把修好的泥片贴到干湿度相近的瓶腹，轻压贴合。';
      else if (step === 1) appliqueStepNote.textContent = '第 2 步：剔除多余泥，修边并压实花片。';
      else appliqueStepNote.textContent = '第 1 步：薄泥压进刻花模具，印出花片。';
    }
  }
  function syncChips() {
    presetBtns.forEach(function(b) {
      var on = b.dataset.preset === state.activePreset;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    carveBtns.forEach(function(b) {
      var c = b.dataset.carve;
      if (c === 'clear') return;
      var on = !!state.carveFlags[c] || state.carveTool === c || (c === 'dot' && state.dots.length > 0);
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    appliqueStyleBtns.forEach(function(b) {
      var on = b.dataset.appliqueStyle === state.appliqueStyle;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    appliqueColorBtns.forEach(function(b) {
      var on = b.dataset.appliqueColor === state.appliqueColor;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    syncAppliqueStepUI();
    syncDusuUI();
    glazeBtns.forEach(function(b) {
      var on = b.dataset.glaze === state.glazeType;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    syncDuociThickness();
    var duociOn = craftOn('duoci');
    if (thickChips) thickChips.classList.toggle('is-locked', duociOn);
    thickBtns.forEach(function(b) {
      var on = !duociOn && parseFloat(b.dataset.thick) === state.glazeThickness;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.disabled = duociOn;
    });
    if (duociHint) {
      duociHint.hidden = !duociOn;
      if (duociOn) duociHint.textContent = duociStatusText();
    }
    if (dotColorRow) dotColorRow.hidden = !(state.stage === 1 && craftOn('diancai') && state.carveTool === 'dot');
    if (appliqueRow) appliqueRow.hidden = !(state.stage === 1 && craftOn('tiehua') && state.carveTool === 'applique');
    syncDotColorUI();
    syncDipUI();
  }
  function getOutcome() {
    return (state.fire.done && state.result) ? state.result : evaluateFiring();
  }
  function syncFireControls() {
    if (!tempRange) return;
    var F = state.firing;
    tempRange.value = F.temp;
    redRange.value = F.reduction;
    soakRange.value = F.soak;
    coolRange.value = F.cooling;
    tempVal.textContent = F.temp + '°C';
    redVal.textContent = F.reduction + '%';
    soakVal.textContent = F.soak.toFixed(1) + ' h';
    coolVal.textContent = coolingLabel(F.cooling);

    if (F.temp < 1200) tempHint.textContent = '低于 1200℃：胎釉未熟，易生烧发蒙';
    else if (F.temp < 1230) tempHint.textContent = '1200–1225℃：临界生烧，釉色偏淡';
    else if (F.temp <= 1280) tempHint.textContent = '适烧窗口 1230–1280℃：粉青 1230–1250，梅子青 1260–1280';
    else if (F.temp <= 1308) tempHint.textContent = '1281–1308℃：高火段，玻化增强，慎防流釉';
    else tempHint.textContent = '高于 1308℃：过火临界，易流釉、惊裂';

    if (F.reduction < 25) redHint.textContent = '氧化焰 · 铁呈三价，釉色偏米黄';
    else if (F.reduction < 55) redHint.textContent = '弱还原焰 · 青中带黄、灰或艾绿';
    else redHint.textContent = '强还原焰 · 铁转为二价，青色始现';

    if (F.soak < 1.5) soakHint.textContent = '保温偏短，厚釉未充分熔融';
    else if (F.soak <= 2.5) soakHint.textContent = '常规保温；厚釉宜 2–4 h';
    else soakHint.textContent = '长时保温，釉面更浑厚，注意流釉';

    if (F.cooling >= 70) coolHint.textContent = '缓冷约 24 h，减少惊裂';
    else if (F.cooling >= 40) coolHint.textContent = '中速冷却';
    else coolHint.textContent = '急冷，开片与惊裂风险上升';

    var O = getOutcome();
    kilnPreviewName.textContent = O.colorName;
    kilnDot.style.background = rgbStr(O.final);
    kilnPreviewSub.textContent = O.grade + ' · ' + O.score + ' 分 · 玉质' + jadeLabel(O.jade) + ' · ' + O.crackleType
      + (O.crackle > 0.04 ? ' ' + Math.round(O.crackle * 100) + '%' : '');
    var locked = state.fire.active || state.fire.done;
    [tempRange, redRange, soakRange, coolRange].forEach(function(r) { r.disabled = locked; });
    kilnRelight.hidden = !(state.fire.done && state.stage === 3);
    if (state.fire.active) kilnSub.textContent = '窑门已封，烧成中……';
    else if (state.fire.done) kilnSub.textContent = '已出窑锁档；可「重新入窑」另烧一窑，或回上一步换釉。';
    else if (craftOn('duoci')) kilnSub.textContent = '已启用多次施釉：每遍浸釉后按传统口径 500 → 550 → 600℃ 素烧，三层合计成釉 1.7 mm；成相由层色、釉厚和火候共同决定。';
    else if (craftOn('sushao')) kilnSub.textContent = state.sushaoDone ? '胎体已经 600℃ 素烧固稳，再入窑烧成青瓷；成相由釉料和火候共同决定。' : '已启用素烧：先经 600℃ 素烧胎体，再烧成青瓷；成相由釉料和火候共同决定。';
    else kilnSub.textContent = '先调炉温与气氛，再点火；出窑成相由釉料和火候共同决定。';
  }
  function syncPrimary() {
    var s = state.stage;
    var floor = startStageForMode();
    btnBack.hidden = (s <= floor || s === 4);
    btnSave.hidden = s !== 4;
    var canSkip = !!(state.skipUnlocked && s < 4 && !(s === 3 && state.fire.done));
    btnSkip.hidden = !canSkip;
    btnSkip.disabled = false;
    btnSkip.title = s === 3 ? '跳过烧制，直接出窑' : '跳过当前工序';
    btnSkip.setAttribute('aria-label', s === 3 ? '跳过烧制，直接出窑' : '跳过当前工序');
    var label = '', disabled = false, hint = '';
    if (s === 0) {
      label = '完成拉坯';
      hint = '在瓶身上左右拖：推宽或收窄；上下拖：拉高或压低。'
        + (craftOn('dusu') ? '泥条可直接拖动，或用上方滑杆调整上下位置。' : '');
    } else if (s === 1) {
      label = '完成刻花';
      if (state.carveTool === 'free') hint = '按住瓶身拖动，直接刻划线条。';
      else if (state.carveTool === 'dot') hint = '点彩默认用紫金土含铁彩料：淡 / 中 / 浓三档，轻点瓶身最多 ' + dotLimit() + ' 点（手机 16 点）；铁料越浓、釉越厚、火越足，褐斑越深。';
      else if (state.carveTool === 'print') hint = '菱花戳印已压上瓶身；印花是模印或戳印成批复制纹样，可再点其他装饰或直接完成刻花。';
      else if (state.carveTool === 'applique') {
        if (state.appliqueStep >= 3) hint = '花片已贴合瓶腹；可在下方换团花 / 莲瓣 / 菊花与同釉 / 露胎 / 紫金土，也可再点其他装饰。';
        else if (state.appliqueStep === 2) hint = '第 3 步：点「③ 贴合瓶腹」，把修边压实的泥片贴到干湿度相近的瓶腹。';
        else if (state.appliqueStep === 1) hint = '第 2 步：点「② 修边压实」，剔除多余泥并把花片压平实。';
        else hint = '贴花分三步：先点「① 压印泥片」，用模具把薄泥压出花纹。';
      }
      else hint = '点选一种纹样刻上瓶身，或选「自由刻划」自己下刀；已解锁工艺会出现在这一行。';
    } else if (s === 2) {
      label = '完成施釉';
      disabled = !glazeReady();
      if (disabled && state.glazeRounds > 0 && glazeRoundsNeeded() > 1) {
        label = state.glazeRounds === 1 ? '待浸中釉' : '待浸大釉';
      }
      var sushaoPending = sushaoPrePending();
      var bisquePending = duociBisquePending();
      if (sushaoPending) {
        label = '素烧胎体 ' + SUSHAO_PRE_TEMP + '℃';
        disabled = false;
        hint = glazeRoundsNeeded() > 1
          ? '多次施釉会自动带出前置素烧：先素烧 ' + SUSHAO_PRE_TEMP + '℃ 固胎，再开始第一遍浸釉；之后每遍之间按 500 → 550 → 600℃ 素烧。'
          : '已启用素烧：先经 ' + SUSHAO_PRE_TEMP + '℃ 素烧胎体，再施釉入窑；素烧会真实占用一步，并让成器更稳、开片风险略降。';
      } else if (bisquePending) {
        label = '素烧 ' + duociBisqueTemp() + '℃';
        disabled = false;
        if (state.glazeRounds <= 1) hint = '初釉已施完（0.3 mm）：先入窑素烧 ' + DUOCI_BISQUE_TEMPS[0] + '℃ 固釉，再施中釉。';
        else if (state.glazeRounds === 2) hint = '中釉已施完（0.5 mm）：先素烧 ' + DUOCI_BISQUE_TEMPS[1] + '℃ 固釉，再施大釉。';
        else hint = '大釉已施完（0.9 mm）：素烧 ' + DUOCI_BISQUE_TEMPS[2] + '℃ 固釉，随后即可完成施釉、进入窑火烧成；三层合计成釉 1.7 mm。';
      } else if (customGlazeActive()) {
        if (state.glazeMaskUsed) {
          var pct = Math.round(state.glazeCoverage * 100);
          var barePct = 100 - pct;
          if (state.glazeLevel >= 0.88) {
            hint = '已上釉 ' + pct + '% / 留白 ' + barePct + '% · 整瓶浸釉后可直接在瓶身拖动擦釉留白；留白处烧成后露赭红胎骨。';
          } else {
            hint = disabled
              ? '已上釉 ' + pct + '% / 留白 ' + barePct + '%，继续圈涂到至少 ' + Math.round(GLAZE_CUSTOM_MIN * 100) + '%；留白处烧成后露胎。'
              : '已上釉 ' + pct + '% / 留白 ' + barePct + '%，可完成施釉；留白处烧成后露赭红胎骨，也可继续圈涂。';
          }
        } else if (state.glazeLevel >= 0.88) {
          hint = '整瓶已浸满釉；可在瓶身拖动擦釉留白，留白处烧成后会露出赭红胎骨；也可直接完成施釉。';
        } else {
          hint = '露胎已启用：在瓶身画一圈，圈内上釉、留白露胎（至少上釉 55%）；也可先点「整瓶浸釉」再擦釉留白。';
        }
      } else if (glazeRoundsNeeded() > 1) {
        if (disabled) {
          if (state.glazeRounds === 0) hint = '多次施釉按「浸釉 → 素烧 → 再施釉」交替三遍：先按住「浸釉」把初釉浸满全瓶（0.3 mm），再入窑素烧 ' + DUOCI_BISQUE_TEMPS[0] + '℃。每遍都可单独选釉色。';
          else if (state.glazeBisqueCount >= state.glazeRounds) hint = DUOCI_NAMES[state.glazeRounds - 1] + '已素烧，接着施' + DUOCI_NAMES[state.glazeRounds] + '：可另选釉色，再按住「浸釉」浸满全瓶，入窑素烧 ' + DUOCI_BISQUE_TEMPS[state.glazeRounds] + '℃。';
          else hint = '多次施釉按「浸釉 → 素烧 → 再施釉」交替：每遍都浸满全瓶并保留本遍釉色，逐层叠混；传统口径素烧 500 → 550 → 600℃。';
        } else hint = '三浸三烧已满（三层合计成釉 1.7 mm），各遍釉色已按层叠混；可以完成施釉，或回到施釉前换釉色重做。';
      } else {
        hint = disabled
          ? '按住「浸釉」或按住瓶身，让釉线从瓶口向下沉到圈足附近。'
          : '釉已浸满，可以完成施釉；点另一种釉或改釉层可再浸一次。';
      }
    } else if (s === 3) {
      var f = state.fire;
      if (f.done) {
        label = '查看成品'; hint = '开窑了，看看你的青瓷；回到本步可「重新入窑」再烧一窑。';
      } else if (f.active) {
        label = '烧制中…'; disabled = true; hint = '窑温上升中，等它慢慢冷下来。';
      } else {
        label = '点火烧制'; hint = '先调下方窑温、还原度、保温与冷却，再点火；粉青宜 1230–1250℃，梅子青宜 1260–1280℃。';
      }
    } else {
      label = '再做一个';
      hint = state.mode === 'experiment'
        ? '窑火实验不产铜币；左右拖动瓶身可以转着看，满意就保存图片。'
        : '左右拖动瓶身可以转着看；成品已收入图鉴并结算铜币，去「玩法与工艺」解锁更多工艺。';
    }
    btnNext.textContent = label;
    btnNext.disabled = disabled;
    hintEl.textContent = hint;
    btnBack.disabled = (s === 3 && state.fire.active);
  }
  function syncNote() {
    var s = state.stage;
    var S = STEPS[s];
    noteTitle.textContent = (s === 4 && state.resultName) ? state.resultName : S.noteTitle;
    noteBody.textContent = S.noteBody;
    if (s === 2 && craftOn('duoci')) {
      noteBody.textContent = S.noteBody + ' 已启用多次施釉：按「素烧胎体 → 浸釉 → 层间素烧」交替三遍，每遍浸满全瓶并保留本遍釉色，再施下一遍。默认采用近现代龙泉瓷厂传统口径 500 → 550 → 600℃ 素烧（800–900℃ 旧法只作窑火实验注记）；每遍釉层标称初釉 0.3 → 中釉 0.5 → 大釉 0.9 mm，三层合计成釉 1.7 mm。烧成时各层釉色按厚度叠混，但 Fe 含量、还原度与温度仍决定最终偏青、偏黄还是转褐。';
    }
    noteSrc.textContent = S.noteSrc;
    if (s === 4) {
      statsEl.hidden = false;
      while (statsEl.firstChild) statsEl.removeChild(statsEl.firstChild);
      var G = GLAZES[state.glazeType];
      var O = getOutcome();
      var coinText;
      if (state.mode === 'experiment') coinText = '窑火实验 · 不产铜币';
      else if (state.resultCoins || state.resultBonus) {
        coinText = '+' + (state.resultCoins + state.resultBonus) + ' 铜币'
          + (state.resultBonus ? '（含首件 +' + state.resultBonus + '）' : '')
          + ' · 余额 ' + workshop.coins;
      } else coinText = '本次未结算';
      var glazeRow = (craftOn('duoci') ? '' : thicknessLabel(O.effectiveThickness != null ? O.effectiveThickness : state.glazeThickness) + ' · ') + 'Fe ' + Number(O.fe || G.fe).toFixed(2) + '%';
      if (craftOn('loutai')) {
        var lp = Math.round((O.glazeCoverage != null ? O.glazeCoverage : 1) * 100);
        glazeRow = (state.glazeMaskUsed ? '露胎（已上釉 ' + lp + '% / 留白 ' + (100 - lp) + '%）' : '整瓶釉 · 圈足露胎') + ' · ' + glazeRow;
      }
      if (craftOn('duoci')) {
        var effLayers = state.glazeLayers.length ? state.glazeLayers : effectiveGlazeLayers();
        var mixTxt = '';
        for (var li = 0; li < effLayers.length && li < DUOCI_NAMES.length; li++) {
          var lg = GLAZES[effLayers[li].type] || GLAZES.fenqing;
          if (li) mixTxt += ' / ';
          mixTxt += DUOCI_NAMES[li] + ' ' + lg.name;
        }
        glazeRow = '多次施釉 3 浸 3 烧（素烧 500/550/600℃，成釉 ' + DUOCI_TOTAL_MM.toFixed(1) + ' mm）· 层色：' + mixTxt + ' · 混成 Fe ' + Number(O.fe || G.fe).toFixed(2) + '%';
      }
      if (craftOn('sushao') && state.sushaoDone) glazeRow = '施釉前素烧 600℃ + ' + glazeRow;
      var rows = [
        ['釉相', O.colorName + ' · ' + O.family],
        ['等级', O.grade + ' · ' + O.score + ' 分 · 玉质' + jadeLabel(O.jade) + (O.bareRatio > 0.01 ? ' · 留白 ' + Math.round(O.bareRatio * 100) + '%' : '')],
        ['器形', shapeName() + ' · 高 ' + (state.height * CM_PER_UNIT).toFixed(1) + ' cm'],
        ['腹径', (maxRad() * 2 * CM_PER_UNIT).toFixed(1) + ' cm'],
        ['装饰', carveSummary()],
        ['釉层', glazeRow],
        ['窑火', O.temp + '°C · ' + O.atmosphere + ' · 保温 ' + O.soak.toFixed(1) + ' h'],
        ['冷却', O.coolingText + ' · ' + O.crackleType + (O.crackle > 0.04 ? ' ' + Math.round(O.crackle * 100) + '%' : '')],
        ['铜币', coinText],
        ['图鉴', '已收入 · 共 ' + state.atlas.length + ' 件']
      ];
      rows.forEach(function(r) {
        var dt = document.createElement('dt'); dt.textContent = r[0];
        var dd = document.createElement('dd'); dd.textContent = r[1];
        statsEl.appendChild(dt); statsEl.appendChild(dd);
      });
    } else {
      statsEl.hidden = true;
    }
  }
  function syncStageDecor() {
    var s = state.stage;
    var key = STEPS[s].key;
    stageEl.dataset.stage = key;
    hudLeft.textContent = (state.mode === 'experiment' ? '窑火实验 · ' : state.mode === 'decor' ? '装饰工坊 · ' : '') + STEPS[s].hud;
    var dotRowOn = (s === 1 && craftOn('diancai') && state.carveTool === 'dot');
    var dusuRowOn = (s === 0 && craftOn('dusu'));
    var appliqueRowOn = (s === 1 && craftOn('tiehua') && state.carveTool === 'applique');
    toolRows.forEach(function(row) {
      row.hidden = row.dataset.tools !== key
        || (row === dotColorRow && !dotRowOn)
        || (row === dusuRow && !dusuRowOn)
        || (row === appliqueRow && !appliqueRowOn);
    });
    syncDusuUI();
    var interactive = (s === 0 || s === 1 || s === 4);
    stageEl.dataset.interactive = interactive ? 'true' : 'false';
    if (s === 0 && !state.modified) {
      stageTip.hidden = false;
      stageTip.textContent = craftOn('dusu')
        ? '按住泥条可上下拖动；滑杆也能调位置 · 按住瓶身左右/上下拖可改器形'
        : '按住瓶身左右拖动 · 上下拖动';
    } else if (s === 0 && craftOn('dusu')) {
      stageTip.hidden = false; stageTip.textContent = '按住泥条上下拖动可调位置 · 也可用上方滑杆';
    } else if (s === 1 && state.carveTool === 'free') {
      stageTip.hidden = false; stageTip.textContent = '按住瓶身拖动，刻出线条';
    } else if (s === 1 && state.carveTool === 'dot') {
      stageTip.hidden = false; stageTip.textContent = '选好铁料，轻点瓶身点彩 · 最多 ' + dotLimit() + ' 点';
    } else if (s === 1 && state.carveTool === 'applique' && state.appliqueStep < 3) {
      stageTip.hidden = false; stageTip.textContent = '贴花三步：压印泥片 → 修边压实 → 贴合瓶腹';
    } else if (s === 2 && customGlazeActive() && state.glazeLevel >= 0.88 && !dipHold && !dipAuto && !dipTouch) {
      stageTip.hidden = false;
      stageTip.textContent = '整瓶已浸釉：在瓶身拖动擦釉留白 · 留白处烧成露胎';
    } else if (s === 2 && customGlazeActive() && !dipHold && !dipAuto && (!state.glazeMaskUsed || state.glazeCoverage < GLAZE_CUSTOM_MIN)) {
      stageTip.hidden = false;
      stageTip.textContent = state.glazeMaskUsed
        ? '继续圈涂，直到已上釉至少 ' + Math.round(GLAZE_CUSTOM_MIN * 100) + '%'
        : '在瓶身画一圈，圈内上釉，留白露胎';
    } else if (s === 2 && !customGlazeActive() && !duociBisquePending() && !sushaoPrePending() && !glazeReady() && !dipHold && !dipAuto && !dipTouch) {
      stageTip.hidden = false;
      stageTip.textContent = craftOn('duoci')
        ? '按住「浸釉」把本遍浸满全瓶 · 每遍自成一色，素烧后再施下一遍'
        : '按住「浸釉」或按住瓶身，釉线自瓶口向下流';
    } else {
      stageTip.hidden = true;
    }
  }
  function syncUI() {
    var floor = startStageForMode();
    stepBtns.forEach(function(btn, i) {
      var locked = i < floor || i > state.maxStage || (i === 4 && !state.fire.done);
      btn.disabled = locked;
      var cur = i === state.stage;
      var done = (i < state.stage) || (i === 3 && state.fire.done && state.stage === 4);
      btn.classList.toggle('is-current', cur);
      btn.classList.toggle('is-done', done && !cur);
      if (cur) btn.setAttribute('aria-current', 'step'); else btn.removeAttribute('aria-current');
      var st = btn.querySelector('.status');
      st.textContent = cur ? '正在' : (done ? '已成' : '');
    });
    syncStageDecor();
    syncPrimary();
    syncNote();
    syncChips();
  }
  function syncAll() {
    syncWorkshopUI();
    syncUI();
    syncFireControls();
    syncAtlasBadge();
    hudRight.classList.remove('hot');
    lastHud = 0;
  }

  /* ---------- 布局 ---------- */
  var W = 0, H = 0, cx = 0, floorY = 0, S = 200, DPR = 1;
  var perfMode = false;
  try {
    perfMode = window.innerWidth <= 900 || !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  } catch (err) { perfMode = window.innerWidth <= 900; }
  var canvasVisible = true, lastPaint = 0, scrollPauseUntil = 0;
  window.__qingciPerf = { mode: perfMode ? 'mobile' : 'desktop', painted: 0, dpr: 1 };
  function resize() {
    if (!ctx) return;
    var rect = stageEl.getBoundingClientRect();
    W = Math.max(260, Math.round(rect.width));
    H = Math.max(300, Math.round(rect.height));
    // 手机端 1.25x 已足够清晰，可把每帧填充像素降约四成，保交互流畅
    DPR = Math.min(window.devicePixelRatio || 1, perfMode ? 1.25 : 1.6);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cx = W / 2;
    floorY = H * 0.68;
    S = Math.min(W / 1.95, H / 2.35);
    window.__qingciPerf.dpr = DPR;
    lastPaint = 0;
  }
  if (window.ResizeObserver) {
    new ResizeObserver(function() { resize(); }).observe(stageEl);
  } else {
    window.addEventListener('resize', resize);
  }
  resize();
  // 画布滚出视口时停画；手指滚动期间暂缓重绘，避免每帧几千个面片和滚动抢主线程
  if (window.IntersectionObserver && canvas) {
    try {
      new IntersectionObserver(function(entries) {
        if (entries && entries.length) canvasVisible = !!entries[0].isIntersecting;
      }, { threshold: 0.01, rootMargin: '100px' }).observe(canvas);
    } catch (err) {}
  }
  window.addEventListener('scroll', function() {
    scrollPauseUntil = performance.now() + 140;
  }, { passive: true });

  /* ---------- 拾取 ---------- */
  function pickSurface(px, py, hintJ) {
    var best = null;
    var jFrom = 0, jTo = NR;
    if (hintJ != null) {
      jFrom = Math.max(0, Math.floor(hintJ) - 4);
      jTo = Math.min(NR, Math.ceil(hintJ) + 4);
    }
    for (var j = jFrom; j <= jTo; j++) {
      var rpx = state.rad[j] * S;
      if (rpx < 6) continue;
      var dx = px - cx;
      if (Math.abs(dx) > rpx) continue;
      var sinA = dx / rpx;
      var cosA = Math.sqrt(Math.max(0, 1 - sinA * sinA));
      var yRing = floorY - (j / NR * state.height) * S + rpx * cosA * K;
      var d = Math.abs(yRing - py);
      if (!best || d < best.d) best = { j: j, d: d, sinA: sinA };
    }
    if (!best || best.d > 46) return null;
    var a = Math.asin(clamp(best.sinA, -1, 1)); // 正面半圈 [-PI/2, PI/2]
    var i = Math.round((a - state.rot) / TAU * NS);
    i = ((i % NS) + NS) % NS;
    return { j: best.j, i: i, a: a };
  }

  /* ---------- 屏蔽手机长按原生选择/菜单，让长按只用于浸釉 ---------- */
  function blockNativeGesture(e) {
    var tag = e.target && e.target.tagName ? e.target.tagName : '';
    if (e.type === 'selectstart' && (tag === 'INPUT' || tag === 'TEXTAREA')) return;
    if (e.cancelable) e.preventDefault();
  }
  document.addEventListener('contextmenu', blockNativeGesture, { passive: false });
  document.addEventListener('selectstart', blockNativeGesture, { passive: false });
  document.addEventListener('dragstart', blockNativeGesture, { passive: false });
  function blockTouchDefault(e) {
    if (!e.cancelable) return;
    var tag = e.target && e.target.tagName ? e.target.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    e.preventDefault();
  }
  [stageEl, canvas, dipBtn].forEach(function(el) {
    if (!el) return;
    el.addEventListener('touchstart', blockTouchDefault, { passive: false });
    el.addEventListener('touchmove', blockTouchDefault, { passive: false });
  });

  /* ---------- 按键按压反馈：压缩与回弹只作用在控件上 ---------- */
  function bindPressFeedback() {
    var sel = '.btn,.chip,.dip-btn,.atlas-open,.workshop-open,.step-btn,.mode-card,.craft-action,.atlas-cat-btn,.atlas-close,.atlas-more,.atlas-clear,.kiln-relight,.atlas-chip,.species-card,.dot-swatch';
    var pressed = null;
    function clear() {
      if (pressed) { pressed.classList.remove('is-pressing'); pressed = null; }
    }
    function pick(target) {
      if (!target || !target.closest) return null;
      var el = target.closest(sel);
      if (!el || el.disabled) return null;
      return el;
    }
    document.addEventListener('pointerdown', function(e) {
      var el = pick(e.target);
      if (!el) return;
      clear();
      pressed = el;
      el.classList.add('is-pressing');
    }, true);
    document.addEventListener('pointerup', clear, true);
    document.addEventListener('pointercancel', clear, true);
    document.addEventListener('keydown', function(e) {
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
      var el = pick(e.target);
      if (!el) return;
      clear();
      pressed = el;
      el.classList.add('is-pressing');
    }, true);
    document.addEventListener('keyup', clear, true);
    window.addEventListener('blur', clear);
  }

  /* ---------- 指针交互 ---------- */
  var dipHold = false, dipAuto = false, dipTouch = false, dipDownAt = 0;
  var keyboardDip = false;
  function beginDipHold() {
    if (state.stage !== 2) return;
    if (duociBisquePending() || sushaoPrePending()) return;
    // v1.4：整瓶浸釉不再清掉手绘露胎，浸后再在瓶身擦釉留白即可。
    state.drag = null;
    dipHold = true; dipAuto = false; dipTouch = false; dipDownAt = performance.now();
    dipBtn.classList.add('holding');
  }

  function evPos(e) {
    var r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function pushRadius(j0, delta) {
    if (Math.abs(delta) < 1e-5) return;
    for (var k = 0; k <= NR; k++) {
      var d = Math.abs(k - j0);
      if (d > 8) continue;
      var w = Math.cos(d / 8 * Math.PI / 2);
      var lo = (k <= 1) ? 0.24 : 0.055;
      var hi = (k <= 1) ? 0.42 : 0.58;
      state.rad[k] = clamp(state.rad[k] + delta * w, lo, hi);
    }
    state.modified = true;
  }
  canvas.addEventListener('pointerdown', function(e) {
    if (!ctx) return;
    var p = evPos(e);
    var s = state.stage;
    if (s === 0) {
      var hit = pickSurface(p.x, p.y);
      if (!hit) return;
      if (craftOn('dusu') && state.dusuTemplate === 'bands') {
        var tHit = hit.j / NR;
        var db0 = Math.abs(tHit - state.dusuBands[0]), db1 = Math.abs(tHit - state.dusuBands[1]);
        if (Math.min(db0, db1) <= 0.072) {
          state.drag = { mode: 'dusuBand', index: db0 <= db1 ? 0 : 1, x: p.x, y: p.y };
          state.hover = { j: hit.j, x: p.x, y: p.y };
          stageEl.classList.add('is-dragging');
          try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
          e.preventDefault();
          return;
        }
      }
      state.drag = { mode: 'shape', j: hit.j, x: p.x, y: p.y };
      state.hover = { j: hit.j, x: p.x, y: p.y };
      stageEl.classList.add('is-dragging');
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    } else if (s === 1) {
      if (state.carveTool === 'dot' && craftOn('diancai')) {
        var hd = carvePick(p.x, p.y);
        if (!hd) return;
        if (state.dots.length >= dotLimit()) {
          syncPrimary();
          return;
        }
        var pigKey = state.dotLegacy || !DOT_PIGMENTS[state.dotPigment] ? null : state.dotPigment;
        var pig = pigKey ? DOT_PIGMENTS[pigKey] : null;
        state.dots.push({
          t: hd.t, u: hd.u,
          pigment: pigKey || 'legacy',
          iron: pig ? pig.iron : 0.12,
          layer: state.dotLayer || 'over',
          color: state.dotColor || '#8c4a27',
          colorLegacy: !pigKey
        });
        draw(performance.now());
        syncPrimary();
        e.preventDefault();
        return;
      }
      if (state.carveTool !== 'free') return;
      var h2 = carvePick(p.x, p.y);
      if (!h2) return;
      if (!startFreeStroke(p.x, p.y)) return;
      state.drag = { mode: 'carve', x: p.x, y: p.y };
      state.pointer = { x: p.x, y: p.y };
      state.hover = { j: Math.round(h2.t * NR), x: p.x, y: p.y };
      stageEl.classList.add('is-dragging');
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    } else if (s === 2) {
      if (customGlazeActive() && !(craftOn('duoci') && state.glazeLevel < 0.995)) {
        // 露胎启用时：未满釉先用柳叶笔圈涂上釉；整瓶浸釉后改为拖动擦釉留白。
        // 多次施釉 + 露胎：三遍都先整瓶浸满，第三遍完成后再擦釉留白。
        if (dipHold || dipAuto || dipTouch) return;
        if (!pickSurface(p.x, p.y)) return;
        if (state.glazeLevel >= 0.88) {
          ensureFullGlazeMask();
          state.glazeMaskTouched = true;
          paintGlazeDab(p.x, p.y, Math.max(14, S * 0.13), 0);
          state.drag = { mode: 'glazeErase' };
          state.pointer = { x: p.x, y: p.y };
          stageEl.classList.add('is-dragging');
          try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
          syncStageDecor(); syncPrimary(); lastHud = 0;
          e.preventDefault();
          return;
        }
        state.glazeLasso = { pts: [{ x: p.x, y: p.y }] };
        state.drag = { mode: 'glazeLasso' };
        state.pointer = { x: p.x, y: p.y };
        stageEl.classList.add('is-dragging');
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        e.preventDefault();
        return;
      }
      // 施釉：按住瓶身，釉线自瓶口向下流淌；松开手停住，瓶身保持刚性
      if (!pickSurface(p.x, p.y)) return;
      if (duociBisquePending()) return;
      dipHold = false;
      dipAuto = false;
      dipTouch = true;
      dipBtn.classList.remove('holding');
      stageEl.classList.add('is-dragging');
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      syncStageDecor();
      syncPrimary();
      lastHud = 0;
      e.preventDefault();
    } else if (s === 4) {
      state.drag = { mode: 'spin', x: p.x };
      stageEl.classList.add('is-dragging');
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    }
  });

  canvas.addEventListener('pointermove', function(e) {
    if (!ctx) return;
    var p = evPos(e);
    if (!state.drag) {
      if (state.stage === 0 || (state.stage === 1 && state.carveTool === 'free') || (state.stage === 2 && customGlazeActive())) {
        var h = pickSurface(p.x, p.y);
        state.hover = h ? { j: h.j, x: p.x, y: p.y } : null;
        state.pointer = h ? { x: p.x, y: p.y } : null;
        state.hoverCanvas = true;
      }
      return;
    }
    var d = state.drag;
    if (d.mode === 'glazeLasso') {
      if (state.glazeLasso) {
        var lp = state.glazeLasso.pts;
        var last = lp[lp.length - 1];
        if (Math.hypot(p.x - last.x, p.y - last.y) >= 2.5 && lp.length < 260) {
          lp.push({ x: p.x, y: p.y });
        }
      }
      state.pointer = { x: p.x, y: p.y };
      e.preventDefault();
      return;
    }
    if (d.mode === 'glazeErase') {
      ensureFullGlazeMask();
      state.glazeMaskTouched = true;
      paintGlazeDab(p.x, p.y, Math.max(14, S * 0.13), 0);
      state.pointer = { x: p.x, y: p.y };
      lastHud = 0;
      e.preventDefault();
      return;
    }
    if (d.mode === 'dusuBand') {
      var hb = pickSurface(p.x, p.y, state.dusuBands[d.index] * NR);
      if (hb) setDusuBand(d.index, hb.j / NR);
      state.hover = hb ? { j: hb.j, x: p.x, y: p.y } : null;
      state.pointer = { x: p.x, y: p.y };
      d.x = p.x; d.y = p.y;
    } else if (d.mode === 'shape') {
      var dx = p.x - d.x, dy = p.y - d.y;
      if (dx !== 0) {
        pushRadius(d.j, dx * 0.0021);
        state.activePreset = null;
      }
      if (dy !== 0) {
        state.height = clamp(state.height - dy * 0.0026, 0.62, 1.42);
      }
      d.x = p.x; d.y = p.y;
      state.hover = { j: d.j, x: p.x, y: p.y };
      state.modified = true;
    } else if (d.mode === 'carve') {
      extendFreeStroke(d.x, d.y, p.x, p.y);
      d.x = p.x; d.y = p.y;
      state.pointer = { x: p.x, y: p.y };
      var hc = pickSurface(p.x, p.y);
      if (hc) state.hover = { j: hc.j, x: p.x, y: p.y };
    } else if (d.mode === 'spin') {
      state.rot += (p.x - d.x) * 0.011;
      d.x = p.x;
    }
    e.preventDefault();
  });

  function endDrag(e) {
    if (!state.drag) return;
    var wasLasso = state.drag.mode === 'glazeLasso';
    var wasErase = state.drag.mode === 'glazeErase';
    state.drag = null;
    state.activeStroke = null;
    if (wasLasso) finishGlazeLasso();
    if (wasErase) {
      finishGlazeMask();
      syncStageDecor(); syncPrimary(); syncChips(); syncFireControls(); lastHud = 0;
    }
    stageEl.classList.remove('is-dragging');
    try { if (e && e.pointerId != null && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId); } catch (err) {}
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  function endCanvasPress() {
    if (!dipTouch) return;
    dipTouch = false;
    if (!state.drag) stageEl.classList.remove('is-dragging');
    if (state.stage === 2) {
      syncStageDecor();
      syncPrimary();
      lastHud = 0;
    }
  }
  canvas.addEventListener('pointerup', endCanvasPress);
  canvas.addEventListener('pointercancel', endCanvasPress);
  canvas.addEventListener('pointerleave', function() {
    if (!state.drag) {
      state.hover = null;
      state.pointer = null;
      state.hoverCanvas = false;
    }
  });

  /* ---------- 浸釉按钮 ---------- */
  dipBtn.addEventListener('pointerdown', function(e) {
    if (state.stage !== 2) return;
    keyboardDip = false;
    beginDipHold();
    try { dipBtn.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  });
  function endDip() {
    if (!dipHold) return;
    dipHold = false;
    keyboardDip = false;
    dipBtn.classList.remove('holding');
    if (performance.now() - dipDownAt < 260) dipAuto = true;
  }
  dipBtn.addEventListener('pointerup', endDip);
  dipBtn.addEventListener('pointercancel', endDip);
  dipBtn.addEventListener('click', function(e) {
    // 键盘（空格/回车）触发 click 时 detail 为 0：切换自动浸釉
    if (e.detail === 0 && state.stage === 2) dipAuto = !dipAuto;
  });
  if (brushClear) brushClear.addEventListener('click', function() {
    if (state.stage !== 2 || !customGlazeActive()) return;
    // 只清除留白遮罩：未浸满时回到空白手绘；已整瓶浸釉时恢复满釉。
    resetCustomGlaze();
    state.pointer = null;
    syncStageDecor();
    syncPrimary();
    syncChips();
    syncFireControls();
    lastHud = 0;
  });

  /* ---------- 按钮绑定 ---------- */
  stepBtns.forEach(function(btn) {
    btn.addEventListener('click', function() { jumpTo(parseInt(btn.dataset.step, 10)); });
  });
  presetBtns.forEach(function(btn) {
    btn.addEventListener('click', function() {
      if (state.stage !== 0) return;
      applyPreset(btn.dataset.preset, true);
    });
  });
  carveBtns.forEach(function(btn) {
    btn.addEventListener('click', function() {
      if (state.stage !== 1) return;
      var c = btn.dataset.carve;
      if (c === 'clear') {
        state.strokes = [];
        state.activeStroke = null;
        carveCells.fill(0);
        state.carveFlags = { lotus: false, line: false, free: false, print: false, applique: false };
        state.dots = [];
        state.appliques = [];
        syncStageDecor();
        syncPrimary();
        syncChips();
        lastHud = 0;
        return;
      }
      state.carveTool = c;
      if (c === 'lotus' && !state.carveFlags.lotus) { state.carveFlags.lotus = true; stampLotus(); }
      else if (c === 'line' && !state.carveFlags.line) { state.carveFlags.line = true; stampLines(); }
      else if (c === 'print' && craftOn('yinhua') && !state.carveFlags.print) { state.carveFlags.print = true; stampPrint(); }
      else if (c === 'applique' && craftOn('tiehua')) {
        // 三步微流程从第 1 步重新开始：压印泥片 → 修边压实 → 贴合瓶腹。
        state.appliqueStep = 0;
      }
      state.activeStroke = null;
      syncStageDecor();
      syncPrimary();
      syncChips();
      lastHud = 0;
    });
  });
  appliqueStyleBtns.forEach(function(btn) {
    btn.addEventListener('click', function() {
      if (state.stage !== 1 || !craftOn('tiehua')) return;
      var st = btn.dataset.appliqueStyle;
      if (st !== 'rosette' && st !== 'lotus' && st !== 'chrysanthemum') return;
      state.appliqueStyle = st;
      for (var ai = 0; ai < state.appliques.length; ai++) state.appliques[ai].style = st;
      syncChips();
      draw(performance.now());
      lastHud = 0;
    });
  });
  appliqueColorBtns.forEach(function(btn) {
    btn.addEventListener('click', function() {
      if (state.stage !== 1 || !craftOn('tiehua')) return;
      var co = normalizeAppliqueColor(btn.dataset.appliqueColor);
      state.appliqueColor = co;
      for (var ai = 0; ai < state.appliques.length; ai++) state.appliques[ai].color = co;
      syncChips();
      draw(performance.now());
      lastHud = 0;
    });
  });
  appliqueStepBtns.forEach(function(btn) {
    btn.addEventListener('click', function() {
      if (state.stage !== 1 || !craftOn('tiehua')) return;
      var n = parseInt(btn.dataset.appliqueStep, 10);
      if (n !== state.appliqueStep + 1) return;
      state.appliqueStep = n;
      if (n === 3) {
        state.carveFlags.applique = true;
        stampApplique();
      }
      syncChips();
      syncPrimary();
      draw(performance.now());
      lastHud = 0;
    });
  });
  function setDusuBand(index, value) {
    var v = clamp(value, 0.16, 0.86);
    var other = 1 - index;
    if (index === 0) v = Math.min(v, state.dusuBands[1] - 0.08);
    else v = Math.max(v, state.dusuBands[0] + 0.08);
    v = clamp(v, 0.16, 0.86);
    state.dusuBands[index] = Math.round(v * 100) / 100;
    if (index === 0) state.dusuBands[0] = Math.min(state.dusuBands[0], state.dusuBands[1] - 0.08);
    else state.dusuBands[1] = Math.max(state.dusuBands[1], state.dusuBands[0] + 0.08);
    state.dusuItems = [{ type: 'band', t: state.dusuBands[0] }, { type: 'band', t: state.dusuBands[1] }];
    syncDusuUI();
    draw(performance.now());
    lastHud = 0;
  }
  if (dusuBand0) dusuBand0.addEventListener('input', function() {
    if (state.stage !== 0) return;
    setDusuBand(0, parseInt(dusuBand0.value, 10) / 100);
  });
  if (dusuBand1) dusuBand1.addEventListener('input', function() {
    if (state.stage !== 0) return;
    setDusuBand(1, parseInt(dusuBand1.value, 10) / 100);
  });
  dotSwatches.forEach(function(sw) {
    sw.addEventListener('click', function() {
      if (state.stage !== 1) return;
      setDotColor(sw.dataset.dotColor);
    });
  });
  dotPigmentBtns.forEach(function(btn) {
    btn.addEventListener('click', function() {
      if (state.stage !== 1) return;
      setDotPigment(btn.dataset.dotPigment);
    });
  });
  dotLayerBtns.forEach(function(btn) {
    btn.addEventListener('click', function() {
      if (state.stage !== 1) return;
      var ly = btn.dataset.dotLayer;
      if (ly !== 'over' && ly !== 'under') return;
      state.dotLayer = ly;
      syncDotColorUI();
      draw(performance.now());
      lastHud = 0;
    });
  });
  dusuTemplateBtns.forEach(function(btn) {
    btn.addEventListener('click', function() {
      if (state.stage !== 0) return;
      var tp = btn.dataset.dusuTemplate;
      if (tp !== 'bands' && tp !== 'ear') return;
      state.dusuTemplate = tp;
      state.dusuItems = tp === 'ear'
        ? [{ type: 'ear', u: 0.25 }, { type: 'ear', u: 0.75 }]
        : [{ type: 'band', t: state.dusuBands[0] }, { type: 'band', t: state.dusuBands[1] }];
      syncDusuUI();
      syncPrimary();
      draw(performance.now());
      lastHud = 0;
    });
  });
  if (dotColorInput) dotColorInput.addEventListener('input', function() {
    setDotColor(dotColorInput.value);
  });
  if (dotColorHex) {
    dotColorHex.addEventListener('input', function() {
      var norm = normalizeHex(dotColorHex.value);
      if (norm) {
        state.dotColor = norm;
        syncDotColorUI();
      }
    });
    dotColorHex.addEventListener('blur', function() {
      dotColorHex.value = (state.dotColor || '#8c4a27').toUpperCase();
    });
    dotColorHex.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') dotColorHex.blur();
    });
  }
  glazeBtns.forEach(function(btn) {
    btn.addEventListener('click', function() {
      if (state.stage !== 2) return;
      var id = btn.dataset.glaze;
      if (state.glazeType !== id) {
        if (craftOn('duoci')) {
          // 多次施釉：换色只从当前/下一遍起生效，已完成釉层保留各自的釉色。
          ensureDuociPassGlazes();
          var idx = Math.min(DUOCI_NAMES.length - 1, state.glazeRounds);
          state.duociPassGlazes[idx] = id;
          for (var k = idx + 1; k < DUOCI_NAMES.length; k++) state.duociPassGlazes[k] = id;
          state.glazeType = id;
        } else {
          state.glazeType = id;
          applyGlazeDefaults(id);
        }
      }
      syncChips();
      syncFireControls();
      lastHud = 0;
    });
  });
  thickBtns.forEach(function(btn) {
    btn.addEventListener('click', function() {
      if (state.stage !== 2 || craftOn('duoci')) return;
      var mm = parseFloat(btn.dataset.thick);
      if (state.glazeThickness !== mm) {
        state.glazeThickness = mm;
        syncChips();
        syncFireControls();
        lastHud = 0;
      }
    });
  });
  function onFireInput() {
    if (state.stage !== 3 || state.fire.active || state.fire.done) return;
    state.firing.temp = parseInt(tempRange.value, 10);
    state.firing.reduction = parseInt(redRange.value, 10);
    state.firing.soak = parseFloat(soakRange.value);
    state.firing.cooling = parseInt(coolRange.value, 10);
    syncFireControls();
    lastHud = 0;
  }
  tempRange.addEventListener('input', onFireInput);
  redRange.addEventListener('input', onFireInput);
  soakRange.addEventListener('input', onFireInput);
  coolRange.addEventListener('input', onFireInput);
  kilnRelight.addEventListener('click', function() {
    if (state.stage !== 3 || state.fire.active) return;
    resetFire();
    syncAll();
  });
  atlasOpen.addEventListener('click', openAtlas);
  atlasModal.addEventListener('click', function(e) {
    if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-atlas-close')) closeAtlas();
  });
  if (atlasSearch) atlasSearch.addEventListener('input', function() {
    state.atlasSearch = atlasSearch.value || '';
    state.atlasLimit = ATLAS_PAGE;
    if (!atlasModal.hidden) renderAtlas();
  });
  if (atlasMore) atlasMore.addEventListener('click', function() {
    state.atlasLimit += ATLAS_PAGE;
    renderAtlas();
  });
  if (atlasClear) atlasClear.addEventListener('click', function() {
    state.atlasCategory = 'all';
    state.atlasFilter = null;
    state.atlasSearch = '';
    state.atlasLimit = ATLAS_PAGE;
    if (atlasSearch) atlasSearch.value = '';
    renderAtlas();
  });
  if (recordsOpen) recordsOpen.addEventListener('click', function() { openRecords(); });
  if (atlasToRecords) atlasToRecords.addEventListener('click', function() { openRecords(); });
  if (recordsToAtlas) recordsToAtlas.addEventListener('click', function() { openAtlas(); });
  window.addEventListener('popstate', function(e) {
    qcBackPending = false;
    var st = e.state || null;
    if (st && st.qcView === 'atlas') {
      if (recordsModal && !recordsModal.hidden) qcHideRecordsOnly();
      if (workshopModal && !workshopModal.hidden) closeWorkshop();
      openAtlas({ fromPop: true, snapshot: st.qcAtlas });
    } else if (st && st.qcView === 'records') {
      if (atlasModal && !atlasModal.hidden) qcHideAtlasOnly();
      if (workshopModal && !workshopModal.hidden) closeWorkshop();
      openRecords(undefined, undefined, { fromPop: true, snapshot: st.qcRecords });
    } else {
      qcHideAtlasOnly();
      if (recordsModal && !recordsModal.hidden) qcHideRecordsOnly();
    }
    qcSyncNavUi();
  });
  if (recordsClose) recordsClose.addEventListener('click', closeRecords);
  if (recordsExpand) recordsExpand.addEventListener('click', function() { expandRecords(false); });
  if (recordsSearch) recordsSearch.addEventListener('input', function() {
    state.recordsSearch = recordsSearch.value || '';
    state.recordsLimit = ATLAS_PAGE;
    clearRecordsSelection();
    if (recordsModal && !recordsModal.hidden) renderRecords();
  });
  if (recordsMore) recordsMore.addEventListener('click', function() {
    state.recordsLimit += ATLAS_PAGE;
    renderRecords();
  });
  if (recordsClear) recordsClear.addEventListener('click', function() {
    state.recordsCategory = 'all';
    state.recordsFilter = null;
    state.recordsSearch = '';
    state.recordsLimit = ATLAS_PAGE;
    clearRecordsSelection();
    if (recordsSearch) recordsSearch.value = '';
    renderRecords();
  });
  if (recordsSelectToggle) recordsSelectToggle.addEventListener('click', function() {
    recordsSelecting = !recordsSelecting;
    clearRecordsSelection();
    renderRecords();
  });
  if (recordsSelectDone) recordsSelectDone.addEventListener('click', exitRecordsSelecting);
  if (recordsSelectAll) recordsSelectAll.addEventListener('click', function() {
    if (!recordsSelecting) return;
    var list = recordsFilteredList();
    var allOn = list.length > 0 && list.every(function(e) { return !!recordsSelected[recordEntryKey(e)]; });
    if (allOn) clearRecordsSelection();
    else list.forEach(function(e) { var key = recordEntryKey(e); if (key) recordsSelected[key] = true; });
    renderRecords();
  });
  if (recordsDiscardBtn) recordsDiscardBtn.addEventListener('click', discardSelectedRecords);
  if (confirmOk) confirmOk.addEventListener('click', function() {
    var fn = confirmAction;
    closeConfirm();
    if (fn) fn();
  });
  if (confirmCancel) confirmCancel.addEventListener('click', function() {
    var fn = confirmCancelAction;
    closeConfirm();
    if (fn) fn();
  });
  if (confirmModal) confirmModal.addEventListener('click', function(e) {
    if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-confirm-cancel')) {
      var fn = confirmCancelAction;
      closeConfirm();
      if (fn) fn();
    }
  });
  if (workshopOpen) workshopOpen.addEventListener('click', openWorkshop);
  if (craftTags) {
    craftTags.addEventListener('click', function(e) {
      var t = e.target;
      while (t && t !== craftTags) {
        if (t.getAttribute && t.getAttribute('data-craft-toggle')) {
          toggleCraftSelected(t.getAttribute('data-craft-toggle'));
          return;
        }
        t = t.parentNode;
      }
    });
  }
  if (workshopClose) workshopClose.addEventListener('click', closeWorkshop);
  if (workshopModal) {
    workshopModal.addEventListener('click', function(e) {
      if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-workshop-close')) closeWorkshop();
    });
  }
  if (modeGrid) {
    var modeBtns = modeGrid.querySelectorAll('.mode-card');
    Array.prototype.forEach.call(modeBtns, function(btn) {
      btn.addEventListener('click', function() {
        var m = btn.getAttribute('data-mode');
        if (m !== 'classic' && m !== 'experiment' && m !== 'decor') return;
        if (state.mode !== m) {
          state.mode = m;
          saveWorkshop();
          resetAll();
        }
        closeWorkshop();
        scrollStageIntoView();
      });
    });
  }
  if (shortcutOpen) shortcutOpen.addEventListener('click', openShortcut);
  if (shortcutClose) shortcutClose.addEventListener('click', closeShortcut);
  if (shortcutModal) {
    shortcutModal.addEventListener('click', function(e) {
      if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-shortcut-close')) closeShortcut();
    });
  }
  function isTypingTarget(t) {
    if (!t || !t.tagName) return false;
    var tag = t.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
    return !!t.isContentEditable;
  }
  function isButtonTarget(t) {
    if (!t || !t.tagName) return false;
    var tag = t.tagName.toLowerCase();
    return tag === 'button' || tag === 'a';
  }
  function anyModalOpen() {
    return !!(atlasModal && !atlasModal.hidden) || !!(workshopModal && !workshopModal.hidden) || !!(shortcutModal && !shortcutModal.hidden) || !!(recordsModal && !recordsModal.hidden) || !!(confirmModal && !confirmModal.hidden);
  }
  function isSpaceKey(e) {
    return e.key === ' ' || e.key === 'Spacebar' || e.code === 'Space';
  }
  // 中文输入法开启时，字母/数字键的 key 可能为 'Process' 且 keyCode=229；
  // 用物理键位 code 兜底，避免快捷键被输入法吞掉（v1.3.7）。
  function shortcutKey(e) {
    var key = e.key || '';
    var code = e.code || '';
    var kc = e.keyCode || e.which || 0;
    if (key === 'Process' || key === 'Unidentified' || kc === 229 || !key) {
      var letter = /^Key([A-Z])$/.exec(code);
      if (letter) return letter[1].toLowerCase();
      var digit = /^(?:Digit|Numpad)([1-5])$/.exec(code);
      if (digit) return digit[1];
      if (code === 'Slash') return '?';
      if (code === 'Space') return ' ';
      if (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'Escape') return code;
    }
    return key;
  }
  // 鼠标/触摸点选釉色、厚薄或按钮后主动移除焦点，避免下一次按空格误触发「再次选择」
  document.addEventListener('click', function(e) {
    if (!e.detail) return;
    var t = e.target;
    while (t && t !== document) {
      if (t.tagName && (t.tagName.toLowerCase() === 'button' || t.tagName.toLowerCase() === 'a')) {
        try { t.blur(); } catch (err) {}
        break;
      }
      t = t.parentNode;
    }
  });
  document.addEventListener('keydown', function(e) {
    var key = shortcutKey(e);
    var lower = key.length === 1 ? key.toLowerCase() : key;
    if (key === 'Escape' || key === 'Esc' || e.keyCode === 27 || e.code === 'Escape') {
      if (confirmModal && !confirmModal.hidden) {
        var cf = confirmCancelAction;
        closeConfirm();
        if (cf) cf();
        e.preventDefault();
        return;
      }
      if (shortcutModal && !shortcutModal.hidden) { closeShortcut(); e.preventDefault(); return; }
      if (recordsModal && !recordsModal.hidden) { closeRecords(); e.preventDefault(); return; }
      if (atlasModal && !atlasModal.hidden) { closeAtlas(); e.preventDefault(); return; }
      if (workshopModal && !workshopModal.hidden) { closeWorkshop(); e.preventDefault(); return; }
      return;
    }
    if (isTypingTarget(e.target)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (key === '?' || key === '？' || key === 'F1') {
      e.preventDefault();
      if (shortcutModal && !shortcutModal.hidden) closeShortcut(); else openShortcut();
      return;
    }
    if (shortcutModal && !shortcutModal.hidden) return;
    if (recordsModal && !recordsModal.hidden) return;
    if (lower === 'a') {
      e.preventDefault();
      if (atlasModal && !atlasModal.hidden) closeAtlas(); else openAtlas();
      return;
    }
    if (lower === 'w') {
      e.preventDefault();
      if (workshopModal && !workshopModal.hidden) closeWorkshop(); else openWorkshop();
      return;
    }
    if (anyModalOpen()) return;
    if (isSpaceKey(e)) {
      if (state.stage !== 2) return;
      if (isButtonTarget(e.target) && e.target !== dipBtn) return;
      e.preventDefault();
      if (!keyboardDip && !duociBisquePending()) {
        beginDipHold();
        keyboardDip = true;
        syncStageDecor();
      }
      return;
    }
    if (isButtonTarget(e.target) && key === 'Enter') return;
    if (key >= '1' && key <= '5') {
      var idx = parseInt(key, 10) - 1;
      var sb = stepBtns[idx];
      if (sb && !sb.disabled) { e.preventDefault(); jumpTo(idx); }
      return;
    }
    if (key === 'ArrowRight' || lower === 'n') {
      if (btnNext && !btnNext.disabled) { e.preventDefault(); onNext(); }
      return;
    }
    if (key === 'ArrowLeft' || lower === 'b') {
      if (btnBack && !btnBack.hidden && !btnBack.disabled) { e.preventDefault(); goBack(); }
      return;
    }
    if (lower === 's' && state.stage === 4) {
      e.preventDefault();
      saveImage();
      return;
    }
  });
  document.addEventListener('keyup', function(e) {
    if (!isSpaceKey(e) || !keyboardDip) return;
    e.preventDefault();
    keyboardDip = false;
    dipHold = false;
    dipBtn.classList.remove('holding');
    if (state.stage === 2) {
      syncStageDecor();
      syncPrimary();
      lastHud = 0;
    }
  });
  btnNext.addEventListener('click', onNext);
  btnBack.addEventListener('click', goBack);
  btnSkip.addEventListener('click', skipStep);
  btnSave.addEventListener('click', saveImage);

  /* ---------- 烧制曲线 ---------- */
  function tempAt(p) {
    var peak = state.firing.temp;
    if (p < 0.22) return 20 + 280 * smoothstep(0, 1, p / 0.22);
    if (p < 0.42) return 300 + 500 * smoothstep(0, 1, (p - 0.22) / 0.20);
    if (p < 0.62) return 800 + 300 * smoothstep(0, 1, (p - 0.42) / 0.20);
    if (p < 0.84) return 1100 + Math.max(0, peak - 1100) * smoothstep(0, 1, (p - 0.62) / 0.22);
    if (p < 0.92) return peak + Math.min(6, 6 * Math.sin((p - 0.84) / 0.08 * Math.PI));
    return peak - (peak - 80) * smoothstep(0, 1, (p - 0.92) / 0.08);
  }
  function phaseAt(p) {
    var red = state.firing.reduction;
    var atmo = red < 25 ? '氧化' : (red < 55 ? '弱还原' : '强还原');
    if (craftOn('sushao') && p < 0.10) return '素烧胎体 600℃';
    if (p < 0.22) return '排湿烘干';
    if (p < 0.42) return '氧化分解';
    if (p < 0.62) return '恒温均热';
    if (p < 0.84) return atmo + '升温';
    if (p < 0.92) return '高温保温';
    return '缓冷开窑';
  }
  function fireInfo(now) {
    var f = state.fire;
    var p = f.active ? Math.min(1, (now - f.t0) / FIRE_MS) : (f.done ? 1 : 0);
    var temp, phase, mat, glow;
    if (!f.active && !f.done) {
      temp = 20; phase = '未点火'; mat = 0; glow = 0;
    } else if (f.done) {
      temp = 80; phase = '已开窑'; mat = 1; glow = 0;
    } else {
      temp = tempAt(p); phase = phaseAt(p);
      mat = smoothstep(0.62, 0.9, p);
      glow = smoothstep(0.42, 0.86, p) * (1 - smoothstep(0.9, 0.99, p));
    }
    return { active: f.active, done: f.done, p: p, temp: temp, phase: phase, mat: mat, glow: glow };
  }

  /* ---------- 渲染缓冲 ---------- */
  var VN = (NR + 1) * (NS + 1);
  var pxA = new Float32Array(VN), pyA = new Float32Array(VN);
  var zA = new Float32Array(VN), yA = new Float32Array(VN);
  var nxA = new Float32Array(VN), nyA = new Float32Array(VN), nzA = new Float32Array(VN);
  var qKey = new Float32Array(NR * NS);

  var Lx = -0.55, Ly = 0.62, Lz = 0.56;
  var Vlen = Math.sqrt(1 + K * K);
  var Vy = K / Vlen, Vz = 1 / Vlen;
  var Hlen = Math.sqrt(Math.pow(Lx, 2) + Math.pow(Ly + Vy, 2) + Math.pow(Lz + Vz, 2));
  var Hx = Lx / Hlen, Hy = (Ly + Vy) / Hlen, Hz = (Lz + Vz) / Hlen;

  /* ---------- 主绘制 ---------- */
  function drawGlazeLassoPreview() {
    if (!ctx || state.stage !== 2 || !customGlazeActive()) return;
    var lasso = state.glazeLasso;
    if (lasso && lasso.pts && lasso.pts.length > 1) {
      var pts = lasso.pts;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(169,201,187,0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(207,229,218,0.92)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
    } else if (state.pointer) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(state.pointer.x, state.pointer.y, 10, 0, TAU);
      ctx.strokeStyle = 'rgba(233,239,233,0.72)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(state.pointer.x, state.pointer.y, 2, 0, TAU);
      ctx.fillStyle = 'rgba(233,239,233,0.9)';
      ctx.fill();
      ctx.restore();
    }
  }
  // 点彩：紫金土含铁彩料随釉厚、窑温与气氛发色；釉下被釉层压盖，釉上保留更清晰边缘与高光。
  function derivedDotColor(dot, O, fired) {
    if (dot.pigment === 'legacy' || dot.colorLegacy || !DOT_PIGMENTS[dot.pigment]) {
      return hexToRgb(dot.color || '#8c4a27');
    }
    var pig = DOT_PIGMENTS[dot.pigment] || DOT_PIGMENTS.mid;
    var base = hexToRgb(pig.color);
    var temp = (O && O.temp) || state.firing.temp || 1250;
    var th = (O && O.thickness) || state.glazeThickness || 0.8;
    var red = (O && O.reduction != null) ? O.reduction : state.firing.reduction;
    if (dot.pigment === 'copper') {
      // 少量铜红只在还原、适中火候下偏红，否则发暗灰或褐色。
      if (red >= 55 && temp >= 1220 && temp <= 1290) return mixc(base, [156, 58, 40], 0.42);
      return mixc(base, [78, 64, 52], 0.55);
    }
    // 铁料越浓、釉越厚、火越足，褐斑越深；高温长保温再加一层垂流感。
    var depth = clamp(pig.iron * 4.4 + Math.max(0, th - 0.7) * 0.26 + Math.max(0, temp - 1240) * 0.0022, 0, 1.1);
    var dark = mixc([196, 136, 92], [48, 26, 17], clamp(depth, 0, 1));
    return mixc(base, dark, 0.62);
  }
  function drawColorDots(key, mat, rot, height, O, wetCol, layerFilter) {
    if (!ctx || !craftOn('diancai') || !state.dots.length) return;
    var isClay = (key === 'throw' || key === 'carve');
    var isGlaze = (key === 'glaze');
    var fired = (O && O.final) ? O.final : [158, 196, 178];
    var firedLight = mixc(fired, [236, 242, 237], 0.1);
    var maxRadNow = 0;
    for (var mr = 0; mr <= NR; mr++) if (state.rad[mr] > maxRadNow) maxRadNow = state.rad[mr];
    ctx.save();
    for (var d = 0; d < state.dots.length; d++) {
      var dot = state.dots[d];
      var layer = dot.layer || 'over';
      if (!isClay && layerFilter && layer !== layerFilter) continue;
      if (isClay && layerFilter === 'over') continue;
      var pd = surfaceProject(dot.t, dot.u, rot, height);
      if (!pd) continue;
      var isUnder = layer === 'under';
      var seed = (d + 1) * 17.31 + dot.t * 39.7 + dot.u * 53.1;
      var sA = craftFrac(Math.sin(seed * 1.13) * 43758.5453);
      var sB = craftFrac(Math.sin(seed * 2.71 + 1.7) * 24634.6345);
      var sC = craftFrac(Math.sin(seed * 4.19 + 4.3) * 13758.2341);
      var rr = Math.max(3.4, S * (isUnder ? 0.043 : 0.036) * (0.68 + 0.42 * pd.f));
      var aDot = pd.f;
      var raw = derivedDotColor(dot, O, fired);
      var pigment = isClay ? mixc(raw, [126, 92, 64], 0.12)
        : (isGlaze ? mixc(raw, wetCol, isUnder ? 0.34 : 0.14)
          : mixc(raw, fired, isUnder ? 0.34 : 0.15));
      var tone = isClay ? 0.95 : (isGlaze ? 0.72 : 0.62);
      var pigmentDark = [pigment[0] * tone, pigment[1] * tone, pigment[2] * tone];
      var dotCore = [Math.min(255, pigmentDark[0] + 4), Math.min(255, pigmentDark[1] + 3), Math.min(255, pigmentDark[2] + 2)];
      var dotLo = [dotCore[0] * 0.58, dotCore[1] * 0.55, dotCore[2] * 0.52];
      var dotEdge = [dotLo[0] * 0.84, dotLo[1] * 0.80, dotLo[2] * 0.78];
      var dotHot = isClay ? mixc(dotCore, [92, 56, 36], 0.28) : mixc(dotCore, [34, 22, 15], 0.42);
      var ca = Math.cos(dot.u * TAU + rot);
      var xComp = 0.48 + 0.52 * clamp(ca, 0, 1);
      var alphaBase = (isClay ? 0.68 : (isGlaze ? 0.62 : (isUnder ? 0.66 : 0.90))) * aDot;
      var lit = 0.94 - 0.10 * clamp((pd.x - cx) / Math.max(1, S * maxRadNow), -1, 1);
      function shade(c) { return [c[0] * lit, c[1] * lit, c[2] * lit]; }
      // 1) 外圈泥水晕
      craftSoftSpot(pd.x, pd.y, rr * (isUnder ? 1.72 : 1.36 + 0.20 * sA) * xComp, rr * (isUnder ? 1.56 : 1.24 + 0.18 * sB), 0, dotLo, dotLo, dotEdge, alphaBase * (isUnder ? 0.22 : 0.15), alphaBase * 0.03);
      // 2) 主体：不规则多叶团块
      ctx.save();
      ctx.translate(pd.x, pd.y);
      ctx.scale(Math.max(0.42, xComp), 1);
      var lobes = 7, pts = [];
      for (var li = 0; li < lobes; li++) {
        var ang = li / lobes * TAU + sA * 1.7;
        var wobble = 0.80 + 0.13 * Math.sin(ang * 3 + sB * 6.5) + 0.07 * Math.sin(ang * 5 + sC * 8.0);
        var rad = rr * wobble;
        pts.push([Math.cos(ang) * rad, Math.sin(ang) * rad * (0.88 + 0.14 * sB)]);
      }
      var hg = ctx.createRadialGradient(0, 0, rr * 0.15, 0, 0, rr * 2.0);
      hg.addColorStop(0, craftRgba(shade(dotEdge), alphaBase * 0.22));
      hg.addColorStop(0.55, craftRgba(shade(dotEdge), alphaBase * 0.10));
      hg.addColorStop(1, craftRgba(shade(dotEdge), 0));
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(0, 0, rr * 2.0, 0, TAU); ctx.fill();
      ctx.beginPath();
      var lastP = pts[lobes - 1], firstP = pts[0];
      ctx.moveTo((lastP[0] + firstP[0]) / 2, (lastP[1] + firstP[1]) / 2);
      for (var pi = 0; pi < lobes; pi++) {
        var curP = pts[pi], nextP = pts[(pi + 1) % lobes];
        ctx.quadraticCurveTo(curP[0], curP[1], (curP[0] + nextP[0]) / 2, (curP[1] + nextP[1]) / 2);
      }
      ctx.closePath();
      var g = ctx.createRadialGradient(-rr * 0.16, -rr * 0.20, rr * 0.06, 0, 0, rr * 1.24);
      g.addColorStop(0, craftRgba(shade(dotHot), alphaBase * 0.96));
      g.addColorStop(0.42, craftRgba(shade(dotCore), alphaBase * 0.90));
      g.addColorStop(0.74, craftRgba(shade(dotLo), alphaBase * 0.64));
      g.addColorStop(0.92, craftRgba(shade(dotEdge), alphaBase * 0.22));
      g.addColorStop(1, craftRgba(shade(dotEdge), 0));
      ctx.fillStyle = g;
      ctx.fill();
      // 3) 聚料颗粒
      for (var mi = 0; mi < 5; mi++) {
        var ma = sA * TAU + mi * 1.73 + sB;
        var md = rr * (0.08 + 0.52 * craftFrac(Math.sin(seed * 3.3 + mi * 1.9) * 9876.5));
        var mrx = rr * (0.12 + 0.10 * sB + 0.04 * mi);
        var mry = rr * (0.10 + 0.08 * sA);
        ctx.save();
        ctx.translate(Math.cos(ma) * md, Math.sin(ma) * md * 0.86);
        ctx.rotate(ma * 1.3);
        ctx.beginPath(); ctx.ellipse(0, 0, mrx, mry, 0, 0, TAU);
        var mcol = mi % 2 === 0 ? [dotCore[0] * 0.55, dotCore[1] * 0.52, dotCore[2] * 0.50] : mixc(dotLo, [128, 74, 42], 0.40);
        ctx.fillStyle = craftRgba(mcol, alphaBase * (mi % 2 === 0 ? 0.50 : 0.34));
        ctx.fill();
        ctx.restore();
      }
      // 4) 边缘聚料
      for (var bi = 0; bi < 3; bi++) {
        var ba = sA * TAU + bi * 2.15 + sB;
        var bd = rr * (0.46 + 0.20 * ((bi + sC) % 1));
        craftSoftSpot(Math.cos(ba) * bd, Math.sin(ba) * bd * 0.86, rr * (0.40 + 0.12 * sB), rr * (0.32 + 0.10 * sA), ba, dotCore, dotLo, dotEdge, alphaBase * 0.46, alphaBase * 0.08);
      }
      // 5) 高温厚釉下垂流：釉上更明显，釉下被釉层压住
      if (!isClay && sC > (isUnder ? 0.56 : 0.34)) {
        var dripLen = rr * (0.40 + 0.50 * sB) * (isGlaze ? 0.85 : 1) * (isUnder ? 0.7 : 1);
        craftSoftSpot((sA - 0.5) * rr * 0.50, rr * 0.55 + dripLen * 0.45, rr * (0.34 + 0.08 * sA), dripLen, 0, dotCore, dotLo, dotEdge, alphaBase * 0.26, alphaBase * 0.04);
      }
      // 6) 釉下：在斑点之上罩一层釉色，像沉在釉下；釉上不罩，保留清晰边沿。
      if (!isClay && isUnder) {
        var veil = isGlaze ? wetCol : firedLight;
        ctx.fillStyle = craftRgba(veil, (isGlaze ? 0.16 : 0.19) * aDot);
        ctx.beginPath();
        ctx.ellipse(0, 0, rr * 1.05, rr * 0.95, 0, 0, TAU);
        ctx.fill();
      }
      // 7) 釉上：加一小段贴釉高光，突出褐彩浮在釉表的质感
      if (!isClay && !isUnder) {
        ctx.beginPath();
        ctx.ellipse(-rr * 0.24, -rr * 0.30, rr * 0.22, rr * 0.10, -0.5, 0, TAU);
        ctx.fillStyle = craftRgba([255, 248, 232], 0.22 * aDot);
        ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // 青瓷玉质感：在瓶身轮廓内叠加柔和的棚拍光带、玻璃质高光与底足环境遮蔽，
  // 盖住逐面片平涂留下的横向阶梯，让釉面呈连续、温润的粉青/梅子青光泽。
  function drawJadeSheen(key, mat, height, topCy, sqR, sqY, finishCol) {
    var gl = 0;
    // 原胚保留老版本的颗粒与方向光，不叠加玻光贴层，避免泥料像塑料
    if (key === 'glaze') {
      var cov = glazeVisualCoverage();
      gl = 0.42 * clamp(cov * 1.1, 0, 1);
    }
    else if (key === 'fire' || key === 'finish') gl = 0.2 + 0.8 * mat;
    if (gl < 0.05) return;
    var rad = state.rad;
    var maxR = 0;
    for (var j = 0; j <= NR; j++) if (rad[j] > maxR) maxR = rad[j];
    var rTop = rad[NR], r0 = rad[0];
    var rxTop = rTop * S * sqR, ryTop = rxTop * K;
    var r0x = r0 * S * sqR, r0y = r0x * K;
    var hPx = height * S * sqY;
    var sheenBase = finishCol || [226, 246, 236];
    var sheenHi = [
      Math.min(255, sheenBase[0] + (255 - sheenBase[0]) * 0.30),
      Math.min(255, sheenBase[1] + (255 - sheenBase[1]) * 0.30),
      Math.min(255, sheenBase[2] + (255 - sheenBase[2]) * 0.28)
    ];
    var sheenHiStr = Math.round(sheenHi[0]) + ',' + Math.round(sheenHi[1]) + ',' + Math.round(sheenHi[2]);
    function rAt(t) {
      var fj = clamp(t, 0, 1) * NR;
      var j0 = Math.floor(fj), j1 = Math.min(NR, j0 + 1), fr = fj - j0;
      return rad[j0] * (1 - fr) + rad[j1] * fr;
    }
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - r0x, floorY);
    for (var jj = 0; jj <= NR; jj++) {
      ctx.lineTo(cx - rad[jj] * S * sqR, floorY - (jj / NR) * hPx);
    }
    ctx.ellipse(cx, topCy, rxTop, ryTop, 0, Math.PI, TAU, false);
    for (var jk = NR; jk >= 0; jk--) {
      ctx.lineTo(cx + rad[jk] * S * sqR, floorY - (jk / NR) * hPx);
    }
    ctx.ellipse(cx, floorY, r0x, r0y, 0, 0, Math.PI, false);
    ctx.closePath();
    // 把瓶口内腔从高光层里挖掉，避免反光像贴图一样盖在口沿和洞口上
    if (rTop > 0.02) {
      var wallT = Math.max(0.018, rTop * 0.115);
      var innerR = Math.max(0.02, rTop - wallT);
      var innerRx = innerR * S * sqR, innerRy = innerRx * K;
      ctx.moveTo(cx + innerRx, topCy);
      ctx.ellipse(cx, topCy, innerRx, innerRy, 0, 0, TAU, false);
    }
    ctx.clip('evenodd');

    // 浸釉未满时，只让高光落在自上而下已上釉的区域，避免下半截素胎也被洗亮
    if (key === 'glaze' && !(customGlazeActive() && state.glazeMaskUsed) && glazeVisualCoverage() < 0.999) {
      var covNow = clamp(glazeVisualCoverage(), 0, 1);
      var cutY = floorY - (1 - covNow) * hPx;
      var clipHalf = maxR * S * sqR * 1.6;
      ctx.beginPath();
      ctx.rect(cx - clipHalf, topCy - ryTop - 10, clipHalf * 2, cutY - (topCy - ryTop) + 10);
      ctx.clip();
    }

    // 大面柔光：跟随所在高度的瓶身半径，而不是固定在最大半径上
    var maxPx = maxR * S * sqR;
    var rSoft = rAt(0.56);
    ctx.save();
    ctx.translate(cx - rSoft * S * sqR * 0.3, floorY - hPx * 0.56);
    ctx.scale(0.52, 1.05);
    var hg = ctx.createRadialGradient(0, 0, 1, 0, 0, hPx * 0.46);
    hg.addColorStop(0, 'rgba(246,255,250,' + (0.13 * gl).toFixed(3) + ')');
    hg.addColorStop(0.45, 'rgba(226,250,238,' + (0.06 * gl).toFixed(3) + ')');
    hg.addColorStop(1, 'rgba(230,250,240,0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(0, 0, hPx * 0.46, 0, TAU);
    ctx.fill();
    ctx.restore();

    // 主高光带：收在肩腹处，不再一路切过瓶颈和瓶口
    var rMain = rAt(0.52);
    ctx.save();
    ctx.translate(cx - rMain * S * sqR * 0.34, floorY - hPx * 0.52);
    ctx.scale(0.105, 1.3);
    var sg = ctx.createRadialGradient(0, 0, 1, 0, 0, hPx * 0.185);
    sg.addColorStop(0, 'rgba(255,255,250,' + (0.46 * gl).toFixed(3) + ')');
    sg.addColorStop(0.36, 'rgba(244,255,248,' + (0.24 * gl).toFixed(3) + ')');
    sg.addColorStop(0.72, 'rgba(232,250,240,' + (0.06 * gl).toFixed(3) + ')');
    sg.addColorStop(1, 'rgba(232,250,240,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, hPx * 0.185, 0, TAU);
    ctx.fill();
    ctx.restore();

    // 次级细高光带：位置同样按所在高度的实际半径计算
    var rSec = rAt(0.48);
    ctx.save();
    ctx.translate(cx + rSec * S * sqR * 0.31, floorY - hPx * 0.48);
    ctx.scale(0.055, 1.15);
    var sg2 = ctx.createRadialGradient(0, 0, 1, 0, 0, hPx * 0.145);
    sg2.addColorStop(0, 'rgba(252,255,250,' + (0.18 * gl).toFixed(3) + ')');
    sg2.addColorStop(0.5, 'rgba(228,250,238,' + (0.08 * gl).toFixed(3) + ')');
    sg2.addColorStop(1, 'rgba(228,250,238,0)');
    ctx.fillStyle = sg2;
    ctx.beginPath();
    ctx.arc(0, 0, hPx * 0.145, 0, TAU);
    ctx.fill();
    ctx.restore();

    // 肩部一点小镜面，暗示釉面弧度
    var rSh = rAt(0.73);
    ctx.save();
    ctx.translate(cx - rSh * S * sqR * 0.18, floorY - hPx * 0.73);
    ctx.scale(1.6, 0.55);
    var sg3 = ctx.createRadialGradient(0, 0, 1, 0, 0, hPx * 0.075);
    sg3.addColorStop(0, 'rgba(255,255,250,' + (0.24 * gl).toFixed(3) + ')');
    sg3.addColorStop(1, 'rgba(240,255,248,0)');
    ctx.fillStyle = sg3;
    ctx.beginPath();
    ctx.arc(0, 0, hPx * 0.075, 0, TAU);
    ctx.fill();
    ctx.restore();

    // v1.3.6：边缘暗部按每一层实际半径做横向渐变（不用粗描边沿轮廓走线）。
    // 拉坯拉出特殊凸起时，粗描边会在凸起上缘 / 下缘留下一圈灰影和双轮廓；逐层渐变只让阴影贴在本层外缘。
    ctx.save();
    var sideW = Math.max(7, maxPx * 0.1);
    var leftW = Math.max(5, maxPx * 0.075);
    for (var ej = 0; ej < NR; ej++) {
      var et = (ej + 0.5) / NR;
      var eyTop = floorY - ((ej + 1) / NR) * hPx;
      var eyBot = floorY - (ej / NR) * hPx;
      if (eyBot <= topCy) continue;
      var er = Math.max(rad[ej], rad[ej + 1]) * S * sqR;
      if (er < 2) continue;
      // 与旧竖向暗部渐变同一套起止强度：口沿最淡，腹下渐深，圈足附近最沉
      var eDark;
      if (et >= 0.84) eDark = 0.18 * (1 - (et - 0.84) / 0.16);
      else if (et >= 0.30) eDark = 0.18 + 0.10 * (0.84 - et) / 0.54;
      else if (et >= 0.07) eDark = 0.28 + 0.04 * (0.30 - et) / 0.23;
      else eDark = 0.32;
      var aD = Math.max(0, Math.min(1, eDark * gl));
      var uD = Math.min(0.46, sideW / (er * 2));
      var uDL = Math.min(0.46, leftW / (er * 2));
      var g = ctx.createLinearGradient(cx - er, 0, cx + er, 0);
      g.addColorStop(0, 'rgba(4,14,12,' + (aD * 0.72).toFixed(4) + ')');
      g.addColorStop(uDL, 'rgba(4,14,12,0)');
      g.addColorStop(1 - uD, 'rgba(4,14,12,0)');
      g.addColorStop(1, 'rgba(4,14,12,' + aD.toFixed(4) + ')');
      ctx.fillStyle = g;
      // 上下多盖 0.6px，避免相邻层之间出现横向细缝
      ctx.fillRect(cx - er - 1, eyTop - 0.3, er * 2 + 2, (eyBot - eyTop) + 0.8);
    }
    ctx.restore();

    // 口沿只留极窄的同色系柔光与浅影，不再把整个瓶颈洗白成灰色
    var topEnd = topCy + hPx * 0.032;
    var topLit = ctx.createLinearGradient(0, topCy - ryTop, 0, topEnd);
    topLit.addColorStop(0, 'rgba(' + sheenHiStr + ',' + (0.13 * gl).toFixed(3) + ')');
    topLit.addColorStop(0.55, 'rgba(' + sheenHiStr + ',' + (0.045 * gl).toFixed(3) + ')');
    topLit.addColorStop(1, 'rgba(' + sheenHiStr + ',0)');
    ctx.fillStyle = topLit;
    ctx.fillRect(cx - maxPx * 1.1, topCy - ryTop, maxPx * 2.2, ryTop + hPx * 0.032);
    var topSh = ctx.createLinearGradient(0, topCy + hPx * 0.036, 0, topCy + hPx * 0.105);
    topSh.addColorStop(0, 'rgba(5,16,13,' + (0.075 * gl).toFixed(3) + ')');
    topSh.addColorStop(1, 'rgba(5,16,13,0)');
    ctx.fillStyle = topSh;
    ctx.fillRect(cx - maxPx * 1.1, topCy + hPx * 0.036, maxPx * 2.2, hPx * 0.07);

    // 底部聚釉与圈足上方的环境遮蔽：釉厚处颜色更深、更沉润
    var botSh = ctx.createLinearGradient(0, floorY + r0y, 0, floorY - hPx * 0.28);
    botSh.addColorStop(0, 'rgba(3,12,10,' + (0.42 * gl).toFixed(3) + ')');
    botSh.addColorStop(0.38, 'rgba(4,18,14,' + (0.18 * gl).toFixed(3) + ')');
    botSh.addColorStop(1, 'rgba(4,10,8,0)');
    ctx.fillStyle = botSh;
    ctx.fillRect(cx - maxPx * 1.1, floorY - hPx * 0.28, maxPx * 2.2, hPx * 0.28 + r0y);

    // 整体竖向色调：上部不再叠白，只保留下部因釉厚形成的沉润深色
    var vg = ctx.createLinearGradient(0, topCy, 0, floorY + r0y);
    vg.addColorStop(0, 'rgba(238,255,247,0)');
    vg.addColorStop(0.42, 'rgba(255,255,255,0)');
    vg.addColorStop(1, 'rgba(3,18,14,' + (0.14 * gl).toFixed(3) + ')');
    ctx.fillStyle = vg;
    ctx.fillRect(cx - maxPx * 1.12, topCy - ryTop, maxPx * 2.24, hPx + ryTop + r0y);
    ctx.restore();

    // 圈足下沿压一道暗弧，让足墙落地、不再像直筒花盆
    if (key !== 'throw' && key !== 'carve') {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, floorY, r0x * 1.015, r0y * 1.05, 0, 0.04, Math.PI - 0.04);
      ctx.strokeStyle = 'rgba(30,20,14,' + (0.34 * gl).toFixed(3) + ')';
      ctx.lineWidth = Math.max(1.4, S * 0.009);
      ctx.stroke();
      ctx.restore();
    }
  }

  function draw(now) {
    if (!ctx) return;
    var info = fireInfo(now);
    var key = STEPS[state.stage].key;
    var O = getOutcome();
    var finishCol = mixc(O.final, [236, 242, 237], (O.jade || 0) * 0.06);
    var powder = mixc(finishCol, POWDER_TO, 0.62);
    var wetCol = mixc(finishCol, powder, 0.36);
    var geWare = !!(GLAZES[state.glazeType] && GLAZES[state.glazeType].style === '哥窑风');
    var height = state.height, rad = state.rad, rot = state.rot;
    var sqY = 1, sqR = 1; // 瓶身保持刚性：不再随按压或回弹变形

    ctx.clearRect(0, 0, W, H);

    // 窑火环境光
    if (info.glow > 0.005) {
      var glowY = floorY - height * S * 0.45;
      var gl = ctx.createRadialGradient(cx, glowY, S * 0.15, cx, glowY, S * 2.3);
      gl.addColorStop(0, 'rgba(255,132,58,' + (0.26 * info.glow).toFixed(3) + ')');
      gl.addColorStop(0.5, 'rgba(220,92,38,' + (0.10 * info.glow).toFixed(3) + ')');
      gl.addColorStop(1, 'rgba(220,92,38,0)');
      ctx.fillStyle = gl;
      ctx.fillRect(0, 0, W, H);
    }

    // 陶轮
    drawWheel(rot);

    // 瓶口内腔（先画，随后被外壁遮住下缘）
    var rTop = rad[NR];
    var topCy = floorY - height * S * sqY;
    var outerRx = rTop * S * sqR, outerRy = outerRx * K;
    var wallT = Math.max(0.018, rTop * 0.115);
    var innerR = Math.max(0.02, rTop - wallT);
    var innerRx = innerR * S * sqR, innerRy = innerRx * K;
    if (rTop > 0.02) {
      var ig = ctx.createLinearGradient(cx - innerRx, topCy - innerRy, cx + innerRx, topCy + innerRy);
      ig.addColorStop(0, '#1a241f');
      ig.addColorStop(1, '#0c1210');
      ctx.beginPath();
      ctx.ellipse(cx, topCy, innerRx, innerRy, 0, 0, TAU);
      ctx.fillStyle = ig;
      ctx.fill();
    }

    // 顶点投影与法线
    var j, i, idx;
    for (j = 0; j <= NR; j++) {
      var r = rad[j];
      var y = (j / NR) * height;
      var jlo = Math.max(0, j - 1), jhi = Math.min(NR, j + 1);
      var drdy = (rad[jhi] - rad[jlo]) / ((jhi - jlo) * (height / NR));
      var inv = 1 / Math.sqrt(1 + drdy * drdy);
      for (i = 0; i <= NS; i++) {
        var a = (i / NS) * TAU + rot;
        var sa = Math.sin(a), ca = Math.cos(a);
        idx = j * (NS + 1) + i;
        var rr = r * sqR;
        var Xw = rr * sa, Zw = rr * ca;
        pxA[idx] = cx + Xw * S;
        pyA[idx] = floorY - y * sqY * S + Zw * S * K;
        zA[idx] = Zw;
        yA[idx] = y;
        nxA[idx] = sa * inv;
        nyA[idx] = -drdy * inv;
        nzA[idx] = ca * inv;
      }
    }

    // 收集可见面片
    var vis = [];
    for (j = 0; j < NR; j++) {
      for (i = 0; i < NS; i++) {
        var qa = j * (NS + 1) + i;
        var qb = qa + 1;
        var qc = qa + (NS + 1);
        var qd = qc + 1;
        var nnx = (nxA[qa] + nxA[qb] + nxA[qc] + nxA[qd]) * 0.25;
        var nny = (nyA[qa] + nyA[qb] + nyA[qc] + nyA[qd]) * 0.25;
        var nnz = (nzA[qa] + nzA[qb] + nzA[qc] + nzA[qd]) * 0.25;
        if (nnz + K * nny <= -0.05) continue;
        var qid = j * NS + i;
        qKey[qid] = (zA[qa] + zA[qb] + zA[qc] + zA[qd]) * 0.25 + (yA[qa] + yA[qc]) * 0.5 * K;
        vis.push(qid);
      }
    }
    vis.sort(function(a, b) { return qKey[a] - qKey[b]; });

    // 逐面片着色
    var mat = info.mat, glow = info.glow;
    for (var v = 0; v < vis.length; v++) {
      var id = vis[v];
      var jj = (id / NS) | 0;
      var ii = id % NS;
      var va = jj * (NS + 1) + ii;
      var vb = va + 1;
      var vc = va + (NS + 1);
      var vd = vc + 1;

      var nx = (nxA[va] + nxA[vb] + nxA[vc] + nxA[vd]) * 0.25;
      var ny = (nyA[va] + nyA[vb] + nyA[vc] + nyA[vd]) * 0.25;
      var nz = (nzA[va] + nzA[vb] + nzA[vc] + nzA[vd]) * 0.25;
      var nlen = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= nlen; ny /= nlen; nz /= nlen;

      var t = (jj + 0.5) / NR;
      var am = ((ii + 0.5) / NS) * TAU + rot;
      // 釉面用很低的逐面颗粒，避免棋盘状网格噪声；原胚恢复老版本的粗颗粒泥料手感
      var fineGrain = 1 + (((ii * 7 + jj * 13) % 7) - 3) * 0.0018;
      var clayGrain = 1 + (((ii * 7 + jj * 13) % 7) - 3) * 0.0062
        + (((ii * 11 + jj * 5) % 5) - 2) * 0.0028;
      var bareClay = false;

      var albR, albG, albB, specS = 0.05, shin = 10, gloss = 0;
      var emiR = 0, emiG = 0, emiB = 0;

      if (t < 0.038) {
        // 圈足露胎，不施釉；烧成后露铁足（偏紫褐、哑光）
        var base = (key === 'throw' || key === 'carve') ? CLAY : mixc(CLAY, FOOT_FIRED, 0.35 + 0.65 * mat);
        albR = base[0] * clayGrain; albG = base[1] * clayGrain; albB = base[2] * clayGrain;
        specS = 0.03; shin = 8; bareClay = true;
      } else if (key === 'throw' || key === 'carve') {
        var band = 0.993 + 0.007 * Math.sin(t * 54);
        var kc = clayGrain * band;
        albR = CLAY[0] * kc; albG = CLAY[1] * kc; albB = CLAY[2] * kc;
        specS = 0.04; shin = 10; bareClay = true;
      } else if (key === 'glaze') {
        // 釉线自瓶口向下流：coverage=0 时线在瓶口上方，coverage=1 时沉到圈足附近
        var flow = clamp(glazeVisualCoverage() + 0.009 * Math.sin(am * 6.5 + 0.4), 0, 1);
        var glazeTop = 1 - flow;
        var customPaint = customGlazeActive() && state.glazeMaskUsed;
        var painted = customPaint ? glazeMaskOn(jj, am, rot) : (t >= glazeTop);
        if (painted) {
          var kg = fineGrain;
          albR = wetCol[0] * kg; albG = wetCol[1] * kg; albB = wetCol[2] * kg;
          specS = 0.4; shin = 20; gloss = 0.36;
          if (!customPaint && (t - glazeTop) < 0.02) {
            // 流淌前沿积釉处略深，边沿带一道亮水线
            albR = wetCol[0] * 0.9 + 10; albG = wetCol[1] * 0.92 + 13; albB = wetCol[2] * 0.92 + 12; specS = 0.6;
          }
        } else {
          var ku = clayGrain * 0.96;
          albR = CLAY[0] * ku; albG = CLAY[1] * ku; albB = CLAY[2] * ku;
          specS = 0.05; shin = 10; bareClay = true;
        }
      } else {
        // 烧制中与成品：釉从粉白到玻化显色
        var baseCol = mixc(powder, finishCol, mat);
        // 口沿薄釉处只保留很小一圈同色系提亮，避免顶端整片发灰、像掉了色
        var lipLight = clamp((t - 0.93) / 0.07, 0, 1);
        if (lipLight > 0.01) {
          var lipCol = [
            Math.min(255, finishCol[0] * 1.18 + 16),
            Math.min(255, finishCol[1] * 1.15 + 16),
            Math.min(255, finishCol[2] * 1.14 + 14)
          ];
          baseCol = mixc(baseCol, lipCol, lipLight * 0.20 * mat);
        }
        var pool = Math.pow(clamp(1 - t, 0, 1), 1.35) * 0.115 + 0.024 * (0.5 + 0.5 * Math.sin(t * 4.2 - am * 1.8 + 0.6));
        var footPool = Math.exp(-Math.pow((t - 0.06) / 0.045, 2)) * 0.10;
        var kf = fineGrain * (1 - (pool + footPool) * mat);
        albR = baseCol[0] * kf; albG = baseCol[1] * kf; albB = baseCol[2] * kf;
        specS = 0.05 + 0.62 * mat;
        shin = 14 + 38 * mat;
        gloss = mat;
        if (glow > 0.005) {
          emiR = 255 * glow * 0.17;
          emiG = 118 * glow * 0.17;
          emiB = 48 * glow * 0.17;
        }
      }

      // 工艺「露胎」：手绘露胎按圈涂留白显现；整瓶浸釉时保留圈足上方胎带
      if (craftOn('loutai')) {
        var loutaiBare;
        if (state.glazeMaskUsed && (key === 'glaze' || key === 'fire' || key === 'finish')) {
          loutaiBare = (key !== 'glaze') && !glazeMaskOn(jj, am, rot);
        } else {
          loutaiBare = t >= 0.038 && t < 0.16 + 0.007 * Math.sin(am * 7);
        }
        if (loutaiBare) {
          var eb = (key === 'throw' || key === 'carve') ? CLAY : mixc(CLAY, FOOT_FIRED, 0.28 + 0.56 * mat);
          albR = eb[0] * clayGrain; albG = eb[1] * clayGrain; albB = eb[2] * clayGrain;
          specS = 0.05; shin = 8; gloss = 0; bareClay = true;
        }
      }

      // 原胚用老版本的方向漫反射 + 粗颗粒，保留泥料的哑光粗粝感；
      // 釉面仍走低对比解析环境光，把体积明暗交给连续渐变叠加。
      var baseLight;
      if (bareClay) {
        var diff = Math.max(0, nx * Lx + ny * Ly + nz * Lz);
        var fill = Math.max(0, nx * 0.72 + ny * 0.18 + nz * 0.50);
        baseLight = 0.26 + 0.68 * Math.pow(diff, 0.9) + 0.16 * fill;
        baseLight *= 1 + (((ii * 13 + jj * 7) % 5) - 2) * 0.015;
      } else {
        baseLight = 0.935 + 0.065 * Math.pow(Math.max(0, 0.5 + 0.5 * nz), 1.4);
      }
      var hv = Math.max(0, nx * Hx + ny * Hy + nz * Hz);
      var soft = Math.pow(hv, 8) * 0.026 * gloss;
      var R = albR * baseLight + soft * 220 + emiR;
      var Gc = albG * baseLight + soft * 244 + emiG;
      var B = albB * baseLight + soft * 234 + emiB;

      if (!bareClay && gloss < 0.01) {
        // 素烧/露胎等哑光面：保留一点方向漫反射
        var diff0 = Math.max(0, nx * Lx + ny * Ly + nz * Lz);
        R += albR * 0.08 * diff0;
        Gc += albG * 0.08 * diff0;
        B += albB * 0.08 * diff0;
      }

      var cr = R < 0 ? 0 : (R > 255 ? 255 : R) | 0;
      var cg = Gc < 0 ? 0 : (Gc > 255 ? 255 : Gc) | 0;
      var cb = B < 0 ? 0 : (B > 255 ? 255 : B) | 0;

      // 面片外扩 0.55px，盖住抗锯齿细缝
      var x0 = pxA[va], y0 = pyA[va], x1 = pxA[vb], y1 = pyA[vb];
      var x2 = pxA[vd], y2 = pyA[vd], x3 = pxA[vc], y3 = pyA[vc];
      var mx = (x0 + x1 + x2 + x3) * 0.25, my = (y0 + y1 + y2 + y3) * 0.25;
      var ex0, ey0, d0, k0;
      ctx.fillStyle = 'rgb(' + cr + ',' + cg + ',' + cb + ')';
      ctx.beginPath();
      d0 = Math.hypot(x0 - mx, y0 - my) || 1; k0 = (d0 + 0.55) / d0; ex0 = mx + (x0 - mx) * k0; ey0 = my + (y0 - my) * k0; ctx.moveTo(ex0, ey0);
      d0 = Math.hypot(x1 - mx, y1 - my) || 1; k0 = (d0 + 0.55) / d0; ctx.lineTo(mx + (x1 - mx) * k0, my + (y1 - my) * k0);
      d0 = Math.hypot(x2 - mx, y2 - my) || 1; k0 = (d0 + 0.55) / d0; ctx.lineTo(mx + (x2 - mx) * k0, my + (y2 - my) * k0);
      d0 = Math.hypot(x3 - mx, y3 - my) || 1; k0 = (d0 + 0.55) / d0; ctx.lineTo(mx + (x3 - mx) * k0, my + (y3 - my) * k0);
      ctx.closePath();
      ctx.fill();
    }

    // 釉下点彩先落笔，再叠釉面柔光与玻光层；釉上点彩在开片后单独叠加，不被釉光压盖。
    drawColorDots(key, mat, rot, height, O, wetCol, 'under');

    // 青瓷釉面柔光与玻光层（盖住面片阶梯，呈玉质连续光泽）
    drawJadeSheen(key, mat, height, topCy, sqR, sqY, finishCol);

    // 瓶口唇沿
    if (rTop > 0.02) {
      var rimBase;
      if (key === 'throw' || key === 'carve') rimBase = mixc(CLAY, [226, 205, 178], 0.35);
      else if (key === 'glaze') rimBase = mixc(wetCol, [236, 240, 234], 0.2);
      else if (geWare) rimBase = mixc(mixc(powder, finishCol, mat), [96, 62, 52], 0.55 + 0.3 * mat); // 哥窑风：紫口
      else rimBase = mixc(powder, finishCol, mat);
      var rimLift = (key === 'throw' || key === 'carve')
        ? [242, 226, 202]
        : [Math.min(255, finishCol[0] * 1.12 + 14), Math.min(255, finishCol[1] * 1.10 + 14), Math.min(255, finishCol[2] * 1.09 + 12)];
      var rimCol = geWare && key !== 'throw' && key !== 'carve'
        ? rimBase
        : mixc(rimBase, rimLift, 0.23);
      var rg = ctx.createLinearGradient(cx - outerRx, topCy - outerRy, cx + outerRx, topCy + outerRy);
      rg.addColorStop(0, 'rgb(' + Math.min(255, rimCol[0] + 18 | 0) + ',' + Math.min(255, rimCol[1] + 18 | 0) + ',' + Math.min(255, rimCol[2] + 16 | 0) + ')');
      rg.addColorStop(1, 'rgb(' + (rimCol[0] * 0.74 | 0) + ',' + (rimCol[1] * 0.74 | 0) + ',' + (rimCol[2] * 0.74 | 0) + ')');
      ctx.beginPath();
      ctx.ellipse(cx, topCy, outerRx, outerRy, 0, 0, TAU);
      ctx.ellipse(cx, topCy, Math.max(1, innerRx), Math.max(0.6, innerRy), 0, 0, TAU, true);
      ctx.fillStyle = rg;
      ctx.fill('evenodd');
    }

    // 刻划刀痕（沿曲面投影）
    drawCarveStrokes(key, mat, rot, height, O, wetCol);

    // 开片细纹（冰裂、鱼子、大片等由成相模型控制疏密与色调）
    var crA = 0;
    if ((key === 'fire' || key === 'finish') && O.crackle > 0.02) {
      crA = (key === 'finish' ? 1 : smoothstep(0.86, 0.99, info.p)) * (0.35 + 0.65 * O.crackle);
    }
    if (crA > 0.02) drawCrackle(crA, rot, O);

    // 釉上点彩叠在釉光与开片之上，呈现清晰的釉表褐彩与高光。
    drawColorDots(key, mat, rot, height, O, wetCol, 'over');

    // 1.2 可选工艺的装饰层（贴花、泥条弦带/兽面耳挂环、镂空）
    drawCraftDecor(key, mat, rot, height, O, wetCol);

    // 窑火飞星
    if (info.glow > 0.02 && !prefersReduced) drawEmbers(info.glow, height, now);

    // 交互指示
    if (state.stage === 0 && state.hover) drawRingHint(state.hover.j);
    if (state.stage === 1 && state.carveTool === 'free' && state.pointer) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(state.pointer.x, state.pointer.y, 12, 0, TAU);
      ctx.strokeStyle = 'rgba(233,239,233,0.75)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(state.pointer.x, state.pointer.y, 2, 0, TAU);
      ctx.fillStyle = 'rgba(233,239,233,0.9)';
      ctx.fill();
      ctx.restore();
    }
    if (state.stage === 2) drawGlazeLassoPreview();
  }

  function grooveRGB(key, tAvg, mat, O, wetCol) {
    if (key === 'throw' || key === 'carve') return [104, 80, 57, 0.66];
    if (key === 'glaze') {
      if ((customGlazeActive() && state.glazeMaskUsed) || tAvg > 1 - glazeVisualCoverage()) {
        return [wetCol[0] * 0.56, wetCol[1] * 0.56, wetCol[2] * 0.56, 0.62];
      }
      return [104, 80, 57, 0.56];
    }
    var base = O.final;
    return [base[0] * 0.52, base[1] * 0.52, base[2] * 0.5, 0.28 + 0.3 * mat];
  }
  function drawCarveStrokes(key, mat, rot, height, O, wetCol) {
    var strokes = state.strokes;
    if (!strokes.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    var haloW = Math.max(4, S * 0.024);
    var coreW = Math.max(1.4, S * 0.0078);
    for (var s = 0; s < strokes.length; s++) {
      var st = strokes[s];
      var col = grooveRGB(key, st.tAvg, mat, O, wetCol);
      var rgb = 'rgb(' + Math.round(col[0]) + ',' + Math.round(col[1]) + ',' + Math.round(col[2]) + ')';
      ctx.beginPath();
      if (st.ring != null) {
        var tm = st.ring;
        var fj = tm * NR;
        var j0 = Math.floor(fj), j1 = Math.min(NR, j0 + 1), fr = fj - j0;
        var r = state.rad[j0] * (1 - fr) + state.rad[j1] * fr;
        var rx = r * S, ry = rx * K, yc = floorY - tm * height * S;
        var span = 1.36;
        ctx.ellipse(cx, yc, rx, ry, 0, Math.PI / 2 + span, Math.PI / 2 - span, true);
      } else {
        var pts = st.pts, pen = false, lastT = null, lastU = null;
        for (var k = 0; k < pts.length; k++) {
          var pt = pts[k];
          if (lastT != null && (Math.abs(pt[0] - lastT) > 0.08 || Math.abs(pt[1] - lastU) > 0.5)) pen = false;
          lastT = pt[0]; lastU = pt[1];
          var p = surfaceProject(pt[0], pt[1], rot, height);
          if (!p) { pen = false; continue; }
          if (!pen) { ctx.moveTo(p.x, p.y); pen = true; }
          else ctx.lineTo(p.x, p.y);
        }
      }
      ctx.strokeStyle = rgb;
      ctx.globalAlpha = col[3] * 0.24;
      ctx.lineWidth = haloW;
      ctx.stroke();
      ctx.globalAlpha = col[3];
      ctx.lineWidth = coreW;
      ctx.stroke();
    }
    ctx.restore();
  }

  function craftFrac(v) {
    return v - Math.floor(v);
  }
  function craftRgba(c, a) {
    var aa = Math.max(0, Math.min(1, a));
    return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + aa.toFixed(3) + ')';
  }
  function craftSoftSpot(x, y, rx, ry, rot, hi, mid, lo, aCore, aEdge) {
    if (!ctx) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(Math.max(0.35, rx), Math.max(0.35, ry));
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, craftRgba(hi, aCore * 0.92));
    g.addColorStop(0.42, craftRgba(mid, aCore));
    g.addColorStop(0.72, craftRgba(mid, aCore * 0.62));
    g.addColorStop(0.9, craftRgba(lo, aEdge));
    g.addColorStop(1, craftRgba(lo, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawCraftDecor(key, mat, rot, height, O, wetCol) {
    if (!ctx) return;
    var isClay = (key === 'throw' || key === 'carve');
    var isGlaze = (key === 'glaze');
    var fired = (O && O.final) ? O.final : [158, 196, 178];
    function colStr(c) { return 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')'; }

    // 贴花：模制花片贴腹，默认同釉浅浮雕；也可选素白/褐彩。
    if (state.appliques.length) {
      function appliqueColor(mode) {
        mode = normalizeAppliqueColor(mode);
        if (mode === 'experimentalWhite') {
          return isClay ? [226, 210, 186] : (isGlaze ? mixc([236, 226, 205], wetCol, 0.08) : mixc([236, 226, 205], fired, 0.08));
        }
        if (mode === 'zijin') {
          return isClay ? [150, 96, 62] : (isGlaze ? mixc([112, 66, 42], wetCol, 0.22) : mixc([104, 58, 36], fired, 0.22));
        }
        if (mode === 'loutai') {
          // 露胎贴花不罩釉：烧成后为赭红胎骨、哑光，比同釉花片更暖更粗糙。
          return isClay ? mixc(CLAY, [188, 132, 92], 0.36)
            : (isGlaze ? mixc([156, 104, 72], wetCol, 0.10) : mixc(CLAY, FOOT_FIRED, 0.36 + 0.58 * mat));
        }
        if (isClay) return mixc(CLAY, [224, 202, 174], 0.24);
        return isGlaze ? mixc(wetCol, [246, 248, 242], 0.03) : mixc(fired, [246, 248, 242], 0.02);
      }
      function strokeMotif(style, R, color, outline, alpha, doStroke) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = colStr(color);
        if (doStroke && outline) {
          ctx.strokeStyle = outline;
          ctx.lineWidth = 1.1;
        }
        var count = 6, i, ang, px, py;
        if (style === 'lotus') {
          count = 8;
          for (i = 0; i < count; i++) {
            ang = -Math.PI / 2 + i / count * TAU;
            var dx = Math.cos(ang), dy = Math.sin(ang);
            ctx.beginPath();
            ctx.moveTo(dx * R * 0.12, dy * R * 0.12);
            ctx.quadraticCurveTo(dx * R * 0.46 - dy * R * 0.30, dy * R * 0.46 + dx * R * 0.30, dx * R * 1.02, dy * R * 1.02);
            ctx.quadraticCurveTo(dx * R * 0.46 + dy * R * 0.30, dy * R * 0.46 - dx * R * 0.30, dx * R * 0.12, dy * R * 0.12);
            ctx.closePath(); ctx.fill(); if (doStroke) ctx.stroke();
          }
          ctx.beginPath(); ctx.arc(0, 0, R * 0.25, 0, TAU); ctx.fill(); if (doStroke) ctx.stroke();
        } else if (style === 'chrysanthemum') {
          count = 12;
          for (i = 0; i < count; i++) {
            ang = -Math.PI / 2 + i / count * TAU;
            ctx.save(); ctx.rotate(ang);
            ctx.beginPath(); ctx.ellipse(R * 0.58, 0, R * 0.44, R * 0.14, 0, 0, TAU);
            ctx.fill(); if (doStroke) ctx.stroke();
            ctx.restore();
          }
          ctx.beginPath(); ctx.arc(0, 0, R * 0.23, 0, TAU); ctx.fill(); if (doStroke) ctx.stroke();
        } else {
          // 团花：六瓣圆花，花瓣沿径向舒展
          for (i = 0; i < count; i++) {
            ang = -Math.PI / 2 + i / count * TAU;
            ctx.save(); ctx.rotate(ang);
            ctx.beginPath(); ctx.ellipse(R * 0.54, 0, R * 0.42, R * 0.31, 0, 0, TAU);
            ctx.fill(); if (doStroke) ctx.stroke();
            ctx.restore();
          }
          ctx.beginPath(); ctx.arc(0, 0, R * 0.28, 0, TAU); ctx.fill(); if (doStroke) ctx.stroke();
        }
        ctx.restore();
      }
      function paintApplique(px, py, R, f, style, mode) {
        mode = normalizeAppliqueColor(mode);
        var base = appliqueColor(mode);
        var same = mode === 'sameGlaze';
        var light = mixc(base, [255, 252, 242], same ? 0.20 : (mode === 'loutai' ? 0.22 : 0.30));
        var centerCol = mode === 'zijin' ? mixc(base, [58, 30, 18], 0.38)
          : (mode === 'experimentalWhite' ? mixc(base, [186, 160, 124], 0.32)
            : (mode === 'loutai' ? mixc(base, [86, 46, 28], 0.28) : mixc(base, [72, 98, 86], 0.14)));
        var outline = isClay ? 'rgba(96,68,44,0.42)' : (mode === 'loutai' ? 'rgba(72,42,26,0.38)' : 'rgba(20,34,28,0.34)');
        var shadowCol = isClay ? [72, 52, 36] : (isGlaze ? mixc(wetCol, [8, 16, 12], 0.72) : mixc(fired, [8, 16, 12], 0.76));
        // 1) 贴片在胎/釉面上的落影
        ctx.save(); ctx.translate(px + R * 0.12, py + R * 0.16);
        strokeMotif(style, R, shadowCol, null, 0.30 * f, false);
        ctx.restore();
        // 2) 花片主体
        ctx.save(); ctx.translate(px, py);
        strokeMotif(style, R, base, outline, f, true);
        // 3) 浮雕受光：花瓣上缘小块浅色高光
        ctx.save(); ctx.translate(-R * 0.10, -R * 0.13); ctx.scale(0.62, 0.62);
        strokeMotif(style, R, light, null, (same ? 0.26 : (mode === 'loutai' ? 0.18 : 0.34)) * f, false);
        ctx.restore();
        // 4) 花心
        ctx.beginPath(); ctx.arc(0, 0, R * (style === 'chrysanthemum' ? 0.21 : 0.24), 0, TAU);
        ctx.fillStyle = colStr(centerCol); ctx.globalAlpha = 0.92 * f; ctx.fill();
        ctx.beginPath(); ctx.arc(-R * 0.08, -R * 0.10, R * 0.08, 0, TAU);
        ctx.fillStyle = colStr(mixc(centerCol, [255, 250, 236], 0.35)); ctx.globalAlpha = 0.45 * f; ctx.fill();
        ctx.restore();
      }
      for (var ap = 0; ap < state.appliques.length; ap++) {
        var item = state.appliques[ap];
        var pa = surfaceProject(item.t, item.u, rot, height);
        if (!pa) continue;
        var R = S * 0.054 * (0.66 + 0.34 * pa.f);
        paintApplique(pa.x, pa.y, R, pa.f, item.style || 'rosette', item.color || state.appliqueColor || 'glaze');
      }
    }

    // 兽面耳挂环模板：颈部两侧贴塑兽面耳并挂圆环，属真正的立体塑贴件。
    if (craftOn('dusu') && state.dusuTemplate === 'ear') {
      var earCol = isClay ? mixc(CLAY, [224, 198, 164], 0.34)
        : (isGlaze ? mixc(wetCol, [246, 248, 242], 0.07) : mixc(fired, [246, 248, 242], 0.07));
      var earHi = mixc(earCol, [255, 255, 246], 0.40);
      var earSh = isClay ? [76, 54, 34] : (isGlaze ? mixc(wetCol, [8, 16, 12], 0.74) : mixc(fired, [8, 16, 12], 0.78));
      var fjEar = 0.84 * NR, jEar = Math.floor(fjEar), frEar = fjEar - jEar;
      var earRad = state.rad[jEar] * (1 - frEar) + state.rad[Math.min(NR, jEar + 1)] * frEar;
      var earSides = [-1, 1];
      for (var ei = 0; ei < earSides.length; ei++) {
        // 双耳位于瓶颈左右轮廓处，直接贴轮廓绘制，避免转到背面时整只消失。
        var pe = {
          x: cx + earSides[ei] * earRad * S * 0.985,
          y: floorY - 0.84 * height * S + earRad * S * K * 0.12,
          f: 0.86
        };
        var ew = S * 0.040 * (0.68 + 0.32 * pe.f);
        var eh = ew * 1.28;
        ctx.save();
        ctx.translate(pe.x, pe.y);
        ctx.globalAlpha = clamp(0.72 + 0.28 * pe.f, 0, 1);
        // 挂环投影与环体
        ctx.beginPath(); ctx.arc(0, eh * 1.10, ew * 0.74, 0, TAU);
        ctx.strokeStyle = craftRgba(earSh, 0.34); ctx.lineWidth = Math.max(2.4, ew * 0.32); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, eh * 1.10, ew * 0.72, 0, TAU);
        ctx.strokeStyle = colStr(mixc(earCol, earSh, 0.18)); ctx.lineWidth = Math.max(2.2, ew * 0.22); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, eh * 1.10, ew * 0.72, Math.PI * 1.05, Math.PI * 1.55);
        ctx.strokeStyle = craftRgba(earHi, 0.62); ctx.lineWidth = Math.max(1, ew * 0.07); ctx.stroke();
        // 兽面耳落影与主体
        ctx.beginPath(); ctx.ellipse(ew * 0.14, eh * 0.12, ew * 0.86, eh * 0.82, 0, 0, TAU);
        ctx.fillStyle = craftRgba(earSh, 0.32); ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, 0, ew * 0.88, eh * 0.88, 0, 0, TAU);
        ctx.fillStyle = colStr(earCol); ctx.fill();
        ctx.strokeStyle = isClay ? 'rgba(86,58,36,0.42)' : 'rgba(18,30,24,0.34)'; ctx.lineWidth = 1.1; ctx.stroke();
        // 兽面五官：双角、双眼、鼻梁与口
        ctx.strokeStyle = craftRgba(earSh, 0.56); ctx.lineWidth = Math.max(1.2, ew * 0.10); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-ew * 0.56, -eh * 0.60); ctx.quadraticCurveTo(-ew * 0.38, -eh * 0.94, -ew * 0.12, -eh * 0.66); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ew * 0.56, -eh * 0.60); ctx.quadraticCurveTo(ew * 0.38, -eh * 0.94, ew * 0.12, -eh * 0.66); ctx.stroke();
        ctx.fillStyle = craftRgba(earSh, 0.72);
        ctx.beginPath(); ctx.arc(-ew * 0.28, -eh * 0.16, ew * 0.11, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(ew * 0.28, -eh * 0.16, ew * 0.11, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, eh * 0.22, ew * 0.22, eh * 0.14, 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(0, eh * 0.46, ew * 0.24, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
        // 受光面
        ctx.beginPath(); ctx.ellipse(-ew * 0.24, -eh * 0.40, ew * 0.28, eh * 0.12, -0.4, 0, TAU);
        ctx.fillStyle = craftRgba(earHi, 0.30); ctx.fill();
        ctx.restore();
      }
    }
    // 泥条弦带：肩腹两道同釉圆润泥条；位置来自 state.dusuBands，只沿正面可见段绘制，不穿到背面。
    if (craftOn('dusu') && state.dusuTemplate !== 'ear') {
      var bands = [state.dusuBands[0], state.dusuBands[1]];
      var reliefCol = isClay ? mixc(CLAY, [232, 210, 182], 0.34)
        : (isGlaze ? mixc(wetCol, [246, 248, 242], 0.08) : mixc(fired, [246, 248, 242], 0.08));
      var reliefHi = mixc(reliefCol, [255, 255, 248], 0.40);
      var reliefShadow = isClay ? [80, 58, 38] : (isGlaze ? mixc(wetCol, [8, 16, 12], 0.74) : mixc(fired, [8, 16, 12], 0.78));
      function smoothStroke(seg, ox, oy) {
        if (seg.length < 2) return;
        ctx.beginPath();
        ctx.moveTo(seg[0].x + ox, seg[0].y + oy);
        for (var si = 1; si < seg.length - 1; si++) {
          var mx = (seg[si].x + seg[si + 1].x) * 0.5 + ox;
          var my = (seg[si].y + seg[si + 1].y) * 0.5 + oy;
          ctx.quadraticCurveTo(seg[si].x + ox, seg[si].y + oy, mx, my);
        }
        var last = seg[seg.length - 1];
        ctx.lineTo(last.x + ox, last.y + oy);
      }
      for (var bi = 0; bi < bands.length; bi++) {
        var bt = clamp(bands[bi], 0.16, 0.86);
        var segs = [], cur = [];
        for (var kk = 0; kk <= 120; kk++) {
          var uu = kk / 120;
          var pb = surfaceProject(bt, uu, rot, height);
          if (!pb || pb.f < 0.20) {
            if (cur.length > 1) segs.push(cur);
            cur = [];
            continue;
          }
          cur.push(pb);
        }
        if (cur.length > 1) segs.push(cur);
        for (var sg = 0; sg < segs.length; sg++) {
          var seg = segs[sg], af = 0;
          for (var ai = 0; ai < seg.length; ai++) af += seg[ai].f;
          af /= seg.length;
          var W0 = Math.max(4.2, S * 0.054 * (0.68 + 0.32 * af));
          ctx.save();
          ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.globalAlpha = clamp(0.78 + 0.22 * af, 0, 1);
          // 1) 落影
          smoothStroke(seg, W0 * 0.10, W0 * 0.34);
          ctx.strokeStyle = craftRgba(reliefShadow, 0.34); ctx.lineWidth = W0 * 1.24; ctx.stroke();
          // 2) 泥条主体
          smoothStroke(seg, 0, 0);
          ctx.strokeStyle = colStr(reliefCol); ctx.lineWidth = W0; ctx.stroke();
          // 3) 下缘暗部
          smoothStroke(seg, 0, W0 * 0.26);
          ctx.strokeStyle = craftRgba(reliefShadow, 0.24); ctx.lineWidth = W0 * 0.30; ctx.stroke();
          // 4) 上缘高光：同釉凸起的圆润反光
          smoothStroke(seg, -W0 * 0.08, -W0 * 0.20);
          ctx.strokeStyle = craftRgba(reliefHi, 0.52); ctx.lineWidth = W0 * 0.36; ctx.stroke();
          ctx.restore();
        }
      }
    }
    // 镂空：瓶肩一圈透空小孔
    if (craftOn('loukong')) {
      var holes = 7, ht = 0.74;
      for (var hi = 0; hi < holes; hi++) {
        var hu = (hi + 0.5) / holes;
        var ph = surfaceProject(ht, hu, rot, height);
        if (!ph) continue;
        var hr = S * 0.026 * (0.6 + 0.4 * ph.f);
        ctx.beginPath();
        ctx.ellipse(ph.x, ph.y, hr, hr * 0.74, 0, 0, TAU);
        if (isClay) ctx.fillStyle = 'rgba(74,54,36,' + (0.6 * ph.f).toFixed(3) + ')';
        else ctx.fillStyle = 'rgba(8,14,12,' + (0.9 * ph.f).toFixed(3) + ')';
        ctx.fill();
        ctx.strokeStyle = isClay ? 'rgba(236,220,196,' + (0.3 * ph.f).toFixed(3) + ')' : 'rgba(236,244,236,' + (0.34 * ph.f).toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  function drawWheel(rot) {
    var wr = 0.78 * S, ry = wr * K;
    // 台下投影
    var sh = ctx.createRadialGradient(cx, floorY + ry * 0.7, 2, cx, floorY + ry * 0.7, wr * 1.25);
    sh.addColorStop(0, 'rgba(0,0,0,0.42)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.translate(cx, floorY + ry * 0.7);
    ctx.scale(1, 0.42);
    ctx.translate(-cx, -(floorY + ry * 0.7));
    ctx.fillStyle = sh;
    ctx.fillRect(cx - wr * 1.4, floorY + ry * 0.7 - wr * 1.4, wr * 2.8, wr * 2.8);
    ctx.restore();

    var wg = ctx.createLinearGradient(cx - wr, floorY - ry, cx + wr, floorY + ry);
    wg.addColorStop(0, '#3b453f');
    wg.addColorStop(0.55, '#2b342f');
    wg.addColorStop(1, '#1f2723');
    ctx.beginPath();
    ctx.ellipse(cx, floorY, wr, ry, 0, 0, TAU);
    ctx.fillStyle = wg;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(233,239,233,0.14)';
    ctx.stroke();

    // 同心转痕
    var rings = [0.84, 0.63, 0.42];
    for (var k = 0; k < rings.length; k++) {
      ctx.beginPath();
      ctx.ellipse(cx, floorY, wr * rings[k], ry * rings[k], 0, 0, TAU);
      ctx.strokeStyle = 'rgba(233,239,233,0.07)';
      ctx.stroke();
    }
    // 旋转刻线
    ctx.strokeStyle = 'rgba(233,239,233,0.11)';
    ctx.beginPath();
    for (var m = 0; m < 30; m++) {
      var a = rot + (m / 30) * TAU;
      var sa = Math.sin(a), ca = Math.cos(a);
      var r1 = wr * 0.7, r2 = wr * 0.87;
      ctx.moveTo(cx + r1 * sa, floorY + r1 * ca * K);
      ctx.lineTo(cx + r2 * sa, floorY + r2 * ca * K);
    }
    ctx.stroke();

    // 轮面上的泥浆水光
    var sr = Math.max(0.16, state.rad[0]) * S * 1.32;
    ctx.beginPath();
    ctx.ellipse(cx, floorY, sr, sr * K, 0, 0, TAU);
    ctx.strokeStyle = 'rgba(169,201,187,0.13)';
    ctx.lineWidth = Math.max(3, S * 0.016);
    ctx.stroke();
    ctx.lineWidth = 1;
  }

  function drawRingHint(j) {
    if (j < 0 || j > NR) return;
    var r = state.rad[j];
    var rr = r * S;
    var yc = floorY - (j / NR * state.height) * S;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, yc, rr, rr * K, 0, 0, TAU);
    ctx.strokeStyle = 'rgba(178,214,199,0.85)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (state.hover) {
      ctx.beginPath();
      ctx.arc(state.hover.x, state.hover.y, 5, 0, TAU);
      ctx.fillStyle = 'rgba(233,239,233,0.92)';
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCrackle(alpha, rot, O) {
    var col = (O && O.crackleTone) ? O.crackleTone : 'rgba(98,77,46,';
    var height = state.height;
    var frac = clamp((O && O.crackle) || 0, 0.05, 1);
    var type = O ? O.crackleType : '';
    var net = getCrackleNet(type);
    var edges = net.edges;
    var lw = net.spec.lw * (0.88 + 0.18 * frac);
    var maxN = Math.max(8, Math.ceil(edges.length * (0.24 + 0.76 * frac)));
    var strength = type === '冰裂纹' ? 0.58 : (type === '惊裂' ? 0.70 : 0.52);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // 哥窑风冰裂：先铺一层更细的浅金丝，再压深色铁线，形成金丝铁线的层次
    if (net.fine && type === '冰裂纹') {
      var fine = net.fine;
      var maxF = Math.max(8, Math.ceil(fine.length * (0.3 + 0.7 * frac)));
      for (var f = 0; f < fine.length && f < maxF; f++) {
        var fe = fine[f];
        var fdx = (fe.u2 - fe.u1) * 2, fdy = fe.t2 - fe.t1;
        var felen = Math.hypot(fdx, fdy) || 1e-4;
        var fnx = -fdy / felen, fny = fdx / felen;
        ctx.beginPath();
        var fpen = false, fsum = 0, fcnt = 0;
        for (var fk = 0; fk <= 3; fk++) {
          var fq = fk / 3;
          var fbump = 4 * fq * (1 - fq) * fe.bend;
          var ftt = fe.t1 + (fe.t2 - fe.t1) * fq + fny * fbump;
          var fuu = fe.u1 + (fe.u2 - fe.u1) * fq + (fnx * fbump) / 2;
          var fp = surfaceProject(ftt, fuu, rot, height);
          if (!fp) { fpen = false; continue; }
          fsum += fp.f; fcnt++;
          if (!fpen) { ctx.moveTo(fp.x, fp.y); fpen = true; }
          else ctx.lineTo(fp.x, fp.y);
        }
        if (!fcnt) continue;
        var fa = alpha * (fsum / fcnt) * 0.30 * frac * (0.4 + 0.6 * fe.op);
        if (fa < 0.02) continue;
        ctx.strokeStyle = 'rgba(196,154,92,' + fa.toFixed(3) + ')';
        ctx.lineWidth = Math.max(0.4, lw * 0.42);
        ctx.stroke();
      }
    }
    for (var n = 0; n < edges.length && n < maxN; n++) {
      var e = edges[n];
      var dx = (e.u2 - e.u1) * 2, dy = e.t2 - e.t1;
      var elen = Math.hypot(dx, dy) || 1e-4;
      var nx = -dy / elen, ny = dx / elen;
      ctx.beginPath();
      var pen = false, visSum = 0, visN = 0;
      for (var k = 0; k <= 4; k++) {
        var q = k / 4;
        var bump = 4 * q * (1 - q) * e.bend;
        var tt = e.t1 + (e.t2 - e.t1) * q + ny * bump;
        var uu = e.u1 + (e.u2 - e.u1) * q + (nx * bump) / 2;
        var p = surfaceProject(tt, uu, rot, height);
        if (!p) { pen = false; continue; }
        visSum += p.f; visN++;
        if (!pen) { ctx.moveTo(p.x, p.y); pen = true; }
        else ctx.lineTo(p.x, p.y);
      }
      if (!visN) continue;
      var a = alpha * (visSum / visN) * strength * (0.45 + 0.55 * frac) * e.op;
      if (a < 0.025) continue;
      ctx.strokeStyle = col + a.toFixed(3) + ')';
      ctx.lineWidth = lw * (0.8 + 0.35 * e.op);
      ctx.stroke();
    }
    ctx.restore();
  }
  function surfaceProject(t, u, rot, height) {
    t = clamp(t, 0, 1);
    var fj = t * NR;
    var j0 = Math.floor(fj), j1 = Math.min(NR, j0 + 1), fr = fj - j0;
    var r = state.rad[j0] * (1 - fr) + state.rad[j1] * fr;
    var a = u * TAU + rot;
    var sa = Math.sin(a), ca = Math.cos(a);
    var front = ca; // 正面程度
    if (front < 0.16) return null;
    var rr = r;
    var Xw = rr * sa, Zw = rr * ca;
    return {
      x: cx + Xw * S,
      y: floorY - t * height * S + Zw * S * K,
      f: smoothstep(0.16, 0.5, front)
    };
  }

  var EMBERS = (function() {
    var rnd = mulberry32(77123), arr = [];
    for (var k = 0; k < 18; k++) {
      arr.push({ sx: rnd(), ph: rnd(), sp: 0.55 + rnd() * 0.6, sz: 1 + rnd() * 1.4, sway: rnd() * TAU });
    }
    return arr;
  })();
  function drawEmbers(glow, height, now) {
    var tm = now * 0.001;
    ctx.save();
    for (var k = 0; k < EMBERS.length; k++) {
      var e = EMBERS[k];
      var u = ((tm * 0.34 * e.sp + e.ph) % 1);
      var y = floorY - 0.04 * S - u * (height * S + 0.32 * S);
      var spread = (0.3 + 0.5 * (1 - u)) * maxRad() * S;
      var x = cx + (e.sx * 2 - 1) * spread + Math.sin(u * 9 + e.sway) * 8;
      var a = glow * Math.sin(Math.PI * Math.min(1, u * 1.04)) * 0.72;
      if (a < 0.02) continue;
      ctx.beginPath();
      ctx.arc(x, y, e.sz, 0, TAU);
      ctx.fillStyle = 'rgba(255,186,112,' + a.toFixed(3) + ')';
      ctx.fill();
    }
    ctx.restore();
  }

/* ---------- 成器卡导出（v1.4.3 / 3D v1.0.2） ---------- */
  var QCC_W = 1080, QCC_H = 1440;
  var QCC_SERIF = '"Noto Serif SC","Noto Serif CJK SC","Source Han Serif SC","Songti SC","STSong","SimSun",serif';
  var QCC_SANS = '"Noto Sans SC","Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif';

  function qccFont(size, weight, sans) {
    return weight + ' ' + size + 'px ' + (sans ? QCC_SANS : QCC_SERIF);
  }
  function qccRoundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }
  function qccMeasure(g, text, spacing) {
    var w = 0, n = text.length;
    for (var i = 0; i < n; i++) w += g.measureText(text.charAt(i)).width;
    return w + spacing * Math.max(0, n - 1);
  }
  function qccText(g, text, x, y, size, weight, color, opts) {
    opts = opts || {};
    var spacing = opts.spacing || 0;
    var align = opts.align || 'left';
    g.font = qccFont(size, weight, !!opts.sans);
    g.fillStyle = color;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    if (!spacing) {
      g.textAlign = align;
      g.fillText(text, x, y);
      return;
    }
    var total = qccMeasure(g, text, spacing);
    var sx = align === 'center' ? x - total / 2 : (align === 'right' ? x - total : x);
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (ch !== ' ') g.fillText(ch, sx, y);
      sx += g.measureText(ch).width + spacing;
    }
  }
  function qccFit(g, text, maxW, size, minSize, weight, color, opts) {
    opts = opts || {};
    opts.spacing = opts.spacing || 0;
    var s = size;
    while (s > minSize) {
      g.font = qccFont(s, weight, !!opts.sans);
      if (qccMeasure(g, text, opts.spacing) <= maxW) break;
      s -= 1;
    }
    g.font = qccFont(s, weight, !!opts.sans);
    var t = text;
    if (qccMeasure(g, t, opts.spacing) > maxW) {
      while (t.length > 1 && qccMeasure(g, t + '…', opts.spacing) > maxW) t = t.slice(0, -1);
      t += '…';
    }
    qccText(g, t, opts.x, opts.y, s, weight, color, { spacing: opts.spacing, align: opts.align || 'left', sans: !!opts.sans });
  }
  function qccCN(n) {
    var d = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    if (n < 10) return d[n];
    if (n === 10) return '十';
    if (n < 20) return '十' + d[n - 10];
    if (n < 100) return d[Math.floor(n / 10)] + '十' + (n % 10 ? d[n % 10] : '');
    return String(n);
  }
  function qccYearCN(y) {
    var s = String(y), d = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'], out = '';
    for (var i = 0; i < s.length; i++) out += d[parseInt(s.charAt(i), 10)];
    return out;
  }
  function qccVertical(g, text, x, centerY, size, gap, color, lineColor) {
    var chars = [], i;
    for (i = 0; i < text.length; i++) if (text.charAt(i) !== ' ') chars.push(text.charAt(i));
    var total = chars.length * size + Math.max(0, chars.length - 1) * gap;
    var top = centerY - total / 2;
    if (lineColor) {
      g.strokeStyle = lineColor;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, top - 80); g.lineTo(x, top - 26);
      g.moveTo(x, top + total + 26); g.lineTo(x, top + total + 80);
      g.stroke();
    }
    g.font = qccFont(size, 500, false);
    g.fillStyle = color;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    var cy = top;
    for (i = 0; i < chars.length; i++) {
      g.fillText(chars[i], x, cy);
      cy += size + gap;
    }
  }

  function qccDrawPaper(g) {
    g.fillStyle = '#EFE6D2';
    g.fillRect(0, 0, QCC_W, QCC_H);
    // 暖纸中心提亮与四角压暗
    var vg = g.createRadialGradient(540, 650, 320, 540, 720, 980);
    vg.addColorStop(0, 'rgba(255,251,238,0.07)');
    vg.addColorStop(0.62, 'rgba(120,94,58,0)');
    vg.addColorStop(1, 'rgba(74,51,26,0.12)');
    g.fillStyle = vg;
    g.fillRect(0, 0, QCC_W, QCC_H);
    // 极淡 36px 网格
    g.strokeStyle = 'rgba(107,86,55,0.035)';
    g.lineWidth = 1;
    g.beginPath();
    for (var gx = 36; gx < QCC_W; gx += 36) { g.moveTo(gx + 0.5, 0); g.lineTo(gx + 0.5, QCC_H); }
    for (var gy = 36; gy < QCC_H; gy += 36) { g.moveTo(0, gy + 0.5); g.lineTo(QCC_W, gy + 0.5); }
    g.stroke();
    // 纸纤维（固定种子，每次导出一致）
    var rnd = mulberry32(20261227);
    for (var i = 0; i < 220; i++) {
      var fx = rnd() * QCC_W, fy = rnd() * QCC_H, fl = 6 + rnd() * 34;
      var ang = (rnd() < 0.55 ? 0 : Math.PI / 2) + (rnd() - 0.5) * 0.8;
      g.strokeStyle = rnd() < 0.5
        ? 'rgba(116,92,58,' + (0.025 + rnd() * 0.035).toFixed(3) + ')'
        : 'rgba(255,250,235,' + (0.04 + rnd() * 0.05).toFixed(3) + ')';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(fx, fy);
      g.lineTo(fx + Math.cos(ang) * fl, fy + Math.sin(ang) * fl);
      g.stroke();
    }
  }

  function qccModel() {
    var O = getOutcome();
    var G = GLAZES[state.glazeType] || GLAZES.fenqing;
    var glazeName = (O.colorName === '生烧微青' || O.colorName === '过火流釉') ? O.colorName : O.colorName + '釉';
    var shapeRaw = shapeName();
    var shapeLabel = shapeRaw.replace(/式小瓶$/, '小瓶').replace(/式$/, '');
    var titleDeco = craftOn('loukong') ? '镂空'
      : ((craftOn('dusu') && state.dusuTemplate === 'ear') ? '兽面耳'
        : (craftOn('loutai') ? '露胎' : ''));
    var mainTitle = glazeName + titleDeco + shapeLabel;
    var sigils = craftSigilList();
    var shown = sigils.slice(0, 4);
    if (sigils.length > 4) shown.push('另' + (sigils.length - 4) + '印');
    var sigilPart = sigils.length ? '【' + shown.join('·') + '】' : '';
    var style = O.style || '弟窑';
    var overline = '龙泉窑 · ' + style + (O.crackleType && O.crackleType !== '无开片' ? ' · ' + O.crackleType : '') + sigilPart;

    // 副题：先点出可数的点彩/镂空，再补其它装饰，过长只留前三项
    var pieces = [];
    if (state.dots && state.dots.length) pieces.push('点彩' + qccCN(state.dots.length) + '枚');
    if (craftOn('loukong')) pieces.push('镂空七孔');
    if (craftOn('dusu') && state.dusuTemplate === 'ear') pieces.push('兽面耳');
    if (craftOn('dusu') && state.dusuTemplate !== 'ear') pieces.push('泥条弦带');
    if (craftOn('loutai')) pieces.push('露胎');
    if (craftOn('duoci')) pieces.push('三浸三烧');
    else if (craftOn('sushao')) pieces.push('素烧');
    if (state.carveFlags.lotus) pieces.push('莲瓣纹');
    if (state.carveFlags.line) pieces.push('弦纹');
    if (state.carveFlags.free) pieces.push('刻划');
    if (state.carveFlags.print) pieces.push('印花');
    if (state.carveFlags.applique) pieces.push('贴花');
    if (!pieces.length) pieces.push('素面');
    if (pieces.length > 3) pieces = pieces.slice(0, 3).concat(['等']);
    var shapeStyle = /式/.test(shapeRaw) ? shapeRaw.replace(/式小瓶$/, '小瓶式') : shapeRaw.replace(/瓶$/, '') + '式';
    pieces.push(shapeStyle);
    var subtitle = pieces.join(' · ');

    var decoNames = carveSummary().split('、');
    var decoBrief = decoNames.length > 3 ? decoNames.slice(0, 3).join(' · ') + ' 等' : decoNames.join(' · ');
    var th = (O.thickness != null ? O.thickness : state.glazeThickness);
    var tier = th > 1.05 ? '厚釉' : (th > 0.55 ? '中釉' : '薄釉');
    var fe = Number(O.fe != null ? O.fe : G.fe).toFixed(2);
    var heightCm = (state.height * CM_PER_UNIT).toFixed(1);
    var bellyCm = (maxRad() * 2 * CM_PER_UNIT).toFixed(1);
    var year = qccYearCN(new Date().getFullYear());
    return {
      O: O,
      glazeName: glazeName,
      mainTitle: mainTitle,
      overline: overline,
      subtitle: subtitle,
      decoBrief: decoBrief,
      heightCm: heightCm,
      bellyCm: bellyCm,
      bellyText: '腹径 ' + bellyCm + ' cm',
      shapeName: shapeRaw,
      colorName: O.colorName || '',
      temp: O.temp,
      atmosphere: O.atmosphere,
      soak: O.soak.toFixed(1),
      cooling: O.coolingText || '',
      thick: Number(th).toFixed(1),
      fe: fe,
      tier: tier,
      crackle: O.crackleType || '无开片',
      is3d: !!(window.__QINGCI_3D__ || window.__QC3D_ACTIVE__),
      grade: O.grade || '',
      score: O.score,
      year: year,
      yearNum: new Date().getFullYear()
    };
  }

  function qccRecordModel(e) {
    e = e || {};
    var crafts = e.crafts || [];
    function has(n) { return crafts.indexOf(n) >= 0; }
    var rawColor = e.colorName || '青瓷';
    var glazeName = (rawColor === '生烧微青' || rawColor === '过火流釉') ? rawColor : rawColor + '釉';
    var shapeRaw = e.shape || '青瓷瓶';
    var shapeLabel = shapeRaw.replace(/式小瓶$/, '小瓶').replace(/式$/, '');
    var titleDeco = has('镂空') ? '镂空'
      : (has('兽面耳挂环') ? '兽面耳'
        : (has('露胎') ? '露胎' : ''));
    var mainTitle = glazeName + titleDeco + shapeLabel;
    var sigils = e.sigils || [];
    var shown = sigils.slice(0, 4);
    if (sigils.length > 4) shown.push('另' + (sigils.length - 4) + '印');
    var sigilPart = sigils.length ? '【' + shown.join('·') + '】' : '';
    var style = e.style || '弟窑';
    var crackle = e.crackleType || '无开片';
    var overline = '龙泉窑 · ' + style + (crackle !== '无开片' ? ' · ' + crackle : '') + sigilPart;

    var pieces = [];
    var dotsN = (e.dotPigments || []).length;
    if (dotsN) pieces.push('点彩' + qccCN(dotsN) + '枚');
    if (has('镂空')) pieces.push('镂空七孔');
    if (has('兽面耳挂环')) pieces.push('兽面耳');
    else if (has('泥条弦带')) pieces.push('泥条弦带');
    if (has('露胎')) pieces.push('露胎');
    if (has('多次施釉')) pieces.push('三浸三烧');
    else if (has('素烧')) pieces.push('素烧');
    var decor = e.decor || '';
    if (decor.indexOf('莲瓣纹') >= 0) pieces.push('莲瓣纹');
    if (decor.indexOf('弦纹') >= 0) pieces.push('弦纹');
    if (decor.indexOf('刻划') >= 0) pieces.push('刻划');
    if (decor.indexOf('印花') >= 0) pieces.push('印花');
    if (decor.indexOf('贴花') >= 0) pieces.push('贴花');
    if (!pieces.length) pieces.push('素面');
    if (pieces.length > 3) pieces = [pieces.slice(0, 2).join('、') + '等装饰'];
    var shapeStyle = /式/.test(shapeRaw) ? shapeRaw.replace(/式小瓶$/, '小瓶式') : shapeRaw.replace(/瓶$/, '') + '式';
    pieces.push(shapeStyle);
    var subtitle = pieces.join(' · ');

    var decoNames = (decor || '素面').split('、');
    var decoBrief = decoNames.length > 3 ? decoNames.slice(0, 3).join(' · ') + ' 等' : decoNames.join(' · ');
    var th = Number(e.glazeThickness != null ? e.glazeThickness : 0.8);
    var tier = th > 1.05 ? '厚釉' : (th > 0.55 ? '中釉' : '薄釉');
    var fe = Number(e.fe != null ? e.fe : 0).toFixed(2);
    var fire = e.fire || {};
    var ts = e.ts || Date.now();
    var yr = new Date(ts).getFullYear();
    var heightCm = e.heightCm || '—';
    var bellyCm = e.bellyCm || '';
    return {
      O: null,
      colorName: e.colorName || '',
      shapeName: shapeRaw,
      glazeName: glazeName,
      mainTitle: mainTitle,
      overline: overline,
      subtitle: subtitle,
      decoBrief: decoBrief,
      heightCm: heightCm,
      bellyCm: bellyCm,
      bellyText: bellyCm ? ('腹径 ' + bellyCm + ' cm') : '腹径 未记录',
      temp: fire.temp != null ? fire.temp : '—',
      atmosphere: fire.atmosphere || '—',
      soak: Number(fire.soak || 0).toFixed(1),
      cooling: coolingLabel(Number(fire.cooling || 0)),
      thick: th.toFixed(1),
      fe: fe,
      tier: tier,
      crackle: crackle,
      is3d: e.is3d != null ? !!e.is3d : !!(window.__QINGCI_3D__ || window.__QC3D_ACTIVE__),
      grade: e.grade || '普品',
      score: e.score != null ? e.score : 0,
      year: qccYearCN(yr),
      yearNum: yr
    };
  }

  function qccDrawRecordPhoto(g, img, entry) {
    var pw = 430, ph = 550, px = 540 - pw / 2, py = 239;
    // 纸卡相框：外圈暖白卡纸 + 轻投影，让历史缩略图像一张存档照片
    g.save();
    g.shadowColor = 'rgba(22,36,27,0.26)';
    g.shadowBlur = 30;
    g.shadowOffsetY = 14;
    g.fillStyle = '#F7F0E0';
    qccRoundRect(g, px - 11, py - 11, pw + 22, ph + 22, 12);
    g.fill();
    g.restore();
    g.strokeStyle = 'rgba(54,76,61,0.34)';
    g.lineWidth = 1;
    qccRoundRect(g, px - 11.5, py - 11.5, pw + 23, ph + 23, 12);
    g.stroke();
    g.save();
    qccRoundRect(g, px, py, pw, ph, 5);
    g.clip();
    if (img && img.width && img.height) {
      var s = Math.max(pw / img.width, ph / img.height);
      var dw = img.width * s, dh = img.height * s;
      g.drawImage(img, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
    } else {
      var bg = g.createLinearGradient(0, py, 0, py + ph);
      bg.addColorStop(0, '#22302a');
      bg.addColorStop(1, '#111916');
      g.fillStyle = bg;
      g.fillRect(px, py, pw, ph);
      qccText(g, '青', 540, py + ph / 2 + 42, 128, 500, 'rgba(220,235,225,0.24)', { align: 'center' });
    }
    g.restore();
    g.strokeStyle = 'rgba(28,44,35,0.55)';
    g.lineWidth = 1;
    qccRoundRect(g, px + 0.5, py + 0.5, pw - 1, ph - 1, 5);
    g.stroke();
    qccText(g, '制作记录 · ' + fmtTime(entry.ts), 540, 832, 12.5, 500, '#6C7B6E', { spacing: 1.8, align: 'center', sans: true });
  }

  function qccDrawVaseFrom2D(g, dx, dy, dw, dh, sc) {
    // 用瓶身轮廓裁出 2D 主画布中的瓶身，避免把深色背景与陶轮带进宣纸卡
    var rTop = state.rad[NR], r0 = state.rad[0], hPx = state.height * S;
    var topCy = floorY - hPx;
    var rxTop = rTop * S, ryTop = rxTop * K;
    var rx0 = r0 * S, ry0 = rx0 * K;
    g.save();
    g.translate(dx, dy);
    g.scale(sc, sc);
    g.beginPath();
    g.moveTo(cx - rxTop, topCy);
    var j;
    for (j = NR - 1; j >= 0; j--) {
      g.lineTo(cx - state.rad[j] * S, floorY - (j / NR) * hPx);
    }
    g.ellipse(cx, floorY, rx0, ry0, 0, Math.PI, 0, true);
    for (j = 1; j <= NR; j++) {
      g.lineTo(cx + state.rad[j] * S, floorY - (j / NR) * hPx);
    }
    g.ellipse(cx, topCy, rxTop, ryTop, 0, 0, Math.PI, true);
    g.closePath();
    g.clip();
    g.drawImage(canvas, 0, 0, canvas.width, canvas.height, 0, 0, W, H);
    g.restore();
  }

  function qccDrawVase(g, dx, dy, dw, dh, sc) {
    if (window.__QC3D_ACTIVE__ && typeof draw3DVaseOverlay === 'function') {
      // 3D 的 #glCanvas3d 是透明底，只含瓶身；按同一投影叠加
      draw3DVaseOverlay(g, dx, dy, dw, dh);
      return;
    }
    qccDrawVaseFrom2D(g, dx, dy, dw, dh, sc);
  }

  function qccRenderCard(record, recordImg) {
    var oc = document.createElement('canvas');
    oc.width = QCC_W; oc.height = QCC_H;
    var g = oc.getContext('2d');
    if (!g) return null;
    var M = record ? qccRecordModel(record) : qccModel();
    var O = M.O || null;

    // 1) 宣纸底与双线纸框
    qccDrawPaper(g);
    g.strokeStyle = 'rgba(55,73,60,0.45)'; g.lineWidth = 1;
    g.strokeRect(30.5, 30.5, QCC_W - 61, QCC_H - 61);
    g.strokeStyle = 'rgba(55,73,60,0.18)';
    g.strokeRect(38.5, 38.5, QCC_W - 77, QCC_H - 77);

    // 2) 顶部品牌与档案签
    g.fillStyle = '#A8322A';
    g.fillRect(76, 63, 10, 54);
    qccText(g, '青瓷制作工坊', 101, 95, 30, 700, '#1E2D25', { spacing: 4.5 });
    qccText(g, M.is3d ? 'QINGCI WORKSHOP · 3D' : 'QINGCI WORKSHOP', 102, 122, 10.5, 500, '#647266', { spacing: 3.6, sans: true });
    // 右上档案签
    g.fillStyle = 'rgba(248,242,226,0.35)';
    g.fillRect(852, 64, 154, 46);
    g.strokeStyle = 'rgba(54,76,61,0.52)'; g.lineWidth = 1;
    g.strokeRect(852.5, 64.5, 153, 45);
    qccText(g, '成器卡', 929, 86, 16, 600, '#263A2F', { spacing: 4.2, align: 'center' });
    qccText(g, 'ARCHIVE CARD', 929, 101, 8.5, 500, '#6C7B6E', { spacing: 1.9, align: 'center', sans: true });
    // 顶部分隔细线 + 朱红短线
    var tr = g.createLinearGradient(76, 0, 1006, 0);
    tr.addColorStop(0, 'rgba(45,64,51,0.55)');
    tr.addColorStop(0.65, 'rgba(45,64,51,0.24)');
    tr.addColorStop(1, 'rgba(45,64,51,0.05)');
    g.fillStyle = tr; g.fillRect(76, 156, 930, 1);
    g.fillStyle = '#A8322A'; g.fillRect(76, 155, 58, 3);

    // 3) 主视觉：淡墨「青」、月轮、左右竖题
    g.save();
    g.translate(110, 576);
    g.rotate(-6 * Math.PI / 180);
    g.font = '320px "Kaiti SC","STKaiti","KaiTi",' + QCC_SERIF;
    g.fillStyle = 'rgba(51,78,60,0.065)';
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillText('青', 0, 0);
    g.restore();

    var mcx = 540, mcy = 535, mr = 325;
    var mg = g.createRadialGradient(455, 445, 20, mcx, mcy, mr);
    mg.addColorStop(0, '#E7EEE0');
    mg.addColorStop(0.26, '#DDE8D6');
    mg.addColorStop(0.52, '#CFDFCF');
    mg.addColorStop(0.78, '#BFD3C2');
    mg.addColorStop(1, '#B5CBBB');
    g.beginPath(); g.arc(mcx, mcy, mr, 0, Math.PI * 2);
    g.fillStyle = mg; g.fill();
    g.strokeStyle = 'rgba(48,79,62,0.22)'; g.lineWidth = 1;
    g.beginPath(); g.arc(mcx, mcy, mr + 19, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,250,238,0.42)';
    g.beginPath(); g.arc(mcx, mcy, mr - 16, 0, Math.PI * 2); g.stroke();
    // 月轮内缘柔光
    var mg2 = g.createRadialGradient(mcx, mcy, mr * 0.74, mcx, mcy, mr);
    mg2.addColorStop(0, 'rgba(255,252,240,0)');
    mg2.addColorStop(1, 'rgba(255,252,240,0.16)');
    g.beginPath(); g.arc(mcx, mcy, mr, 0, Math.PI * 2);
    g.fillStyle = mg2; g.fill();

    // 月轮下缘釉色水影
    g.save();
    g.translate(540, 810); g.scale(1, 0.282);
    var wg = g.createRadialGradient(0, 0, 10, 0, 0, 227);
    wg.addColorStop(0, 'rgba(40,69,52,0.13)');
    wg.addColorStop(1, 'rgba(40,69,52,0)');
    g.beginPath(); g.arc(0, 0, 227, 0, Math.PI * 2); g.fillStyle = wg; g.fill();
    g.restore();

    qccVertical(g, '龙泉窑 · 弟窑', 79, 452, 18, 13, '#5D7062', 'rgba(63,86,70,0.34)');
    qccVertical(g, M.year + ' · 成器', 1001, 452, 18, 13, '#5D7062', 'rgba(63,86,70,0.34)');

    if (record) {
      qccDrawRecordPhoto(g, recordImg, record);
    } else {
      // 瓶身投影与接触阴影
      var srcTop = floorY - state.height * S - state.rad[NR] * S * K;
      var srcBot = floorY + state.rad[0] * S * K;
      var targetH = 600, targetCy = 523;
      var sc = targetH / Math.max(40, (srcBot - srcTop));
      var dx = 540 - cx * sc;
      var dy = targetCy - ((srcTop + srcBot) / 2) * sc;
      var dw = W * sc, dh = H * sc;
      var botY = targetCy + targetH / 2 - 11;
      g.save();
      g.translate(540, botY); g.scale(1, 0.125);
      var shg = g.createRadialGradient(0, 0, 8, 0, 0, 216);
      shg.addColorStop(0, 'rgba(20,39,29,0.40)');
      shg.addColorStop(0.42, 'rgba(28,49,37,0.24)');
      shg.addColorStop(1, 'rgba(36,60,45,0)');
      g.beginPath(); g.arc(0, 0, 216, 0, Math.PI * 2); g.fillStyle = shg; g.fill();
      g.restore();
      g.save();
      g.translate(540, botY + 5); g.scale(1, 0.058);
      var shc = g.createRadialGradient(0, 0, 4, 0, 0, 138);
      shc.addColorStop(0, 'rgba(13,25,18,0.55)');
      shc.addColorStop(0.55, 'rgba(20,36,27,0.20)');
      shc.addColorStop(1, 'rgba(20,36,27,0)');
      g.beginPath(); g.arc(0, 0, 138, 0, Math.PI * 2); g.fillStyle = shc; g.fill();
      g.restore();

      qccDrawVase(g, dx, dy, dw, dh, sc);
    }

    // 4) 标题、窑评印章
    qccFit(g, M.overline, 800, 18, 12, 500, '#5D6E62', { x: 540, y: 902, spacing: 5.5, align: 'center' });
    qccFit(g, M.mainTitle, 700, 66, 42, 700, '#1B2922', { x: 540, y: 982, spacing: 3.6, align: 'center' });
    qccFit(g, M.subtitle, 760, 24, 16, 500, '#40574A', { x: 540, y: 1039, spacing: 3.1, align: 'center' });

    // 朱红「珍品」印章
    g.save();
    g.translate(952, 976); g.rotate(-2 * Math.PI / 180);
    g.fillStyle = '#A8322A';
    qccRoundRect(g, -38, -38, 76, 76, 3); g.fill();
    g.strokeStyle = 'rgba(247,236,221,0.25)'; g.lineWidth = 3;
    qccRoundRect(g, -34, -34, 68, 68, 1); g.stroke();
    g.fillStyle = '#F7ECDD';
    g.font = qccFont(27, 700, false);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(M.grade.charAt(0) || '', 0, -14);
    g.fillText(M.grade.charAt(1) || '', 0, 15);
    g.restore();
    qccText(g, '窑评 ' + M.score + ' 分', 952, 1040, 11, 400, '#75625A', { spacing: 0.9, align: 'center', sans: true });

    // 细分隔线 + 朱红菱形节点
    var hl = g.createLinearGradient(116, 0, 964, 0);
    hl.addColorStop(0, 'rgba(54,73,60,0)');
    hl.addColorStop(0.18, 'rgba(54,73,60,0.42)');
    hl.addColorStop(0.82, 'rgba(54,73,60,0.42)');
    hl.addColorStop(1, 'rgba(54,73,60,0)');
    g.fillStyle = hl; g.fillRect(116, 1100, 848, 1);
    g.save(); g.translate(540, 1100); g.rotate(Math.PI / 4);
    g.fillStyle = '#A8322A'; g.fillRect(-3.5, -3.5, 7, 7);
    g.restore();

    // 5) 四栏器物数据
    var cols = [96, 277.5, 492.4, 780.1];
    var colMax = [150, 183, 256, 206];
    var sepX = [261.5, 476.4, 764.1];
    var metrics = [
      { label: '器形', value: M.shapeName || shapeName(), thin: M.decoBrief },
      { label: '尺寸', value: '高 ' + M.heightCm + ' cm', thin: M.bellyText || ('腹径 ' + M.bellyCm + ' cm') },
      { label: '窑火', value: M.temp + '°C · ' + M.atmosphere, thin: '保温 ' + M.soak + ' h · ' + M.cooling },
      { label: '釉层', value: M.thick + ' mm · Fe ' + M.fe + '%', thin: M.tier + ' · ' + M.crackle }
    ];
    for (var si = 0; si < sepX.length; si++) {
      g.fillStyle = 'rgba(54,73,60,0.26)';
      g.fillRect(Math.round(sepX[si]) + 0.5, 1130, 1, 90);
    }
    for (var mi = 0; mi < metrics.length; mi++) {
      qccText(g, metrics[mi].label, cols[mi], 1141, 12, 500, '#748275', { spacing: 3.2, sans: true });
      qccFit(g, metrics[mi].value, colMax[mi], 20.5, 15, 600, '#24372C', { x: cols[mi], y: 1178, spacing: 0.3 });
      qccFit(g, metrics[mi].thin, colMax[mi], 18, 13, 500, '#4B5F53', { x: cols[mi], y: 1210, spacing: 0.4 });
    }

    // 6) 落款
    g.fillStyle = 'rgba(48,68,55,0.34)'; g.fillRect(76, 1268, 930, 1);
    qccText(g, '一抔土，一泓青', 76, 1318, 29, 600, '#203128', { spacing: 3.2 });
    qccText(g, M.is3d ? '青瓷制作工坊 · 3D 重制版' : '青瓷制作工坊 · 经典版', 76, 1352, 12, 400, '#65756A', { spacing: 1.9, sans: true });
    qccText(g, '数字仿烧 · 非文物复刻', 1004, 1328, 11.5, 400, '#6A786D', { spacing: 1.5, align: 'right', sans: true });
    qccText(g, 'QINGCI ATELIER / ' + (M.yearNum || new Date().getFullYear()), 1004, 1352, 9, 500, '#859084', { spacing: 2.2, align: 'right', sans: true });
    return { canvas: oc, outcome: O };
  }

  function qccDownload(oc, colorName) {
    var name = '青瓷-' + (colorName || '成器') + '-成器卡.png';
    if (oc.toBlob) {
      oc.toBlob(function(blob) {
        if (!blob) return;
        var a = document.createElement('a');
        var url = URL.createObjectURL(blob);
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function() { URL.revokeObjectURL(url); }, 4000);
      }, 'image/png');
    } else {
      var a2 = document.createElement('a');
      a2.href = oc.toDataURL('image/png');
      a2.download = name;
      document.body.appendChild(a2);
      a2.click();
      a2.remove();
    }
  }

  var qccToastTimer = 0;
  function qccShowToast(msg) {
    try {
      var el = document.getElementById('qccExportToast');
      if (!el) {
        el = document.createElement('div');
        el.id = 'qccExportToast';
        el.setAttribute('role', 'status');
        el.setAttribute('aria-live', 'polite');
        var s = el.style;
        s.position = 'fixed';
        s.left = '50%';
        s.bottom = 'calc(env(safe-area-inset-bottom, 0px) + 96px)';
        s.transform = 'translateX(-50%)';
        s.maxWidth = '84vw';
        s.zIndex = '9999';
        s.padding = '10px 18px';
        s.borderRadius = '999px';
        s.background = 'rgba(14,24,21,.94)';
        s.color = '#eef5ee';
        s.font = '500 13px/1.4 -apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC",sans-serif';
        s.textAlign = 'center';
        s.whiteSpace = 'nowrap';
        s.overflow = 'hidden';
        s.textOverflow = 'ellipsis';
        s.border = '1px solid rgba(169,201,187,.45)';
        s.boxShadow = '0 8px 24px rgba(0,0,0,.32)';
        s.pointerEvents = 'none';
        s.opacity = '0';
        s.transition = 'opacity .18s ease';
        document.body.appendChild(el);
      }
      el.textContent = msg;
      el.style.opacity = '1';
      if (qccToastTimer) clearTimeout(qccToastTimer);
      qccToastTimer = setTimeout(function() { el.style.opacity = '0'; }, 2400);
    } catch (err) {}
  }

  function qccSaveToXHS(oc, colorName, onDone) {
    var mini = window.xhs && window.xhs.miniTool;
    if (!mini || typeof mini.saveImageToPhotosAlbum !== 'function') return false;
    var dataUrl;
    try { dataUrl = oc.toDataURL('image/png'); } catch (err) { return false; }
    function savePath(fp) {
      try { return Promise.resolve(mini.saveImageToPhotosAlbum({ filePath: fp })); }
      catch (err) { return Promise.reject(err); }
    }
    var chain;
    try {
      chain = (typeof mini.writeTempFile === 'function')
        ? Promise.resolve(mini.writeTempFile({ data: dataUrl }))
        : Promise.resolve(dataUrl);
    } catch (err) {
      chain = Promise.resolve(dataUrl);
    }
    Promise.resolve(chain).then(function(res) {
      var fp = res && res.filePath ? res.filePath : res;
      if (!fp || typeof fp !== 'string') fp = dataUrl;
      return savePath(fp);
    }).catch(function() {
      // writeTempFile 失败或临时文件不可用时，直接以 data URL 再存一次
      return savePath(dataUrl);
    }).then(function() {
      if (typeof onDone === 'function') onDone(true);
    }, function() {
      if (typeof onDone === 'function') onDone(false);
    });
    return true;
  }

  function qccDeliverCard(oc, colorName) {
    if (qccSaveToXHS(oc, colorName, function(ok) {
      qccShowToast(ok ? '成器卡已存入相册' : '保存失败，请重试');
    })) return;
    qccDownload(oc, colorName);
    qccShowToast('成器卡已开始下载');
  }

  function saveImage() {
    if (!ctx) return;
    try {
      var packed = qccRenderCard();
      if (!packed) { qccShowToast('保存失败，请重试'); return; }
      var oc = packed.canvas;
      var R = packed.outcome || {};
      qccDeliverCard(oc, R.colorName);
    } catch (err) {
      qccShowToast('保存失败，请重试');
    }
  }

  function saveRecordImage(entry, btn) {
    if (!entry || (btn && btn.getAttribute('data-busy') === '1')) return;
    if (btn) {
      btn.setAttribute('data-busy', '1');
      btn.disabled = true;
      btn.textContent = '保存中…';
    }
    function release() {
      if (!btn) return;
      btn.disabled = false;
      btn.removeAttribute('data-busy');
      btn.textContent = '保存图片';
    }
    function finish(ok) {
      if (!ok) qccShowToast('保存失败，请重试');
      setTimeout(release, 260);
    }
    var img = new Image();
    img.onload = function() {
      try {
        var packed = qccRenderCard(entry, img);
        if (!packed) { finish(false); return; }
        qccDeliverCard(packed.canvas, entry.colorName || '成器');
        finish(true);
      } catch (err) {
        finish(false);
      }
    };
    img.onerror = function() {
      try {
        var packed0 = qccRenderCard(entry, null);
        if (!packed0) { finish(false); return; }
        qccDeliverCard(packed0.canvas, entry.colorName || '成器');
        finish(true);
      } catch (err) {
        finish(false);
      }
    };
    var src = entry.thumb || '';
    if (!src) {
      try {
        var packed1 = qccRenderCard(entry, null);
        if (!packed1) { finish(false); return; }
        qccDeliverCard(packed1.canvas, entry.colorName || '成器');
        finish(true);
      } catch (err) {
        finish(false);
      }
      return;
    }
    img.src = src;
  }

  /* ---------- 青瓷图鉴界面 ---------- */
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtTime(ts) {
    var d = new Date(ts || Date.now());
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate())
      + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  var qcModalView = null;
  var qcScrollPos = { atlas: 0, records: 0 };
  var qcBackPending = false;
  function qcGoBack() {
    if (qcBackPending) return;
    qcBackPending = true;
    setTimeout(function() { qcBackPending = false; }, 600);
    history.back();
  }
  function qcAtlasPanel() { return atlasModal ? atlasModal.querySelector('.atlas-panel') : null; }
  function qcRecordsPanel() { return recordsModal ? recordsModal.querySelector('.records-panel') : null; }
  function qcAtlasSnapshot() {
    return { category: state.atlasCategory || 'all', filter: state.atlasFilter || null, search: state.atlasSearch || '', limit: state.atlasLimit || ATLAS_PAGE };
  }
  function qcApplyAtlasSnapshot(s) {
    if (!s) return;
    state.atlasCategory = s.category || 'all';
    state.atlasFilter = s.filter || null;
    state.atlasSearch = s.search || '';
    state.atlasLimit = s.limit || ATLAS_PAGE;
  }
  function qcRecordsSnapshot() {
    return { category: state.recordsCategory || 'all', filter: state.recordsFilter || null, search: state.recordsSearch || '', limit: state.recordsLimit || ATLAS_PAGE };
  }
  function qcApplyRecordsSnapshot(s) {
    if (!s) return;
    state.recordsCategory = s.category || 'all';
    state.recordsFilter = s.filter || null;
    state.recordsSearch = s.search || '';
    state.recordsLimit = s.limit || ATLAS_PAGE;
  }
  function qcState() { try { return history.state || null; } catch (err) { return null; } }
  function qcPushHistory(view, from, snapshot) {
    try {
      var st = { qcView: view };
      if (from) st.qcFrom = from;
      if (view === 'atlas') st.qcAtlas = snapshot || qcAtlasSnapshot();
      if (view === 'records') st.qcRecords = snapshot || qcRecordsSnapshot();
      history.pushState(st, '');
    } catch (err) {}
  }
  function qcUpdateCurrentSnapshot(view) {
    try {
      var st = history.state;
      if (!st || st.qcView !== view) return;
      if (view === 'atlas') st.qcAtlas = qcAtlasSnapshot();
      if (view === 'records') st.qcRecords = qcRecordsSnapshot();
      history.replaceState(st, '');
    } catch (err) {}
  }
  function qcSyncNavUi() {
    var st = qcState();
    var onAtlas = !!(atlasModal && !atlasModal.hidden);
    var onRecords = !!(recordsModal && !recordsModal.hidden);
    var from = st && st.qcView ? st.qcFrom : null;
    if (atlasToRecords) atlasToRecords.hidden = !!(onAtlas && from === 'records');
    if (recordsToAtlas) recordsToAtlas.hidden = !!(onRecords && from === 'atlas');
    if (atlasClose) atlasClose.textContent = (onAtlas && from === 'records') ? '返回记录' : '关闭';
    if (recordsClose) recordsClose.textContent = (onRecords && from === 'atlas') ? '返回图鉴' : '关闭';
  }
  function qcHideAtlasOnly() {
    if (!atlasModal) return;
    atlasModal.hidden = true;
    document.body.classList.remove('is-atlas-open');
    if (qcModalView === 'atlas') qcModalView = null;
  }
  function qcHideRecordsOnly() {
    if (!recordsModal) return;
    recordsSelecting = false;
    clearRecordsSelection();
    if (recordsToast) recordsToast.hidden = true;
    recordsModal.hidden = true;
    document.body.classList.remove('is-records-open');
    if (qcModalView === 'records') qcModalView = null;
  }
  function qcRestorePanelScroll(panel, pos) {
    if (!panel) return;
    panel.scrollTop = pos || 0;
    setTimeout(function() { try { panel.scrollTop = pos || 0; } catch (err) {} }, 0);
  }
  function qcCloseByHistoryOrHide(panel, hideFn) {
    var st = qcState();
    if (st && st.qcView && panel && !panel.hidden) { history.back(); return; }
    hideFn();
  }
  function openAtlas(opts) {
    opts = (opts && typeof opts === 'object' && !opts.target) ? opts : {};
    if (!atlasModal) return;
    if (opts.fromPop) {
      if (opts.snapshot) qcApplyAtlasSnapshot(opts.snapshot);
      renderAtlas();
      atlasModal.hidden = false;
      document.body.classList.add('is-atlas-open');
      qcModalView = 'atlas';
      qcSyncNavUi();
      qcRestorePanelScroll(qcAtlasPanel(), qcScrollPos.atlas);
      return;
    }
    if (!atlasModal.hidden) return;
    var cameFromRecords = !!(recordsModal && !recordsModal.hidden);
    if (cameFromRecords) {
      var rp = qcRecordsPanel();
      if (rp) qcScrollPos.records = rp.scrollTop || 0;
      qcUpdateCurrentSnapshot('records');
      qcHideRecordsOnly();
    }
    if (workshopModal && !workshopModal.hidden) closeWorkshop();
    if (shortcutModal && !shortcutModal.hidden) closeShortcut();
    renderAtlas();
    atlasModal.hidden = false;
    document.body.classList.add('is-atlas-open');
    qcModalView = 'atlas';
    qcScrollPos.atlas = 0;
    qcRestorePanelScroll(qcAtlasPanel(), 0);
    qcPushHistory('atlas', cameFromRecords ? 'records' : null);
    qcSyncNavUi();
    setTimeout(function() { try { atlasClose.focus(); } catch (err) {} }, 30);
  }
  function closeAtlas(opts) {
    opts = (opts && typeof opts === 'object' && !opts.target) ? opts : {};
    if (!atlasModal || atlasModal.hidden) return;
    if (!opts.fromPop && !opts.silent) {
      var st = qcState();
      if (st && st.qcView === 'atlas') {
        qcUpdateCurrentSnapshot('atlas');
        qcGoBack();
        return;
      }
    }
    qcHideAtlasOnly();
    qcSyncNavUi();
    try { atlasOpen.focus(); } catch (err) {}
  }
  function atlasEntryCrafts(e) {
    if (e && e.crafts && e.crafts.length) return e.crafts.slice(0);
    var decor = e && e.decor;
    if (!decor || decor === '素面') return [];
    var arr = String(decor).split(/[、,，]/), out = [];
    for (var i = 0; i < arr.length; i++) {
      var v = arr[i];
      if (v && v !== '素面' && out.indexOf(v) < 0) out.push(v);
    }
    return out;
  }
  function atlasEntryMode(e) {
    if (e && e.modeLabel) return e.modeLabel;
    if (e && e.mode === 'experiment') return '窑火实验';
    if (e && e.mode === 'decor') return '装饰工坊';
    return '经典五步';
  }
  function atlasCatLabel(id) {
    for (var i = 0; i < ATLAS_CATS.length; i++) if (ATLAS_CATS[i].id === id) return ATLAS_CATS[i].label;
    return '';
  }
  function atlasOptionList(cat) {
    var counts = {};
    function add(v) { if (v) counts[v] = (counts[v] || 0) + 1; }
    state.atlas.forEach(function(e) {
      if (!e) return;
      if (cat === 'glaze') add(e.colorName);
      else if (cat === 'shape') add(e.shape);
      else if (cat === 'craft') {
        var cs = atlasEntryCrafts(e);
        if (!cs.length) add('素面');
        else for (var j = 0; j < cs.length; j++) add(cs[j]);
      } else if (cat === 'grade') add(e.grade);
      else if (cat === 'mode') add(atlasEntryMode(e));
    });
    var order = [];
    if (cat === 'glaze') order = SPECIES_ORDER.concat(['生烧微青', '过火流釉']);
    else if (cat === 'shape') {
      for (var k in PRESETS) if (Object.prototype.hasOwnProperty.call(PRESETS, k)) order.push(PRESETS[k].label);
      order = order.concat(['直筒式小瓶', '梅瓶式', '丰肩瓶', '鼓腹式', '小口瓶']);
    } else if (cat === 'craft') order = ATLAS_CRAFT_ORDER;
    else if (cat === 'grade') order = ['珍品', '佳作', '普品', '窑病'];
    else if (cat === 'mode') order = ['经典五步', '装饰工坊', '窑火实验'];
    var out = [];
    for (var i = 0; i < order.length; i++) if (counts[order[i]] && out.indexOf(order[i]) < 0) out.push(order[i]);
    var extra = Object.keys(counts);
    for (var j = 0; j < extra.length; j++) if (out.indexOf(extra[j]) < 0) out.push(extra[j]);
    return out.map(function(v) { return { value: v, count: counts[v] }; });
  }
  function atlasEntryMatches(e, cat, value) {
    if (!e) return false;
    if (cat === 'glaze') return e.colorName === value;
    if (cat === 'shape') return e.shape === value;
    if (cat === 'grade') return e.grade === value;
    if (cat === 'mode') return atlasEntryMode(e) === value;
    if (cat === 'craft') {
      var cs = atlasEntryCrafts(e);
      if (value === '素面') return cs.length === 0;
      return cs.indexOf(value) >= 0;
    }
    return true;
  }
  function atlasSearchText(e) {
    var parts = [e.name || '', e.category || '', e.shape || '', e.decor || '', e.colorName || '',
      e.glazeName || '', e.grade || '', atlasEntryMode(e), e.style || '', e.crackleType || ''];
    var cs = atlasEntryCrafts(e);
    for (var i = 0; i < cs.length; i++) parts.push(cs[i]);
    if (e.sigils && e.sigils.length) for (var j = 0; j < e.sigils.length; j++) parts.push(e.sigils[j]);
    var fire = e.fire || {};
    if (fire.atmosphere) parts.push(fire.atmosphere);
    return parts.join(' ').toLowerCase();
  }
  function atlasFilteredList() {
    var q = (state.atlasSearch || '').replace(/^\s+|\s+$/g, '').toLowerCase();
    var terms = q ? q.split(/\s+/) : [];
    return state.atlas.filter(function(e) {
      if (!e) return false;
      if (state.atlasCategory !== 'all' && state.atlasFilter && !atlasEntryMatches(e, state.atlasCategory, state.atlasFilter)) return false;
      if (terms.length) {
        var hay = atlasSearchText(e);
        for (var i = 0; i < terms.length; i++) if (hay.indexOf(terms[i]) < 0) return false;
      }
      return true;
    });
  }
  function createGuideCard(catId, guide, val, num, active, jump) {
    var gc = document.createElement('button');
    gc.type = 'button';
    gc.className = 'guide-card' + (num ? ' is-seen' : '') + (active ? ' is-active' : '');
    gc.setAttribute('data-guide-cat', catId);
    gc.setAttribute('data-guide-value', val);
    gc.setAttribute('aria-pressed', active ? 'true' : 'false');
    gc.disabled = !num;
    var gico = document.createElement('span');
    gico.className = 'guide-ico';
    renderGuideIcon(gico, catId, val);
    var gname = document.createElement('span');
    gname.className = 'guide-name';
    gname.textContent = val;
    var gmetaTxt = (guide.metas && guide.metas[val]) ? guide.metas[val] : (guide.meta || '');
    gc.appendChild(gico); gc.appendChild(gname);
    if (gmetaTxt) {
      var gmeta = document.createElement('span');
      gmeta.className = 'guide-meta';
      gmeta.textContent = gmetaTxt;
      gc.appendChild(gmeta);
    }
    var ghint = document.createElement('span');
    ghint.className = 'guide-hint';
    ghint.textContent = (guide.hints && guide.hints[val]) || '';
    gc.appendChild(ghint);
    var gstate = document.createElement('span');
    gstate.className = 'guide-state';
    gstate.textContent = num ? ('已藏 ' + num + ' 件 · 查看记录') : '尚未集得';
    gc.appendChild(gstate);
    if (num) {
      gc.addEventListener('click', function() {
        openRecords(catId, val);
      });
    }
    return gc;
  }

  function atlasTerms() {
    var q = (state.atlasSearch || '').replace(/^\s+|\s+$/g, '').toLowerCase();
    return q ? q.split(/\s+/) : [];
  }
  function textMatchesTerms(text, terms) {
    if (!terms.length) return true;
    var hay = String(text || '').toLowerCase();
    for (var i = 0; i < terms.length; i++) if (hay.indexOf(terms[i]) < 0) return false;
    return true;
  }
  function filterGuideGrid(grid, terms) {
    if (!grid) return 0;
    var cards = grid.querySelectorAll('.guide-card');
    var visible = 0;
    var activeFilter = state.atlasCategory !== 'all' && state.atlasCategory !== 'glaze' ? state.atlasFilter : null;
    Array.prototype.forEach.call(cards, function(card) {
      var val = card.getAttribute('data-guide-value') || '';
      var ok = textMatchesTerms(card.textContent || '', terms);
      if (activeFilter && val !== activeFilter) ok = false;
      card.hidden = !ok;
      if (ok) visible++;
    });
    return visible;
  }

  function renderAtlas() {
    if (!speciesGrid) return;
    var counts = {};
    state.atlas.forEach(function(e) {
      var key = e && e.colorName;
      if (key) counts[key] = (counts[key] || 0) + 1;
    });
    var seen = 0;
    SPECIES_ORDER.forEach(function(name) { if (counts[name]) seen++; });
    if (atlasSpeciesCount) atlasSpeciesCount.textContent = seen + ' / ' + SPECIES_ORDER.length;
    if (atlasBarFill) atlasBarFill.style.width = Math.round(seen / SPECIES_ORDER.length * 100) + '%';

    var terms = atlasTerms();
    var category = state.atlasCategory || 'all';
    var isAll = category === 'all';
    var visibleSpecies = 0;

    speciesGrid.innerHTML = '';
    SPECIES_ORDER.forEach(function(name) {
      var pal = PALETTE[name];
      var num = counts[name] || 0;
      var active = state.atlasFilter === name && category === 'glaze';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'guide-card species-card' + (num ? ' is-seen' : '') + (active ? ' is-active' : '');
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.setAttribute('data-species', name);
      var sw = document.createElement('span');
      sw.className = 'species-swatch';
      sw.style.background = rgbStr(pal.rgb);
      var nm = document.createElement('span');
      nm.className = 'species-name';
      nm.textContent = name + '釉';
      var meta = document.createElement('span');
      meta.className = 'species-meta';
      meta.textContent = pal.family + (num ? ' · 藏 ' + num + ' 件' : '');
      var hint = document.createElement('span');
      hint.className = 'species-hint';
      hint.textContent = pal.hint;
      var st = document.createElement('span');
      st.className = 'species-state';
      st.textContent = num ? '已集 · 查看记录' : '未集';
      btn.appendChild(sw); btn.appendChild(nm); btn.appendChild(meta); btn.appendChild(hint); btn.appendChild(st);
      var txt = name + ' ' + pal.family + ' ' + st.textContent + ' ' + meta.textContent;
      var show = (isAll || category === 'glaze') && textMatchesTerms(txt, terms);
      if (category === 'glaze' && state.atlasFilter && state.atlasFilter !== name) show = false;
      btn.hidden = !show;
      if (show) visibleSpecies++;
      btn.disabled = !num;
      if (num) {
        btn.addEventListener('click', function() { openRecords('glaze', name); });
      }
      speciesGrid.appendChild(btn);
    });

    if (atlasCats) {
      atlasCats.innerHTML = '';
      ATLAS_CATS.forEach(function(cat) {
        var btn = document.createElement('button');
        btn.type = 'button';
        var active = category === cat.id;
        btn.className = 'atlas-cat-btn' + (active ? ' is-active' : '');
        btn.setAttribute('data-atlas-cat', cat.id);
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
        var ico = document.createElement('span');
        ico.className = 'atlas-cat-ico';
        ico.innerHTML = catIconSvg(cat.id);
        var lbl = document.createElement('span');
        lbl.textContent = cat.label;
        btn.appendChild(ico); btn.appendChild(lbl);
        btn.addEventListener('click', function() {
          state.atlasCategory = cat.id;
          state.atlasFilter = null;
          renderAtlas();
        });
        atlasCats.appendChild(btn);
      });
    }

    if (atlasChips) {
      atlasChips.innerHTML = '';
      if (isAll) {
        atlasChips.hidden = true;
      } else {
        var opts = atlasOptionList(category);
        if (!opts.length) {
          atlasChips.hidden = true;
        } else {
          atlasChips.hidden = false;
          var allChip = document.createElement('button');
          allChip.type = 'button';
          allChip.className = 'atlas-chip' + (!state.atlasFilter ? ' is-active' : '');
          allChip.textContent = '不限';
          allChip.addEventListener('click', function() {
            state.atlasFilter = null;
            renderAtlas();
          });
          atlasChips.appendChild(allChip);
          opts.forEach(function(opt) {
            var chip = document.createElement('button');
            chip.type = 'button';
            var on = state.atlasFilter === opt.value;
            chip.className = 'atlas-chip' + (on ? ' is-active' : '');
            chip.setAttribute('data-atlas-value', opt.value);
            chip.setAttribute('aria-pressed', on ? 'true' : 'false');
            chip.appendChild(document.createTextNode(opt.value));
            var cnt = document.createElement('span');
            cnt.className = 'atlas-chip-count';
            cnt.textContent = String(opt.count);
            chip.appendChild(cnt);
            chip.addEventListener('click', function() {
              state.atlasFilter = state.atlasFilter === opt.value ? null : opt.value;
              renderAtlas();
            });
            atlasChips.appendChild(chip);
          });
        }
      }
    }

    var guide = (!isAll && category !== 'glaze') ? (ATLAS_GUIDES[category] || null) : null;
    var showSpecies = isAll || category === 'glaze';
    if (atlasSpeciesTitle) atlasSpeciesTitle.hidden = !showSpecies;
    if (speciesGrid) speciesGrid.hidden = !showSpecies;

    var guideVisible = 0;
    if (atlasGuideTitle && atlasGuideGrid) {
      if (guide) {
        atlasGuideTitle.hidden = false;
        atlasGuideTitle.textContent = '';
        atlasGuideTitle.appendChild(document.createTextNode(guide.title + ' '));
        var gsub = document.createElement('span');
        gsub.textContent = guide.sub;
        atlasGuideTitle.appendChild(gsub);
        atlasGuideGrid.hidden = false;
        atlasGuideGrid.innerHTML = '';
        atlasGuideGrid.setAttribute('data-guide-cat', category);
        var gCounts = {};
        atlasOptionList(category).forEach(function(o) { gCounts[o.value] = o.count; });
        guide.order.forEach(function(val) {
          atlasGuideGrid.appendChild(createGuideCard(category, guide, val, gCounts[val] || 0, state.atlasFilter === val, false));
        });
        guideVisible = filterGuideGrid(atlasGuideGrid, terms);
        if (!guideVisible) {
          atlasGuideTitle.hidden = true;
          atlasGuideGrid.hidden = true;
        }
      } else {
        atlasGuideTitle.hidden = true;
        atlasGuideTitle.textContent = '';
        atlasGuideGrid.hidden = true;
        atlasGuideGrid.innerHTML = '';
      }
    }

    var allVisible = 0;
    if (atlasAllSections) {
      atlasAllSections.innerHTML = '';
      atlasAllSections.hidden = !isAll;
      if (isAll) {
        ['shape', 'craft', 'grade', 'mode'].forEach(function(catId) {
          var g = ATLAS_GUIDES[catId];
          if (!g) return;
          var sec = document.createElement('section');
          sec.className = 'atlas-guide-section';
          var title = document.createElement('div');
          title.className = 'atlas-section-title';
          title.appendChild(document.createTextNode(g.title + ' '));
          var sub = document.createElement('span');
          sub.textContent = g.sub;
          title.appendChild(sub);
          var grid = document.createElement('div');
          grid.className = 'guide-grid';
          grid.setAttribute('data-guide-cat', catId);
          var allCounts = {};
          atlasOptionList(catId).forEach(function(o) { allCounts[o.value] = o.count; });
          g.order.forEach(function(val) {
            grid.appendChild(createGuideCard(catId, g, val, allCounts[val] || 0, false, true));
          });
          sec.appendChild(title);
          sec.appendChild(grid);
          var n = filterGuideGrid(grid, terms);
          if (n) { allVisible += n; atlasAllSections.appendChild(sec); }
        });
      }
    }

    var searchTrim = (state.atlasSearch || '').replace(/^\s+|\s+$/g, '');
    if (atlasSearch && atlasSearch.value !== state.atlasSearch) atlasSearch.value = state.atlasSearch;
    var hasFilter = category !== 'all' || !!state.atlasFilter || !!searchTrim;
    if (atlasClear) atlasClear.hidden = !hasFilter;
    if (atlasEmpty) {
      var totalVisible = visibleSpecies + guideVisible + allVisible;
      atlasEmpty.hidden = !(searchTrim && totalVisible === 0);
      atlasEmpty.textContent = '没有找到匹配的谱录条目。试试搜釉色、器形、工艺或品级。';
    }
  }

  /* ---------- 制作记录整页（4B） ---------- */
  function recordCatLabel(id) {
    for (var i = 0; i < RECORD_CATS.length; i++) if (RECORD_CATS[i].id === id) return RECORD_CATS[i].label;
    return '';
  }
  function timeBounds() {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    var today = d.getTime();
    return { today: today, week: today - 6 * 86400000, month: today - 29 * 86400000 };
  }
  function recordTimeMatches(ts, val) {
    if (!ts) return false;
    var b = timeBounds();
    if (val === '今天') return ts >= b.today;
    if (val === '近 7 天') return ts >= b.week;
    if (val === '近 30 天') return ts >= b.month;
    if (val === '更早') return ts < b.month;
    return true;
  }
  function recordsOptionList(cat) {
    if (cat !== 'time') return atlasOptionList(cat);
    var b = timeBounds();
    var defs = [
      { value: '今天', test: function(t) { return t >= b.today; } },
      { value: '近 7 天', test: function(t) { return t >= b.week; } },
      { value: '近 30 天', test: function(t) { return t >= b.month; } },
      { value: '更早', test: function(t) { return t < b.month; } }
    ];
    return defs.map(function(d) {
      var count = state.atlas.filter(function(e) { return e && e.ts && d.test(e.ts); }).length;
      return { value: d.value, count: count };
    }).filter(function(o) { return o.count > 0; });
  }
  function recordsEntryMatches(e, cat, value) {
    if (!e) return false;
    if (cat === 'time') return recordTimeMatches(e.ts, value);
    return atlasEntryMatches(e, cat, value);
  }
  function recordsSearchText(e) {
    return (atlasSearchText(e) + ' ' + fmtTime(e.ts)).toLowerCase();
  }
  function recordsFilteredList() {
    var q = (state.recordsSearch || '').replace(/^\s+|\s+$/g, '').toLowerCase();
    var terms = q ? q.split(/\s+/) : [];
    return state.atlas.filter(function(e) {
      if (!e) return false;
      if (state.recordsCategory !== 'all' && state.recordsFilter && !recordsEntryMatches(e, state.recordsCategory, state.recordsFilter)) return false;
      if (terms.length) {
        var hay = recordsSearchText(e);
        for (var i = 0; i < terms.length; i++) if (hay.indexOf(terms[i]) < 0) return false;
      }
      return true;
    });
  }
  function recordEntryKey(e) {
    if (!e) return '';
    if (e.id != null) return 'id:' + String(e.id);
    if (e.ts != null) return 'ts:' + String(e.ts);
    return '';
  }
  function clearRecordsSelection() {
    recordsSelected = {};
  }
  function recordsSelectedCount() {
    var n = 0;
    for (var k in recordsSelected) if (Object.prototype.hasOwnProperty.call(recordsSelected, k) && recordsSelected[k]) n++;
    return n;
  }
  function toggleRecordSelection(key) {
    if (!recordsSelecting || !key) return;
    if (recordsSelected[key]) delete recordsSelected[key]; else recordsSelected[key] = true;
    renderRecords();
  }
  function exitRecordsSelecting() {
    recordsSelecting = false;
    clearRecordsSelection();
    if (recordsModal && !recordsModal.hidden) renderRecords();
  }
  function showRecordsToast(msg) {
    if (!recordsToast) return;
    recordsToast.textContent = msg;
    recordsToast.hidden = false;
    if (recordsToastTimer) clearTimeout(recordsToastTimer);
    recordsToastTimer = setTimeout(function() { recordsToast.hidden = true; }, 2200);
  }
  function discardSelectedRecords() {
    var keys = [];
    for (var k in recordsSelected) if (Object.prototype.hasOwnProperty.call(recordsSelected, k) && recordsSelected[k]) keys.push(k);
    var count = keys.length;
    if (!count) return;
    openConfirm({
      eyebrow: '弃置确认',
      title: '确认弃置 ' + count + ' 件瓷器？',
      text: '弃置后，这些制作记录会从本机仓库永久移除，无法恢复；图鉴里已集的釉相和收藏数量会按剩余记录重新统计。',
      extra: '已选 ' + count + ' 件 · 当前仓库存量 ' + state.atlas.length + ' / ' + recordsCapMaxValue() + '。',
      primary: '确认弃置',
      cancel: '取消',
      danger: true,
      onConfirm: function() {
        var keySet = {};
        keys.forEach(function(key) { keySet[key] = true; });
        var removed = 0;
        state.atlas = state.atlas.filter(function(e) {
          var key = recordEntryKey(e);
          if (key && keySet[key]) { removed++; return false; }
          return true;
        });
        saveAtlas();
        syncAtlasBadge();
        recordsSelecting = false;
        clearRecordsSelection();
        if (state.atlas.length < recordsCapMaxValue()) resetStorageNotice();
        closeConfirm();
        renderRecords();
        showRecordsToast('已弃置 ' + removed + ' 件制作记录');
      },
      onCancel: function() { closeConfirm(); }
    });
  }

  function createRecordCard(e) {
    var key = recordEntryKey(e);
    var selected = !!(recordsSelecting && key && recordsSelected[key]);
    var card = document.createElement('article');
    card.className = 'atlas-card record-card' + (recordsSelecting ? ' is-selectable' : '') + (selected ? ' is-selected' : '');
    if (selected) card.setAttribute('aria-current', 'true');
    if (e && e.id != null) card.setAttribute('data-record-id', String(e.id));
    card.setAttribute('data-grade', (e && e.grade) || '');
    var thumb = document.createElement('div');
    thumb.className = 'atlas-thumb';
    if (e && e.thumb) {
      var img = document.createElement('img');
      img.alt = (e.name || '青瓷器') + ' 缩略图';
      img.src = e.thumb;
      thumb.appendChild(img);
    } else {
      var rgb = (e && e.finalRGB && e.finalRGB.length === 3) ? e.finalRGB : [160, 190, 175];
      thumb.style.background = rgbStr(rgb);
    }
    var info = document.createElement('div');
    info.className = 'atlas-info';
    var top = document.createElement('div');
    top.className = 'atlas-card-top';
    var grade = document.createElement('span');
    grade.className = 'atlas-grade' + (e && e.grade === '窑病' ? ' is-low' : '');
    grade.textContent = (e && e.grade) || '普品';
    var time = document.createElement('span');
    time.className = 'atlas-time';
    time.textContent = fmtTime(e && e.ts);
    top.appendChild(grade); top.appendChild(time);
    var h4 = document.createElement('h4');
    h4.textContent = (e && e.name) || '未命名青瓷';
    var cat = document.createElement('p');
    cat.className = 'atlas-cat';
    cat.textContent = ((e && e.category) || '')
      + ' · ' + atlasEntryMode(e)
      + (e && e.shape ? ' · ' + e.shape : '')
      + (e && e.decor ? ' · ' + e.decor : '');
    var p1 = document.createElement('p');
    p1.className = 'atlas-params';
    p1.textContent = '釉料 ' + ((e && e.glazeName) || '') + ' · Fe ' + Number((e && e.fe) || 0).toFixed(2) + '% · '
      + thicknessLabel(Number((e && e.glazeThickness) || 0.8)) + ' · '
      + (e && e.glazeCustom ? ('手绘露胎 · 覆盖 ' + (e.glazeCoverage != null ? e.glazeCoverage : 100) + '%') : ('釉线 ' + (e && e.glazeLevel != null ? e.glazeLevel : 100) + '%'));
    var p2 = document.createElement('p');
    p2.className = 'atlas-params';
    var fire = (e && e.fire) || {};
    p2.textContent = '窑火 ' + fire.temp + '°C · ' + fire.atmosphere + ' · 保温 ' + Number(fire.soak || 0).toFixed(1)
      + ' h · ' + coolingLabel(Number(fire.cooling || 0));
    var p3 = document.createElement('p');
    p3.className = 'atlas-params';
    p3.textContent = ((e && e.crackleType) || '无开片') + (e && e.crackle > 0.04 ? ' ' + Math.round(e.crackle * 100) + '%' : '')
      + (e && e.jade != null ? ' · 玉质' + jadeLabel(e.jade) : '')
      + ' · ' + (e && e.score != null ? e.score + ' 分' : '') + ' · 高 ' + ((e && e.heightCm) || '—') + ' cm';
    info.appendChild(top); info.appendChild(h4); info.appendChild(cat); info.appendChild(p1); info.appendChild(p2); info.appendChild(p3);
    var actions = document.createElement('div');
    actions.className = 'record-actions';
    var saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'record-save-btn';
    saveBtn.setAttribute('aria-label', '保存「' + ((e && e.name) || '青瓷') + '」成器卡');
    saveBtn.textContent = '保存图片';
    saveBtn.addEventListener('click', function(ev) {
      ev.stopPropagation();
      saveRecordImage(e, saveBtn);
    });
    actions.appendChild(saveBtn);
    info.appendChild(actions);
    card.appendChild(thumb); card.appendChild(info);
    if (recordsSelecting) {
      var chk = document.createElement('button');
      chk.type = 'button';
      chk.className = 'record-check';
      chk.setAttribute('aria-label', selected ? '取消选择这件记录' : '选择这件记录');
      chk.setAttribute('aria-pressed', selected ? 'true' : 'false');
      chk.textContent = selected ? '✓' : '';
      chk.addEventListener('click', function(ev) { ev.stopPropagation(); toggleRecordSelection(key); });
      card.appendChild(chk);
      card.addEventListener('click', function() { toggleRecordSelection(key); });
    }
    return card;
  }

  function renderRecords() {
    if (!recordsList) return;
    var total = state.atlas.length;
    var cap = recordsCapMaxValue();
    var expanded = cap >= RECORDS_EXPANDED_MAX;
    syncAtlasBadge();
    if (recordsCapText) recordsCapText.textContent = total + ' / ' + cap;
    if (recordsCapFill) recordsCapFill.style.width = Math.min(100, Math.round(total / Math.max(1, cap) * 100)) + '%';
    if (recordsExpand) {
      var canExpand = workshop.coins >= RECORDS_EXPAND_COST;
      recordsExpand.hidden = expanded;
      recordsExpand.classList.toggle('is-short', !canExpand);
    }
    if (recordsCapHint) {
      var shortBy = RECORDS_EXPAND_COST - workshop.coins;
      if (expanded && total >= cap) recordsCapHint.textContent = '仓库已满 200 件；再出窑会自动移除最老记录，也可用「批量选择」弃置不需要的瓷器。';
      else if (expanded) recordsCapHint.textContent = '已扩容至 200 件；满仓后再出窑会自动移除最老记录；全部记录可检索。';
      else if (total > cap) recordsCapHint.textContent = '已超出 24 件容量 ' + (total - cap) + ' 件；花 100 铜币完成仓库扩容后可按 200 件收录并检索全部。';
      else if (total >= cap) {
        if (workshop.coins >= RECORDS_EXPAND_COST) recordsCapHint.textContent = '仓库已满 24 件；再出窑会自动移除最老记录。花 100 铜币可扩容至 200 件。';
        else recordsCapHint.textContent = '仓库已满 24 件；再出窑会自动移除最老记录。仓库扩容需 100 铜币，当前 ' + workshop.coins + '，还差 ' + shortBy + '。';
      }
      else if (workshop.coins >= RECORDS_EXPAND_COST) recordsCapHint.textContent = '花 100 铜币可将收录容量从 24 件扩至 200 件；扩容后全部记录可检索。';
      else recordsCapHint.textContent = '仓库扩容需 100 铜币，当前 ' + workshop.coins + '，还差 ' + shortBy + '；扩容后容量为 200 件。';
    }
    if (recordsSearch && recordsSearch.value !== state.recordsSearch) recordsSearch.value = state.recordsSearch || '';

    if (recordsCats) {
      recordsCats.innerHTML = '';
      RECORD_CATS.forEach(function(cat) {
        var btn = document.createElement('button');
        btn.type = 'button';
        var active = state.recordsCategory === cat.id;
        btn.className = 'atlas-cat-btn' + (active ? ' is-active' : '');
        btn.setAttribute('data-record-cat', cat.id);
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
        btn.textContent = cat.label;
        btn.addEventListener('click', function() {
          state.recordsCategory = cat.id;
          state.recordsFilter = null;
          state.recordsLimit = ATLAS_PAGE;
          clearRecordsSelection();
          renderRecords();
        });
        recordsCats.appendChild(btn);
      });
    }

    if (recordsChips) {
      recordsChips.innerHTML = '';
      if (state.recordsCategory === 'all') {
        recordsChips.hidden = true;
      } else {
        var opts = recordsOptionList(state.recordsCategory);
        if (!opts.length) {
          recordsChips.hidden = true;
        } else {
          recordsChips.hidden = false;
          var allChip = document.createElement('button');
          allChip.type = 'button';
          allChip.className = 'atlas-chip' + (!state.recordsFilter ? ' is-active' : '');
          allChip.textContent = '不限';
          allChip.addEventListener('click', function() {
            state.recordsFilter = null;
            state.recordsLimit = ATLAS_PAGE;
            clearRecordsSelection();
            renderRecords();
          });
          recordsChips.appendChild(allChip);
          opts.forEach(function(opt) {
            var chip = document.createElement('button');
            chip.type = 'button';
            var on = state.recordsFilter === opt.value;
            chip.className = 'atlas-chip' + (on ? ' is-active' : '');
            chip.setAttribute('data-record-value', opt.value);
            chip.setAttribute('aria-pressed', on ? 'true' : 'false');
            chip.appendChild(document.createTextNode(opt.value));
            var cnt = document.createElement('span');
            cnt.className = 'atlas-chip-count';
            cnt.textContent = String(opt.count);
            chip.appendChild(cnt);
            chip.addEventListener('click', function() {
              state.recordsFilter = state.recordsFilter === opt.value ? null : opt.value;
              state.recordsLimit = ATLAS_PAGE;
              clearRecordsSelection();
              renderRecords();
            });
            recordsChips.appendChild(chip);
          });
        }
      }
    }

    var searchTrim = (state.recordsSearch || '').replace(/^\s+|\s+$/g, '');
    var hasFilter = state.recordsCategory !== 'all' || !!state.recordsFilter || !!searchTrim;
    if (recordsClear) recordsClear.hidden = !hasFilter;
    var list = recordsFilteredList();
    var visible = list.slice(0, state.recordsLimit);
    var bits = [];
    if (state.recordsCategory !== 'all' && state.recordsFilter) bits.push(recordCatLabel(state.recordsCategory) + '：' + state.recordsFilter);
    if (state.recordsCategory !== 'all' && !state.recordsFilter) bits.push(recordCatLabel(state.recordsCategory) + '：全部');
    if (searchTrim) bits.push('搜索：' + searchTrim);
    if (recordsListCount) recordsListCount.textContent = '共 ' + list.length + ' 件' + (list.length !== total ? ' / 总计 ' + total + ' 件' : '');
    if (recordsFilterNote) recordsFilterNote.textContent = bits.join(' · ');
    if (recordsList) recordsList.classList.toggle('is-selecting', recordsSelecting);
    if (recordsSelectToggle) {
      recordsSelectToggle.hidden = total === 0;
      recordsSelectToggle.textContent = recordsSelecting ? '退出选择' : '批量选择';
      recordsSelectToggle.setAttribute('aria-pressed', recordsSelecting ? 'true' : 'false');
    }
    var selCount = recordsSelectedCount();
    var allFilteredSelected = list.length > 0 && list.every(function(e) { return !!recordsSelected[recordEntryKey(e)]; });
    if (recordsSelectBar) recordsSelectBar.hidden = !recordsSelecting || total === 0;
    if (recordsSelectCount) recordsSelectCount.textContent = '已选 ' + selCount + ' 件';
    if (recordsSelectAll) {
      recordsSelectAll.disabled = list.length === 0;
      recordsSelectAll.textContent = allFilteredSelected ? '取消全选' : '全选（' + list.length + '）';
    }
    if (recordsDiscardBtn) {
      recordsDiscardBtn.disabled = selCount === 0;
      recordsDiscardBtn.textContent = selCount ? '弃置（' + selCount + '）' : '弃置';
    }
    recordsList.innerHTML = '';
    if (!list.length) {
      var empty = document.createElement('div');
      empty.className = 'atlas-empty records-empty';
      if (searchTrim) empty.textContent = '没有找到匹配「' + searchTrim + '」的记录。试试搜器名、釉色、器形、工艺或日期。';
      else if (state.recordsCategory !== 'all') empty.textContent = '这个筛选下还没有出窑记录。换个分类或点「清除筛选」看全部。';
      else empty.textContent = '还没有出窑记录。完成一次烧制后，成品会自动收进这里。';
      recordsList.appendChild(empty);
      if (recordsMoreWrap) recordsMoreWrap.hidden = true;
      return;
    }
    visible.forEach(function(e) { recordsList.appendChild(createRecordCard(e)); });
    var remaining = list.length - visible.length;
    if (recordsMoreWrap && recordsMore) {
      if (remaining > 0) {
        recordsMoreWrap.hidden = false;
        recordsMore.textContent = '加载更多（还有 ' + remaining + ' 件）';
      } else {
        recordsMoreWrap.hidden = true;
      }
    }
  }

  function openRecords(cat, value, opts) {
    opts = (opts && typeof opts === 'object' && !opts.target) ? opts : {};
    if (!recordsModal) return;
    if (opts.fromPop) {
      if (opts.snapshot) qcApplyRecordsSnapshot(opts.snapshot);
      recordsSelecting = false;
      clearRecordsSelection();
      renderRecords();
      recordsModal.hidden = false;
      document.body.classList.add('is-records-open');
      qcModalView = 'records';
      qcSyncNavUi();
      qcRestorePanelScroll(qcRecordsPanel(), qcScrollPos.records);
      return;
    }
    var cameFromAtlas = !!(atlasModal && !atlasModal.hidden);
    if (cameFromAtlas) {
      var ap = qcAtlasPanel();
      if (ap) qcScrollPos.atlas = ap.scrollTop || 0;
      qcUpdateCurrentSnapshot('atlas');
      qcHideAtlasOnly();
    }
    if (workshopModal && !workshopModal.hidden) closeWorkshop();
    if (shortcutModal && !shortcutModal.hidden) closeShortcut();
    state.recordsCategory = cat || 'all';
    state.recordsFilter = value || null;
    state.recordsSearch = '';
    state.recordsLimit = ATLAS_PAGE;
    recordsSelecting = false;
    clearRecordsSelection();
    renderRecords();
    recordsModal.hidden = false;
    document.body.classList.add('is-records-open');
    qcModalView = 'records';
    qcScrollPos.records = 0;
    qcRestorePanelScroll(qcRecordsPanel(), 0);
    qcPushHistory('records', cameFromAtlas ? 'atlas' : null);
    qcSyncNavUi();
    setTimeout(function() { try { recordsClose.focus(); } catch (err) {} }, 30);
  }
  function closeRecords(opts) {
    opts = (opts && typeof opts === 'object' && !opts.target) ? opts : {};
    if (!recordsModal || recordsModal.hidden) return;
    if (!opts.fromPop && !opts.silent) {
      var st = qcState();
      if (st && st.qcView === 'records') {
        qcUpdateCurrentSnapshot('records');
        qcGoBack();
        return;
      }
    }
    qcHideRecordsOnly();
    qcSyncNavUi();
    try { recordsOpen.focus(); } catch (err) {}
  }

  /* ---------- HUD 更新 ---------- */
  var lastHud = 0, lastGlazeGate = false;
  function updateHud(now) {
    if (now - lastHud < 100) return;
    lastHud = now;
    var s = state.stage;
    var right = '';
    if (s === 0) {
      right = '胎高 ' + (state.height * CM_PER_UNIT).toFixed(1) + ' cm · 腹径 ' + (maxRad() * 2 * CM_PER_UNIT).toFixed(1) + ' cm';
      hudRight.classList.remove('hot');
    } else if (s === 1) {
      right = '刻纹覆盖 ' + Math.round(carveRatio() * 100) + '%';
      hudRight.classList.remove('hot');
    } else if (s === 2) {
      var customOn = customGlazeActive() && state.glazeMaskUsed;
      var thickTxt = thicknessLabel(state.glazeThickness);
      if (craftOn('duoci')) {
        var bp = duociBisquePending();
        var duociProgressTxt;
        if (customOn) thickTxt = '三浸三烧 1.7 mm';
        else if (state.glazeLevel <= 0.001) thickTxt = '初釉 0.30 mm';
        else if (bp) {
          var bh = Math.max(0, state.glazeRounds - 1);
          thickTxt = DUOCI_NAMES[bh] + ' ' + DUOCI_LAYERS[bh].toFixed(2) + ' mm · 待素烧 ' + duociBisqueTemp() + '℃';
        } else if (state.glazeBisqueCount >= DUOCI_LAYERS.length) thickTxt = '三浸三烧 1.7 mm';
        else thickTxt = DUOCI_NAMES[duociDisplayLayerIndex()] + ' ' + state.glazeThickness.toFixed(2) + ' mm';
        if (bp) duociProgressTxt = '已浸满 ' + state.glazeRounds + '/3';
        else if (state.glazeBisqueCount >= DUOCI_LAYERS.length) duociProgressTxt = '三浸三烧已满';
        else if (state.glazeLevel <= 0.001) duociProgressTxt = '初釉待浸';
        else if (state.glazeRounds > 0 && duociLocalProgress() <= 0.001) duociProgressTxt = '待施' + DUOCI_NAMES[state.glazeRounds];
        else duociProgressTxt = '第 ' + (duociRoundIndex() + 1) + '/3 浸 ' + Math.round(duociLocalProgress() * 100) + '%';
        right = duociProgressTxt + ' · ' + glazeMixNameNow() + ' · ' + thickTxt;
      } else {
        var lpct = Math.round((customOn ? state.glazeCoverage : loutaiOnCoverage()) * 100);
        right = (loutaiOnCoverage() && state.glazeMaskUsed ? '已上釉 ' + lpct + '% / 留白 ' + (100 - lpct) + '%' : (customOn ? '整瓶釉' : '釉线 ' + glazePercent() + '%'))
          + ' · ' + GLAZES[state.glazeType].name + ' · ' + thickTxt;
      }
      hudRight.classList.remove('hot');
      var gate = glazeReady();
      if (gate !== lastGlazeGate) {
        lastGlazeGate = gate;
        syncPrimary();
      }
      syncDipUI();
      if (craftOn('duoci') && duociHint && !duociHint.hidden) {
        var dTxt = duociStatusText();
        if (duociHint.textContent !== dTxt) duociHint.textContent = dTxt;
      }
    } else if (s === 3) {
      var f = fireInfo(now);
      var O = getOutcome();
      if (f.done) right = '窑温 80°C · 已出窑 · ' + O.colorName;
      else if (f.active) right = '窑温 ' + Math.round(f.temp) + '°C · ' + f.phase;
      else right = '设定 ' + state.firing.temp + '°C · 预计 ' + O.colorName;
      hudRight.classList.toggle('hot', f.glow > 0.15 || f.active);
    } else {
      var Of = getOutcome();
      right = Of.colorName + '釉 · ' + Of.grade;
      hudRight.classList.remove('hot');
    }
    if (hudRight.textContent !== right) hudRight.textContent = right;
  }

  /* ---------- 主循环 ---------- */
  var lastT = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;

    // 器形过渡
    if (state.tween) {
      var tw = state.tween;
      var k = Math.min(1, (now - tw.t0) / tw.dur);
      var e = 1 - Math.pow(1 - k, 3);
      for (var j = 0; j <= NR; j++) state.rad[j] = tw.fromRad[j] + (tw.toRad[j] - tw.fromRad[j]) * e;
      state.height = tw.fromH + (tw.toH - tw.fromH) * e;
      if (k >= 1) state.tween = null;
    }

    // 陶轮自转
    if (!prefersReduced && !state.tween) {
      var sp = 0.4;
      if (state.stage === 0) sp = state.drag ? 0.16 : 0.42;
      else if (state.stage === 1) sp = state.drag ? 0.06 : 0.22;
      else if (state.stage === 2) sp = (customGlazeActive() || state.drag || dipHold || dipAuto || dipTouch) ? 0 : 0.2;
      else if (state.stage === 3) sp = 0;
      else if (state.stage === 4) sp = state.drag ? 0 : 0.38;
      state.rot += dt * sp;
    }

    // 浸釉
    if (state.stage === 2 && !duociBisquePending() && (dipHold || dipAuto || dipTouch)) {
      var need = glazeRoundsNeeded();
      var cap = need > 1 ? Math.min(1, (state.glazeRounds + 1) / need) : 1;
      state.glazeLevel = Math.min(cap, state.glazeLevel + dt * 0.55);
      syncDuociThickness();
      if (state.glazeLevel >= cap - 0.0001) {
        state.glazeLevel = cap;
        if (need > 1) {
          ensureDuociPassGlazes();
          var doneIdx = Math.min(DUOCI_NAMES.length - 1, state.glazeRounds);
          var passType = state.glazeType || state.duociPassGlazes[doneIdx] || 'fenqing';
          state.duociPassGlazes[doneIdx] = passType;
          state.glazeLayers[doneIdx] = { type: passType, thickness: DUOCI_LAYERS[doneIdx] };
          state.glazeRounds = Math.min(need, doneIdx + 1);
          state.glazeType = state.glazeRounds < need
            ? (state.duociPassGlazes[state.glazeRounds] || passType)
            : passType;
        }
        syncDuociThickness();
        dipHold = false;
        dipAuto = false;
        dipTouch = false;
        dipBtn.classList.remove('holding');
        syncChips();
        syncPrimary();
        syncStageDecor();
        lastHud = 0;
      }
    }

    // 烧制计时
    if (state.stage === 3 && state.fire.active && (now - state.fire.t0) >= FIRE_MS) {
      completeFiring(now);
    }

    // 按需绘制：离屏/滚动中不画；手机端限 30fps，状态推进与 HUD 仍逐帧计算
    var canPaint = canvasVisible && now >= scrollPauseUntil && (!perfMode || now - lastPaint >= 32);
    if (canPaint) {
      draw(now);
      lastPaint = now;
      window.__qingciPerf.painted += 1;
    }
    updateHud(now);
    requestAnimationFrame(frame);
  }

  window.addEventListener('blur', function() {
    dipHold = false;
    dipAuto = false;
    dipTouch = false;
    keyboardDip = false;
    dipBtn.classList.remove('holding');
    state.glazeLasso = null;
    state.drag = null;
    state.activeStroke = null;
    stageEl.classList.remove('is-dragging');
  });

  /* ---------- 初始化 ---------- */
  try {
    var hs = history.state;
    if (hs && hs.qcView) {
      history.replaceState({ qcBase: true, qcView: null }, '');
      if (history.length === 1) history.pushState({ qcBase: true, qcView: null }, '');
    } else if (!hs || !hs.qcBase) {
      history.replaceState({ qcBase: true, qcView: null }, '');
      history.pushState({ qcBase: true, qcView: null }, '');
    }
  } catch (err) {}
  qcSyncNavUi();
  bindPressFeedback();
  loadAtlas();
  loadSkipUnlock();
  loadRecordsCap();
  loadStorageNotice();
  if (state.atlas.length < recordsCapMaxValue()) resetStorageNotice();
  loadWorkshop();
  resetAll();
  requestAnimationFrame(frame);

})();
