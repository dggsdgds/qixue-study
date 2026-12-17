// 启学 · 学习智能体 —— 本地内容引擎（计划模板 / 离线题库 / 离线闪卡）
// 纯函数、无外部依赖；后端 LLM 调用失败时作为兜底。

const rnd = () => Math.random().toString(36).slice(2, 10);

function clamp(n, lo, hi) {
  n = Number(n);
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, Math.round(n)));
}

function detectSubject(text = '') {
  const t = String(text).toLowerCase();
  const rules = [
    ['python', /python|编程|代码|爬虫|django|flask|pandas|numpy|算法|程序|前端|javascript|java|html|css|sql|开发/],
    ['english', /英语|cet|四级|六级|雅思|托福|单词|词汇|口语|听力|完形|语法|考研英语/],
    ['math', /数学|高数|高等数学|微积分|线性代数|线代|概率|一元二次|方程|函数|几何|导数|积分|极限|三角函数|不等式/],
    ['physics', /物理|力学|电磁|牛顿|电路|电学|光学|运动学|动量|能量/],
    ['chemistry', /化学|元素|有机|无机|化学方程式|氧化|还原/],
    ['politics', /政治|马原|毛中特|史纲|思修|考研政治|时政|马克思/],
    ['chinese', /语文|作文|文言文|古诗|语文阅读|字音|字形|成语|病句|申论/],
  ];
  for (const [key, re] of rules) if (re.test(t)) return key;
  return 'generic';
}

/* ============================ 学习计划 ============================ */

const PHASE_NAMES = {
  python: ['环境与语法基础', '核心语法进阶', '项目实战', '综合复习冲刺'],
  english: ['词汇与基础', '专项技巧突破', '真题演练', '查漏补缺冲刺'],
  math: ['概念与公式', '题型专项突破', '综合训练', '模拟冲刺'],
  physics: ['概念与规律', '典题专项突破', '综合应用', '模拟冲刺'],
  chemistry: ['基础概念', '方程式与专项', '综合应用', '模拟冲刺'],
  politics: ['基础框架', '重难点突破', '题库训练', '冲刺背诵'],
  chinese: ['基础积累', '阅读专项', '写作专项', '综合冲刺'],
  generic: ['基础建立', '专项突破', '综合提升', '复盘冲刺'],
};

const SUBJECT_META = {
  python: {
    label: 'Python 编程',
    opener: '安装好 Python 3 和一个顺手的编辑器（如 VS Code），把「先跑通、再深究」当作原则。',
    tips: [
      '每个语法点都亲手敲一遍代码，看懂不等于会写',
      '遇到报错先读最后一行，再逐行定位问题',
      '每天留 10 分钟回看昨天的代码和错题',
      '项目不求大，先做出能运行的小工具',
    ],
    topics: [
      'Python 是什么与环境安装', '变量与基本数据类型', '字符串操作', '列表与元组', '条件判断 if/elif/else',
      '循环 for/while', '字典与集合', '函数定义与参数', '模块与包', '文件读写', '异常处理',
      '常用内置函数', '列表推导式', '面向对象：类与对象', '继承与方法重写', '虚拟环境与 pip',
      '标准库 datetime/json/os', '小项目：命令行待办清单', '小项目：词频统计', '调试与代码规范',
      '算法入门：排序与查找', '装饰器与生成器', '正则表达式基础', '综合复习与项目复盘',
    ],
  },
  english: {
    label: '英语',
    opener: '准备好高频词表、真题和错题本；每天保证有「听/读输入」和「写/译输出」。',
    tips: [
      '单词放在例句和真题里记，比孤立背词表牢得多',
      '听力要精听：先做题，再逐句听写，最后对照原文',
      '阅读先题干后原文，定位关键词，别通篇翻译',
      '作文和翻译每周至少动手写 2 篇，并对照范文修改',
    ],
    topics: [
      '高频词汇 A–C', '高频词汇 C–F', '高频词汇 F–L', '高频词汇 L–R', '高频词汇 R–Z',
      '核心语法：时态', '核心语法：从句', '核心语法：非谓语动词', '听力：短对话精听', '听力：长对话与短文',
      '阅读：仔细阅读技巧', '阅读：长篇匹配信息', '阅读：选词填空', '写作：常用句型与结构',
      '写作：议论文与图表作文', '翻译：中国文化词汇', '翻译：句子拆分与重组', '语法：虚拟语气',
      '真题：听力专项', '真题：阅读专项', '真题：写作专项', '真题：翻译专项', '错题与生词复盘',
    ],
  },
  math: {
    label: '数学',
    opener: '准备好教材、公式手册和错题本；每个知识点都要「先推公式，再做例题」。',
    tips: [
      '公式要会推导，不要只背结论',
      '每道错题写清三件事：错因、正确思路、同类题提醒',
      '计算过程写完整，草稿分区，减少低级失误',
      '每天限时做一组题，训练做题节奏',
    ],
    topics: [
      '函数与极限概念', '极限的计算方法', '连续性与间断点', '导数定义与求导法则', '高阶导数与隐函数求导',
      '微分中值定理', '导数应用：单调性与极值', '泰勒公式', '不定积分的概念与性质', '换元积分法',
      '分部积分法', '定积分与性质', '定积分的应用', '微分方程基础', '无穷级数',
      '多元函数偏导数', '二重积分', '行列式与矩阵', '线性方程组', '特征值与特征向量', '概率基础与分布', '综合模拟',
    ],
  },
  physics: {
    label: '物理',
    opener: '准备好教材、受力分析草稿和错题本；每个模型都要自己画图、列方程。',
    tips: [
      '先画图再列式：受力分析/运动过程图画清楚',
      '公式记住适用条件，别乱套',
      '错题按模型归类，而不是按题号',
      '实验题要关注控制变量与误差来源',
    ],
    topics: [
      '运动的描述', '匀变速直线运动', '相互作用与受力分析', '牛顿运动定律', '曲线运动与平抛',
      '圆周运动', '万有引力与航天', '机械能守恒', '动量与冲量', '静电场', '恒定电流',
      '磁场', '电磁感应', '交变电流', '实验专题', '综合模拟',
    ],
  },
  chemistry: {
    label: '化学',
    opener: '准备好教材、元素周期表和方程式笔记本；化学方程式要配平、写条件。',
    tips: [
      '方程式要会写、会配平、会判断条件',
      '物质性质用「结构—性质—用途」串联记忆',
      '实验题关注装置、操作、现象、结论四要素',
      '错题按题型整理，定期重做',
    ],
    topics: [
      '物质的分类与变化', '化学计量与摩尔', '离子反应', '氧化还原反应', '元素周期律',
      '化学键与分子结构', '金属及其化合物', '非金属及其化合物', '化学反应与能量', '化学反应速率与平衡',
      '水溶液中的离子平衡', '电化学基础', '有机化学基础', '化学实验综合', '综合模拟',
    ],
  },
  politics: {
    label: '考研政治',
    opener: '准备好大纲、精讲精练和 1000 题；先搭框架，再抠细节。',
    tips: [
      '先建立章节框架，再往里填知识点',
      '选择题错题要回原文定位，别只记答案',
      '分析题背框架和关键词，再结合材料展开',
      '时政部分每天花 10 分钟滚动积累',
    ],
    topics: [
      '马原：唯物论', '马原：辩证法', '马原：认识论', '马原：唯物史观', '马原：政治经济学',
      '马原：科学社会主义', '毛中特：新民主主义革命', '毛中特：社会主义建设', '毛中特：新时代思想',
      '史纲：近代探索', '史纲：新民主主义革命', '史纲：社会主义革命和建设', '史纲：改革开放',
      '思修：理想信念', '思修：道德', '思修：法治', '时政热点', '分析题答题方法', '选择题易错点',
    ],
  },
  chinese: {
    label: '语文',
    opener: '准备好教材、古诗文本和作文素材本；积累和练笔要同时进行。',
    tips: [
      '字词、默写每天少量多次，重在准确',
      '阅读题先审题干，再回原文找依据',
      '作文每周至少写一篇，素材按主题归类',
      '文言文实词虚词放回原句理解',
    ],
    topics: [
      '字音字形', '成语运用', '病句辨析', '文学常识', '古诗文默写', '文言文实词', '文言文虚词',
      '文言文翻译', '现代文阅读：信息类', '现代文阅读：文学类', '古诗词鉴赏', '作文审题立意',
      '作文素材积累', '作文结构训练', '语言表达与运用', '综合练习',
    ],
  },
  generic: {
    label: '通用学习',
    opener: '准备好教材/课程资料、笔记本和错题本；先明确范围，再开始学。',
    tips: [
      '先搭知识框架，再逐个击破细节',
      '用主动回忆检验自己，而不是反复阅读',
      '错题写清错因，隔天重做',
      '每天结束时用 3 句话总结所学',
    ],
    topics: ['核心概念', '基础方法', '典型例题', '常见易错点', '综合应用', '错题复盘', '方法总结', '模拟检测'],
  },
};

function genericTopics(goal) {
  const g = goal || '这项学习任务';
  return [`${g}：内容范围与知识框架`, `${g}：核心概念`, `${g}：基础方法`, `${g}：典型例题`, `${g}：常见易错点`, `${g}：专项练习`, `${g}：综合应用`, `${g}：模拟检测与复盘`];
}

function allocateDays(days, weights) {
  const k = weights.length;
  const res = new Array(k).fill(1);
  let left = days - k;
  if (left < 0) {
    // 天数不足：只保留前 days 个阶段
    return weights.slice(0, days).map(() => 1);
  }
  const total = weights.reduce((a, b) => a + b, 0);
  weights.forEach((w, i) => { res[i] += Math.floor((left * w) / total); });
  let used = res.reduce((a, b) => a + b, 0);
  let i = 0;
  while (used < days) { res[res.length - 1 - (i % k)]++; used++; i++; }
  return res;
}

function phasePlan(days) {
  if (days >= 14) return { weights: [0.25, 0.35, 0.25, 0.15], idx: [0, 1, 2, 3] };
  if (days >= 6) return { weights: [0.35, 0.4, 0.25], idx: [0, 1, 3] };
  if (days >= 4) return { weights: [0.6, 0.4], idx: [0, 3] };
  if (days >= 2) return { weights: [0.5, 0.5], idx: [0, 3] };
  return { weights: [1], idx: [0] };
}

function tasksForDay(phaseSlot, day, days, topic, mins, meta, steps) {
  const m = (r) => Math.max(5, Math.round((mins * r) / 5) * 5);
  const make = (texts, ratios) => {
    const texts2 = texts.filter(Boolean);
    const out = [];
    let used = 0;
    texts2.forEach((text, i) => {
      let mm;
      if (i === texts2.length - 1) mm = Math.max(5, mins - used);
      else { mm = m(ratios[i] || 1 / texts2.length); used += mm; }
      out.push({ id: `d${day}t${i}`, text, minutes: mm, done: false });
    });
    return out;
  };
  // 最后一天：总模拟与复盘
  if (day === days && days > 1) {
    return make([
      `全真模拟：按考试/目标要求限时完成 1 套综合测试（${meta.label}）`,
      '逐题订正：统计失分点，写进错题本',
      '总复盘：列出已掌握与待加强清单，安排下一步复习',
    ], [0.5, 0.25, 0.25]);
  }
  // 第 1 天热身
  let prep = '';
  if (day === 1) prep = meta.opener + ' ';
  // 每 7 天一次阶段小测
  const isWeekly = day > 1 && day % 7 === 0;
  // 阶段模板
  let texts, ratios;
  if (phaseSlot === 0) {
    texts = [
      `${prep}理解「${topic}」：看课/读教材，做好笔记`,
      `合上资料，用自己的话复述「${topic}」的 3 个要点`,
      '完成 5 道基础题，标出不确定的地方',
    ];
    ratios = [0.4, 0.25, 0.35];
  } else if (phaseSlot === 1) {
    texts = [
      `专项学习「${topic}」：精做 2 道例题，总结解题/表达方法`,
      `完成 8 道「${topic}」针对性练习`,
      '整理今天的错题：写清错因与正确思路',
    ];
    ratios = [0.45, 0.4, 0.15];
  } else if (phaseSlot === 2) {
    texts = [
      `围绕「${topic}」完成 1 组综合任务，尝试独立输出`,
      '限时训练：独立完成，不翻书、不看答案',
      '对照答案复盘：记录可复用的方法与易错点',
    ];
    ratios = [0.55, 0.3, 0.15];
  } else {
    texts = [
      `「${topic}」真题/模拟题演练，限时完成`,
      '重做近 3 天的错题，确认真正掌握',
      '总结答题模板、时间分配与检查清单',
    ];
    ratios = [0.5, 0.3, 0.2];
  }
  if (isWeekly) {
    texts[1] = `阶段小测：限时完成 10 题，检测第 ${Math.max(1, day - 6)}–${day} 天的内容`;
    texts[2] = '批改小测并整理错题，标记下阶段重点';
  }
  return make(texts, ratios);
}

function buildPlan(args = {}) {
  const goalRaw = String(args.goal || '高效学习').trim().slice(0, 60) || '高效学习';
  const days = clamp(args.days ?? args.totalDays ?? 14, 1, 60);
  const minutesPerDay = clamp(args.minutesPerDay ?? args.minutes_per_day ?? 60, 15, 240);
  const level = String(args.level || '').trim().slice(0, 24);
  const subjectKey = detectSubject(`${goalRaw} ${args.subject || ''} ${args.focus || ''}`);
  const meta = SUBJECT_META[subjectKey] || SUBJECT_META.generic;
  const topics = subjectKey === 'generic' && args.goal ? genericTopics(goalRaw) : meta.topics;
  const names = PHASE_NAMES[subjectKey] || PHASE_NAMES.generic;
  const pp = phasePlan(days);
  const alloc = allocateDays(days, pp.weights);
  const phases = [];
  let dayCursor = 1;
  let topicCursor = 0;
  alloc.forEach((cnt, pi) => {
    const slot = pp.idx[Math.min(pi, pp.idx.length - 1)];
    const phase = {
      name: `阶段 ${pi + 1} · ${names[slot]}`,
      startDay: dayCursor,
      endDay: dayCursor + cnt - 1,
      days: [],
    };
    for (let k = 0; k < cnt; k++) {
      const day = dayCursor + k;
      const primaryIdx = Math.min(topics.length - 1, Math.floor(((day - 1) * topics.length) / days));
      const topic = topics[primaryIdx] || topics[topics.length - 1];
      // 相邻天不要总是重复同一个主题
      if (k > 0 && day > 2) {
        const prevTopic = phases.length >= 0 ? phase.days[k - 1]?.focus : null;
        if (prevTopic === topic) {
          const alt = topics[(primaryIdx + ((dayCursor + k) % 3) + 1) % topics.length];
          if (alt && alt !== topic) {
            phase.days.push({ day, title: alt, focus: alt, tasks: tasksForDay(slot, day, days, alt, minutesPerDay, meta) });
            continue;
          }
        }
      }
      phase.days.push({
        day,
        title: day === days && days > 1 ? '综合模拟与总复盘' : topic,
        focus: topic,
        tasks: tasksForDay(slot, day, days, topic, minutesPerDay, meta),
      });
    }
    phases.push(phase);
    dayCursor += cnt;
    topicCursor++;
  });

  const title = level ? `${goalRaw} · ${level}${days} 天学习计划` : `${goalRaw} · ${days} 天学习计划`;
  return {
    id: `plan_${rnd()}`,
    goal: goalRaw,
    title,
    subject: subjectKey,
    subjectLabel: meta.label,
    level,
    days,
    minutesPerDay,
    createdAt: Date.now(),
    phases,
    tips: meta.tips,
  };
}

/* ============================ 离线题库 ============================ */

const QUIZ_BANK = [
  // Python
  { tags: ['python', '编程', '数据类型'], question: '在 Python 中，type(3.0) 的结果是什么？', options: ['int', 'float', 'str', 'bool'], answer: 'B', explanation: '带小数点的数字是浮点数 float；3 才是 int。' },
  { tags: ['python', '编程', '变量'], question: '下列哪个是 Python 中合法的变量名？', options: ['2name', 'my-name', '_score', 'class'], answer: 'C', explanation: '变量名不能以数字开头，不能包含连字符，也不能使用关键字 class；下划线开头是合法的。' },
  { tags: ['python', '编程', '列表'], question: '表达式 [1, 2, 3] + [4] 的结果是？', options: ['[1, 2, 3, 4]', '[5]', '运行报错', '[1, 2, 3, [4]]'], answer: 'A', explanation: '列表的 + 表示拼接，会返回一个新列表 [1, 2, 3, 4]。' },
  { tags: ['python', '编程', '字符串'], question: 'len("Python") 的结果是？', options: ['5', '6', '7', '运行报错'], answer: 'B', explanation: 'len() 返回字符串的字符个数，Python 共 6 个字符。' },
  { tags: ['python', '编程', '函数'], question: 'Python 中定义函数使用的关键字是？', options: ['func', 'def', 'function', 'void'], answer: 'B', explanation: 'Python 用 def 定义函数，例如：def add(a, b): return a + b。' },
  { tags: ['python', '编程', '运算'], question: '在 Python 中，print(10 // 3) 的输出是？', options: ['3.33', '3', '4', '1'], answer: 'B', explanation: '// 是整除（向下取整），10 // 3 的结果是 3；10 % 3 才是余数 1。' },
  { tags: ['python', '编程', '字典'], question: '要判断键 "name" 是否在字典 d 中，下列写法正确的是？', options: ['"name" in d', 'd.contains("name")', 'd.has("name")', 'd["name"] in d'], answer: 'A', explanation: 'Python 字典用 in 判断键是否存在，例如 "name" in d。' },
  // 数学
  { tags: ['数学', '一元二次方程', '方程'], question: '方程 x² - 5x + 6 = 0 的解是？', options: ['x = 2 或 x = 3', 'x = -2 或 x = -3', 'x = 1 或 x = 6', '无实数解'], answer: 'A', explanation: '因式分解得 (x - 2)(x - 3) = 0，所以 x = 2 或 x = 3。' },
  { tags: ['数学', '一元二次方程', '方程'], question: '一元二次方程 ax² + bx + c = 0（a ≠ 0）的判别式是？', options: ['b² - 4ac', 'b² + 4ac', '4ac - b²', '-b / (2a)'], answer: 'A', explanation: '判别式 Δ = b² - 4ac，用于判断根的情况；-b/(2a) 是对称轴。' },
  { tags: ['数学', '方程', '平方根'], question: '方程 x² - 4 = 0 的解是？', options: ['x = 2', 'x = -2', 'x = ±2', '无实数解'], answer: 'C', explanation: 'x² = 4，所以 x = 2 或 x = -2，即 x = ±2。' },
  { tags: ['数学', '一元二次方程', '方程'], question: '若 x = 1 是方程 x² + kx - 2 = 0 的一个根，则 k 等于？', options: ['1', '-1', '2', '3'], answer: 'A', explanation: '把 x = 1 代入：1 + k - 2 = 0，解得 k = 1。' },
  { tags: ['数学', '几何', '勾股定理'], question: '直角三角形的两条直角边长为 3 和 4，斜边长为？', options: ['3', '4', '5', '6'], answer: 'C', explanation: '由勾股定理，斜边² = 3² + 4² = 25，所以斜边长为 5。' },
  { tags: ['数学', '一元二次方程', '判别式'], question: '方程 x² + 2x + 1 = 0 的根的情况是？', options: ['两个不相等的实数根', '两个相等的实数根', '没有实数根', '无法判断'], answer: 'B', explanation: 'Δ = 2² - 4×1×1 = 0，所以有两个相等的实数根 x = -1。' },
  { tags: ['数学', '几何', '三角函数'], question: 'sin 30° 的值是？', options: ['1/2', '√2/2', '√3/2', '1'], answer: 'A', explanation: '特殊角三角函数值：sin 30° = 1/2，sin 45° = √2/2，sin 60° = √3/2。' },
  // 英语
  { tags: ['英语', '语法', '一般现在时'], question: 'She ___ to school by bus every day.', options: ['go', 'goes', 'going', 'gone'], answer: 'B', explanation: 'every day 表示一般现在时，主语 She 是第三人称单数，动词用 goes。' },
  { tags: ['英语', '语法', '现在完成时'], question: 'I have lived here ___ 2010.', options: ['for', 'since', 'in', 'at'], answer: 'B', explanation: 'since 后接时间点（2010），for 后接时间段（如 ten years）。' },
  { tags: ['英语', '词汇'], question: '下列哪个单词表示“环境”？', options: ['environment', 'equipment', 'experiment', 'entertainment'], answer: 'A', explanation: 'environment 环境；equipment 设备；experiment 实验；entertainment 娱乐。' },
  { tags: ['英语', '语法', '虚拟语气'], question: 'If I ___ you, I would accept the offer.', options: ['am', 'was', 'were', 'be'], answer: 'C', explanation: '与现在事实相反的虚拟语气中，be 动词一律用 were：If I were you…' },
  { tags: ['英语', '语法', '固定搭配'], question: '“look forward to” 后面应接？', options: ['动词原形', '动词-ing 形式', '动词过去式', '动词不定式'], answer: 'B', explanation: 'look forward to 中的 to 是介词，后接名词或动名词（-ing 形式）。' },
  { tags: ['英语', '语法', '固定搭配'], question: 'He is good at ___.', options: ['swim', 'swam', 'swimming', 'to swim'], answer: 'C', explanation: 'be good at 中的 at 是介词，后接动名词 swimming。' },
  // 物理
  { tags: ['物理', '牛顿运动定律', '力学'], question: '牛顿第二定律的表达式是？', options: ['F = ma', 'F = mv', 'E = mc²', 'P = W / t'], answer: 'A', explanation: '牛顿第二定律：物体的加速度与合外力成正比，F = ma。' },
  { tags: ['物理', '力学', '平衡'], question: '物体做匀速直线运动时，它所受的合力？', options: ['一定为零', '一定不为零', '方向一定不断变化', '无法判断'], answer: 'A', explanation: '匀速直线运动加速度为零，由牛顿第二定律，合力为零。' },
  { tags: ['物理', '力学', '单位'], question: '国际单位制中，力的单位是？', options: ['焦耳', '牛顿', '瓦特', '帕斯卡'], answer: 'B', explanation: '力的单位是牛顿（N）；焦耳是能量单位，瓦特是功率单位，帕斯卡是压强单位。' },
  { tags: ['物理', '力学', '自由落体'], question: '在地球表面附近做自由落体运动，加速度约为？', options: ['1 m/s²', '9.8 m/s²', '10 km/s²', '0'], answer: 'B', explanation: '重力加速度 g 约为 9.8 m/s²（粗略计算时常取 10 m/s²）。' },
  // 学习方法
  { tags: ['学习方法'], question: '艾宾浩斯遗忘曲线告诉我们，复习应该？', options: ['一次性集中突击', '间隔重复', '只读不测', '尽量压缩睡眠'], answer: 'B', explanation: '遗忘先快后慢，在遗忘发生前进行间隔重复，能显著提高长期记忆效果。' },
  { tags: ['学习方法'], question: '下列哪种学习方式更有利于真正掌握知识？', options: ['反复阅读并划线', '合上书本主动回忆', '只观看视频', '整段抄写原文'], answer: 'B', explanation: '主动回忆（提取练习）能检验记忆并强化神经通路，效果优于被动重读。' },
  { tags: ['学习方法'], question: '“番茄工作法”一个番茄钟的时长通常是？', options: ['10 分钟', '25 分钟', '90 分钟', '3 小时'], answer: 'B', explanation: '一个标准番茄钟是 25 分钟专注 + 5 分钟休息，每 4 个番茄钟后休息更久。' },
  { tags: ['学习方法'], question: '费曼学习法的核心是？', options: ['用最简单的话把知识讲给别人听', '把书读三遍', '只做难题', '背下所有公式'], answer: 'A', explanation: '费曼学习法：用通俗语言向别人解释一个概念，讲不清的地方就是还没懂的地方。' },
];

function pickFallbackQuiz(topic = '', count = 4) {
  const t = String(topic).toLowerCase();
  const scored = QUIZ_BANK.map((q, i) => {
    let score = 0;
    for (const tag of q.tags) if (t.includes(tag.toLowerCase())) score += 2;
    for (const word of q.question.toLowerCase().split(/[\s，。？?]+/)) {
      if (word.length >= 2 && t.includes(word)) score += 1;
    }
    return { q, score, i };
  }).sort((a, b) => b.score - a.score || a.i - b.i);
  const n = clamp(count, 1, 6);
  const picked = scored.slice(0, n).map((s, i) => ({
    id: `q${i + 1}`,
    question: s.q.question,
    options: s.q.options.slice(),
    answer: s.q.answer,
    explanation: s.q.explanation,
  }));
  return picked;
}

/* ============================ 离线闪卡 ============================ */

const CARD_BANK = [
  // Python
  { tags: ['python', '编程'], front: 'Python 中列表（list）和元组（tuple）的区别？', back: '列表可变、用方括号 [ ]；元组不可变、用圆括号 ( )。需要修改内容用列表，需要保护数据用元组。' },
  { tags: ['python', '编程'], front: 'Python 的字典（dict）是什么？', back: '键值对（key: value）的集合，通过键快速查找值，例如 d = {"name": "小明", "age": 18}；键必须可哈希且唯一。' },
  { tags: ['python', '编程'], front: '如何用 def 定义一个函数？', back: 'def 函数名(参数):\n    """说明"""\n    函数体\n    return 结果\n例如：def add(a, b):\n    return a + b' },
  { tags: ['python', '编程'], front: 'try / except 的作用是什么？', back: '捕获并处理程序运行时的异常，避免程序直接崩溃：\ntry:\n    可能出错的代码\nexcept ValueError as e:\n    print("出错了：", e)' },
  { tags: ['python', '编程'], front: 'Python 中 for 循环和 while 循环的区别？', back: 'for 用于遍历序列/集合（如列表、字符串、range），次数通常确定；while 在条件为真时重复执行，适合次数不确定的场景。' },
  { tags: ['python', '编程'], front: '什么是虚拟环境（venv）？', back: '为每个项目创建独立的 Python 依赖环境，避免不同项目的包版本互相冲突。常用：python -m venv .venv 创建，激活后用 pip 安装依赖。' },
  { tags: ['python', '编程'], front: '列表推导式是什么？', back: '用一行代码生成列表，例如 [x*x for x in range(1, 6)] → [1, 4, 9, 16, 25]；可加条件 [x for x in nums if x % 2 == 0]。' },
  { tags: ['python', '编程'], front: 'Python 中 == 和 is 的区别？', back: '== 比较值是否相等；is 比较是否是同一个对象（内存地址）。判断 None 时约定用 is None。' },
  // 英语
  { tags: ['英语', '词汇', '四级'], front: 'environment', back: 'n. 环境；自然环境\n例句：We should protect the environment.' },
  { tags: ['英语', '词汇', '四级'], front: 'significant', back: 'adj. 重要的；显著的；有意义的\n例句：This is a significant improvement.' },
  { tags: ['英语', '词汇', '四级'], front: 'contribute', back: 'v. 贡献；促成；投稿\n搭配：contribute to 有助于；为……作贡献' },
  { tags: ['英语', '词汇', '四级'], front: 'opportunity', back: 'n. 机会；时机\n搭配：take the opportunity to do sth. 抓住机会做某事' },
  { tags: ['英语', '词汇', '四级'], front: 'maintain', back: 'v. 维持；保持；维修；坚持认为\n例句：maintain a good balance between work and life' },
  { tags: ['英语', '词汇', '四级'], front: 'be aware of', back: '意识到；知道\n例句：We should be aware of the importance of teamwork.' },
  { tags: ['英语', '词汇', '四级'], front: 'in terms of', back: '就……而言；在……方面\n例句：In terms of quality, this product is the best.' },
  { tags: ['英语', '词汇', '四级'], front: 'look forward to', back: '期待；盼望（to 是介词，后接名词或动名词）\n例句：I look forward to hearing from you.' },
  { tags: ['英语', '语法'], front: '现在完成时的结构 and 用法？', back: 'have/has + 过去分词。表示过去发生的动作对现在造成影响，或从过去持续到现在的动作（常与 since/for 连用）。' },
  { tags: ['英语', '语法'], front: '虚拟语气（与现在事实相反）的基本结构？', back: 'If + 主语 + 动词过去式（be 用 were）, 主语 + would/could/might + 动词原形。例：If I were you, I would take it.' },
  // 数学
  { tags: ['数学', '一元二次方程', '公式'], front: '一元二次方程的求根公式', back: '对于 ax² + bx + c = 0（a ≠ 0）：\nx = (-b ± √(b² - 4ac)) / (2a)，要求判别式 Δ = b² - 4ac ≥ 0。' },
  { tags: ['数学', '一元二次方程', '公式'], front: '判别式 Δ 与根的关系', back: 'Δ = b² - 4ac：Δ > 0 两个不等实根；Δ = 0 两个相等实根；Δ < 0 无实数根。' },
  { tags: ['数学', '公式'], front: '完全平方公式', back: '(a + b)² = a² + 2ab + b²\n(a - b)² = a² - 2ab + b²' },
  { tags: ['数学', '公式'], front: '平方差公式', back: 'a² - b² = (a + b)(a - b)' },
  { tags: ['数学', '几何'], front: '勾股定理', back: '直角三角形两条直角边 a、b 与斜边 c 满足：a² + b² = c²。常见勾股数：3,4,5；5,12,13；8,15,17。' },
  { tags: ['数学', '三角函数'], front: '特殊角的正弦、余弦值', back: 'sin 30° = 1/2，sin 45° = √2/2，sin 60° = √3/2；\ncos 30° = √3/2，cos 45° = √2/2，cos 60° = 1/2。' },
  { tags: ['数学', '微积分', '导数'], front: '导数的定义式', back: "f'(x₀) = lim(Δx→0) [f(x₀ + Δx) - f(x₀)] / Δx；几何意义是曲线在 x₀ 处切线的斜率。" },
  { tags: ['数学', '微积分', '积分'], front: '分部积分公式', back: '∫u dv = uv - ∫v du（选择 u 时可按“反对幂指三”的顺序优先）。' },
  // 物理
  { tags: ['物理', '力学', '牛顿运动定律'], front: '牛顿第二定律', back: 'F合 = ma：物体加速度的大小与合外力成正比、与质量成反比，方向与合外力相同。' },
  { tags: ['物理', '力学', '运动学'], front: '匀变速直线运动的速度公式', back: 'v = v₀ + at（v₀ 初速度，a 加速度，t 时间）。' },
  { tags: ['物理', '力学', '运动学'], front: '匀变速直线运动的位移公式', back: 'x = v₀t + ½at²；不含时间的公式：v² - v₀² = 2ax。' },
  { tags: ['物理', '电学'], front: '欧姆定律', back: 'I = U / R（电流 = 电压 ÷ 电阻），适用于纯电阻电路。' },
  // 学习方法
  { tags: ['学习方法'], front: '什么是间隔重复（Spaced Repetition）？', back: '在快要遗忘时安排复习，且每次复习间隔逐渐拉长，例如 1 天、2 天、4 天、7 天、15 天，用较少时间换来长期记忆。' },
  { tags: ['学习方法'], front: '什么是主动回忆（Active Recall）？', back: '合上资料，尝试从记忆中提取答案或复述知识，再对照检查。它比重复阅读更能暴露真实掌握情况。' },
  { tags: ['学习方法'], front: '费曼学习法四步', back: '① 选一个概念；② 用最简单的话讲给别人（或假装给小孩）听；③ 卡壳的地方回去查资料；④ 再用更通俗的语言重讲一遍。' },
  { tags: ['学习方法'], front: '错题三问', back: '① 我当时是怎么想的？错在哪？② 正确思路的每一步依据是什么？③ 下次遇到同类题要注意什么？' },
  { tags: ['学习方法'], front: '番茄工作法怎么用？', back: '专注 25 分钟 → 休息 5 分钟，完成 4 个番茄钟后休息 15–30 分钟；期间只做一件事，被打断就重来。' },
];

function pickFallbackCards(topic = '', count = 6) {
  const t = String(topic).toLowerCase();
  const scored = CARD_BANK.map((c, i) => {
    let score = 0;
    for (const tag of c.tags) if (t.includes(tag.toLowerCase())) score += 2;
    return { c, score, i };
  }).sort((a, b) => b.score - a.score || a.i - b.i);
  const n = clamp(count, 3, 10);
  return scored.slice(0, n).map((s, i) => ({ id: `c${i + 1}`, front: s.c.front, back: s.c.back }));
}

function fallbackReplyForPlan(plan) {
  return `我已经为你生成了一份「${plan.goal}」的 ${plan.days} 天学习计划，每天约 ${plan.minutesPerDay} 分钟。打开计划页可以查看每天的任务并打卡；建议从今天的任务开始，完成后回来告诉我，我再帮你调整。`;
}

function fallbackReplyForQuiz(topic, count) {
  return `我围绕「${topic}」准备了 ${count} 道题。先自己做一遍，再对照解析；做错的题会自动进入错题本，过两天我会提醒你重做。`;
}

function fallbackReplyForCards(topic, count) {
  return `我把「${topic}」整理成了 ${count} 张闪卡。先回忆再看背面，按「忘记 / 模糊 / 记得 / 熟练」打分，系统会自动安排下次复习时间。`;
}

/* ============================ 本地知识讲解 ============================ */

const KNOWLEDGE = [
  {
    re: /牛顿(第二|二)|第二定律|F\s*合?\s*=\s*ma/i,
    md: `### 牛顿第二定律：F合 = ma

**先想一个生活现象**：用同样大的力推购物车，空车和满车哪个更容易加速？——这说明加速度和**质量**有关。

**核心结论**
- 物体的加速度 a 与所受**合外力** F合 成正比，与质量 m 成反比；
- 方向：加速度方向与**合外力方向相同**；
- 公式：F合 = ma（N、kg、m/s²）。

**解题三步**
1. 选研究对象，画受力分析图；
2. 求合外力（建坐标、正交分解，注意正负号）；
3. 由 F合 = ma 求加速度，再用运动学公式求速度或位移。

**易错点**
- 用的是“合外力”，不能只代某一个力；
- 单位统一为国际单位；
- 加速度方向由合外力决定，与速度方向不一定相同。`,
  },
  {
    re: /一元二次|求根公式|判别式/,
    md: `### 一元二次方程怎么解？

一般形式：ax² + bx + c = 0（a ≠ 0）。

**方法一：因式分解（最快）**
x² - 5x + 6 = 0 → 找两个数乘积为 6、和为 -5 → -2 和 -3 → (x - 2)(x - 3) = 0 → x = 2 或 x = 3。

**方法二：求根公式（万能）**
x = (-b ± √(b² - 4ac)) / (2a)，先算判别式 Δ = b² - 4ac：
- Δ > 0：两个不等实根
- Δ = 0：两个相等实根
- Δ < 0：无实数根

**小测**：x² + 2x - 3 = 0 的判别式和根分别是多少？
（先自己算，再看答案：Δ = 4 + 12 = 16，x = 1 或 x = -3）`,
  },
  {
    re: /勾股|直角三角形.*斜边|斜边.*直角/,
    md: `### 勾股定理

**内容**：直角三角形两条直角边 a、b 与斜边 c 满足 **a² + b² = c²**。

**怎么用**
1. 先确认是直角三角形，并分清直角边和斜边（斜边对着直角，最长）；
2. 已知两边求第三边：c = √(a² + b²)，或 a = √(c² - b²)；
3. 常见勾股数：3,4,5；5,12,13；8,15,17。

**易错点**：只有直角三角形才能用；不要把斜边当成直角边代入。`,
  },
  {
    re: /现在完成时|have\s*\/?\s*has\s*\+?\s*过去分词/i,
    md: `### 现在完成时：have/has + 过去分词

**用法一：过去的动作对现在有影响**
I have lost my key.（钥匙过去丢的，现在还没找到。）

**用法二：从过去持续到现在**
I have lived here for ten years. / since 2016.

**和一般过去时的区别**
- 一般过去时只说过去发生的事，与现在无关：I lost my key yesterday.
- 现在完成时强调“对现在的影响”：I have lost my key.（所以现在进不了门。）

**标志词**：already、yet、just、ever、never、since、for、so far。

**小练习**：用 since 或 for 填空：She has worked here ___ 2019.（答案：since）`,
  },
  {
    re: /时态|一般现在时|一般过去时|进行时|将来时/,
    md: `### 英语核心时态速览

- **一般现在时**：do / does —— 习惯、客观事实
- **一般过去时**：did —— 过去发生的事
- **现在进行时**：am / is / are + doing —— 此刻正在进行
- **现在完成时**：have / has + done —— 过去影响现在，或持续到现在
- **一般将来时**：will do / be going to do —— 将来的计划或预测

**判断三步**：看时间标志词 → 看动作与现在的关系 → 检查主语与动词形式是否一致。

告诉我具体句子，我可以带你逐句分析。`,
  },
  {
    re: /光合作用|光合/,
    md: `### 光合作用

**场所**：叶绿体（含叶绿素）。

**总反应式**：二氧化碳 + 水 --光能/叶绿素--> 有机物（储存能量）+ 氧气

**实质**：把光能转化为化学能，把无机物合成有机物。

**两个阶段**
1. 光反应：需要光，在类囊体薄膜上进行，产生 ATP 和 NADPH，释放氧气；
2. 暗反应（碳反应）：在叶绿体基质中进行，固定二氧化碳、合成糖类。

**易错点**：氧气来自水的光解，不是来自二氧化碳；暗反应不是“晚上才进行”，而是不直接需要光。`,
  },
  {
    re: /呼吸作用/,
    md: `### 细胞呼吸

**有氧呼吸总反应式**：C₆H₁₂O₆ + 6O₂ + 6H₂O --酶--> 6CO₂ + 12H₂O + 能量

**三个阶段**
1. 细胞质基质：葡萄糖 → 丙酮酸 + 少量能量；
2. 线粒体基质：丙酮酸 + 水 → CO₂ + 少量能量；
3. 线粒体内膜：产生大量能量和水。

**无氧呼吸**：在细胞质基质中进行，产生乳酸或酒精 + CO₂。

**小结**：光合作用储存能量，呼吸作用释放能量，二者通过 CO₂ 和 O₂ 相互联系。`,
  },
  {
    re: /欧姆定律|电压.*电阻|电阻.*电压|U\s*=\s*I\s*R/i,
    md: `### 欧姆定律

**内容**：导体中的电流跟电压成正比、跟电阻成反比。

**公式**：I = U / R（变形：U = IR，R = U / I）。

**注意**：R = U / I 只是测量/计算式，电阻是导体本身的性质，与电压、电流无关。

**串联**：I 处处相等，U总 = U₁ + U₂，R总 = R₁ + R₂。
**并联**：U 处处相等，I总 = I₁ + I₂，1/R总 = 1/R₁ + 1/R₂。

**小练习**：6 Ω 电阻两端加 12 V 电压，通过它的电流是多少？（答案：I = 12/6 = 2 A）`,
  },
  {
    re: /python/i,
    md: `### Python 入门要点

**变量与类型**：name = "小明"（str）、age = 18（int）、score = 92.5（float）、ok = True（bool）。可以用 type(x) 查看类型。

**列表与元组**
- 列表可变：nums = [1, 2, 3]，可追加/修改；
- 元组不可变：point = (3, 4)。

**函数**
\`\`\`python
def add(a, b):
    return a + b
\`\`\`

**条件与循环**
\`\`\`python
for i in range(1, 5):
    if i % 2 == 0:
        print(i, "是偶数")
\`\`\`

**学习建议**：语法点不要只看，要亲手敲一遍；遇到报错先读最后一行。想系统学，可以对我说：“帮我制定一个 14 天、每天 60 分钟的 Python 入门计划”。`,
  },
  {
    re: /背单词|记单词|单词记不住|词汇量|怎么背词/,
    md: `### 单词怎么背才不浪费时间？

1. **在例句里记**：一个词配一个短句，比孤立背拼写牢得多；
2. **主动回忆**：看中文说英文、看英文说意思，想不起来再看答案；
3. **间隔重复**：当天、第 2 天、第 4 天、第 7 天各过一遍（我的「闪卡」功能会自动帮你排期）；
4. **高频优先**：先背真题里的高频词，别从 A 背到 Z。

**今天就做**：把最难记的 10 个词做成闪卡，对它们说：“把「…… 」做成 10 张闪卡”。`,
  },
];

function guessTopic(message) {
  return String(message || '')
    .replace(/^(请|帮我|给我|讲讲|讲一下|解释一下|解释|说说|什么是|什么是|介绍一下|我想知道|我想问|问一下)+/, '')
    .replace(/[。？！?!，,].*$/, '')
    .replace(/(是什么意思|是什么|怎么理解|怎么用|怎么算|怎么学|好不好|对吗)$/, '')
    .trim()
    .slice(0, 30) || '这个问题';
}

function fallbackChat(message, context = {}) {
  const m = String(message || '');
  if (/^(你好|您好|嗨|hi|hello|在吗|哈喽)/i.test(m.trim())) {
    return '你好，我是启学 👋 你的 AI 学习搭子。我可以帮你：\n\n- **制定学习计划**：比如“帮我制定一个 14 天、每天 60 分钟的 Python 入门计划”\n- **出题测验**：比如“出 4 道一元二次方程的选择题”\n- **制作闪卡**：比如“把英语四级高频词汇做成 8 张闪卡”\n- **讲解知识点**：比如“讲讲牛顿第二定律”\n\n告诉我你想学什么、目标是什么，我们现在就开始。';
  }
  for (const k of KNOWLEDGE) {
    if (k.re.test(m)) {
      let tail = '';
      if (context && context.planGoal) tail = `\n\n---\n想要系统练习？可以对我说：“围绕「${context.planGoal}」出 4 道选择题”。`;
      return k.md + tail;
    }
  }
  if (/怎么学|学习方法|记不住|效率|复习|遗忘|专注/.test(m)) {
    return '给你一套通用的高效学习法：\n\n1. **先搭框架**：用 5 分钟列出这一章的知识目录，知道要学什么。\n2. **主动回忆**：合上书本，尝试复述要点，卡住的地方才是要补的。\n3. **间隔重复**：今天、明天、第 3 天、第 7 天各复习一次。\n4. **错题三问**：错在哪 → 正确思路 → 下次注意什么。\n5. **番茄专注**：25 分钟只做一件事，之后休息 5 分钟。\n\n你想先从哪一科开始？我可以直接帮你生成一份可打卡的计划。';
  }
  if (/计划|规划|安排|怎么学完|备考/.test(m)) {
    return '好啊！为了把计划做得更适合你，告诉我三件事：\n\n1. 你想学什么（科目/目标，例如 Python 入门、英语四级）\n2. 还剩多少天\n3. 每天能拿出多少分钟\n\n你也可以直接说：“帮我制定一个 14 天、每天 60 分钟的 Python 入门计划”，我就马上生成。';
  }
  const topic = guessTopic(m);
  return `关于「${topic}」，我先不急着给结论，想确认两件事：\n\n1. 你现在对它的了解有多少？（完全没学过 / 学过但不熟 / 会做题但容易错）\n2. 你具体卡在哪一步？（概念不理解 / 公式不会用 / 读不懂题目）\n\n你可以把题目或困惑再发给我，我会分步骤引导你。也可以让我：\n\n- 帮你**制定学习计划**（例如：“帮我制定一个 14 天的学习计划”）\n- 出几道**测验题**（例如：“出 4 道选择题考考我”）\n- 制作**闪卡**（例如：“把今天学的内容做成 8 张闪卡”）`;
}


window.QixueContent = { buildPlan, detectSubject, pickFallbackQuiz, pickFallbackCards, fallbackReplyForPlan, fallbackReplyForQuiz, fallbackReplyForCards, fallbackChat, clamp };
