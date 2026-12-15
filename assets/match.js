/* ============================================================
   match.js — 首页「岗位匹配评估」：粘贴岗位要求 → 对照站上经历 → 0–100
   纯本地规则匹配，不联网、不上传
   ============================================================ */

(() => {
  const openBtn = document.getElementById("hh-match-open");
  const dlg = document.getElementById("hm-dialog");
  const form = document.getElementById("hm-form");
  const ta = document.getElementById("hm-ta");
  const runBtn = document.getElementById("hm-run");
  const clearBtn = document.getElementById("hm-clear");
  const status = document.getElementById("hm-status");
  const result = document.getElementById("hm-result");
  const copyBtn = document.getElementById("hm-copy");
  const copyStatus = document.getElementById("hm-copy-status");
  if (!openBtn || !dlg || !form || !ta) return;

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (e) {
      return false;
    }
  }

  function buildReport(res) {
    const b = band(res.score);
    const lines = [];
    lines.push("【黄晖铖 · 岗位匹配评估报告】");
    lines.push(`综合得分：${res.score} / 100（${b.t}）`);
    lines.push(
      `命中 ${res.hits.length} 项 · 部分 ${res.parts.length} 项 · 没对上 ${res.misses.length} 项 · 加权匹配 ${res.ratio}% · 共识别 ${res.count} 条要求点`
    );
    if (res.hits.length) {
      lines.push(
        `对得上的核心依据：${res.hits.slice(0, 6).map((x) => x.label).join("、")}${res.hits.length > 6 ? " 等" : ""}`
      );
    }
    if (res.parts.length) {
      lines.push(
        `部分沾边：${res.parts.map((x) => `${x.label}（${x.gap || x.ev}）`).join("；")}`
      );
    }
    if (res.misses.length) {
      lines.push(
        `待确认缺口：${res.misses.map((x) => `${x.label}（${x.gap || "站上没写过这块经历"}）`).join("；")}`
      );
    }
    lines.push("—— 来源：黄晖铖作品集 · 岗位匹配评估（规则匹配，仅供初筛参考）");
    return lines.join("\n");
  }

  /* ---------- 简历侧的知识：每条规则 = 岗位提到的一个要求点 ---------- */

  const RULES = [
    // 学历 / 身份
    { id: "edu_master", label: "硕士学历", w: 1, re: /硕士|研究生|master|硕研/i, h: 1,
      ev: "河海大学 工商管理硕士（项目管理方向，2027 届）" },
    { id: "edu_bachelor", label: "本科学历", w: 1, re: /本科|学士|bachelor|统招/i, h: 1,
      ev: "本科 计算机科学与技术（广东白云学院）+ 硕士在读" },
    { id: "edu_211", label: "211 / 双一流院校", w: 1, re: /211|双一流|重点院校|名校/, h: 1,
      ev: "河海大学（211 / 双一流）" },
    { id: "edu_985", label: "985 院校", w: 1, h: 0.5,
      fn: (t) => (/985/.test(t) && !/211|双一流/.test(t)
        ? { ev: "河海大学（211 / 双一流）", gap: "河海大学为 211 / 双一流院校，非 985" }
        : null) },
    { id: "edu_college", label: "大专及以上", w: 1, re: /大专|专科|学历不限|不限学历/, h: 1,
      ev: "硕士在读，高于要求" },
    { id: "fresh", label: "应届 / 校招", w: 1, re: /应届|校招|校园招聘|2026\s*届|2027\s*届|毕业生|管培|培训生|储备干部/, h: 1,
      ev: "2027 届，2027.06 毕业，可提前实习" },
    { id: "major_cs", label: "计算机 / 理工科专业", w: 1, re: /计算机|软件工程|信息技术|电子信息|理工科|工科|计算机相关|it\s*相关/i, h: 1,
      ev: "本科 计算机科学与技术" },
    { id: "major_mgmt", label: "管理 / 工程管理专业", w: 1, re: /工商管理|管理类|工程管理|管理科学|经管|商科|管理相关专业|项目管理(?:专业|方向)/, h: 1,
      ev: "硕士 工商管理 · 项目管理方向" },
    { id: "major_stats", label: "统计 / 数学专业", w: 1, re: /统计学?|数学|应用数学|计量/, h: 0.3,
      ev: "做过数据选品、成本收益测算与 SQL 取数", gap: "不是统计 / 数学科班，数字底子是 Excel 透视、SQL 和项目里的测算，够用但不深" },
    { id: "years", label: "工作年限", w: 1, years: true },

    // 经历 / 领域
    { id: "pm_exp", label: "项目管理经验", w: 1.4, re: /项目管理|项目专员|项目助理|项目经理|项目负责人|项目主管|pmo|甲方|业主单位|业主方|项目.{0,4}(跟进|管理|协调|执行|排期)/i, h: 1,
      ev: "国企甲方项目管理专员（2024.05–2025.07），7 个政府投资项目从申报跟到竣工结算" },
    { id: "lifecycle", label: "项目全流程", w: 1.2, re: /全过程|全流程|立项|申报|招投标|竣工|验收|结算|交付/, h: 1,
      ev: "7 个项目：申报 → 评审 → 施工 → 竣工验收 → 结算闭环" },
    { id: "gov", label: "政府 / 国企项目", w: 0.8, re: /政府|国企|事业单位|政企|公共|基建|市政/, h: 1,
      ev: "海丰县投资控股集团（国企）· 7 个政府投资项目" },
    { id: "power", label: "电力 / 能源", w: 0.8, re: /电力|供电|电网|能源|迁改/, h: 1,
      ev: "电力迁改项目 + 园区供电迁改 AI Agent 原型「园智汇」" },
    { id: "construction", label: "工程 / 施工行业", w: 0.9, re: /(?:土木|建筑|市政|基建|电力|建设|机电)工程|工程(?:项目|施工|建设|造价|监理)|施工|监理|图纸|设计变更|建筑|造价/, h: 1,
      ev: "电力迁改、垦造水田、百千万工程等工程一线；牵头图纸会审、专家评审、竣工验收" },
    { id: "supplier", label: "合同 / 采购 / 结算", w: 0.9, re: /供应商|采购|招标|合同|成本|预算|结算|造价/, h: 1,
      ev: "供应商协调、材料设备进场管控、进度与结算闭环" },
    { id: "game", label: "游戏行业 / 玩家", w: 1, re: /游戏|手游|端游|二次元|玩家/, h: 0.5,
      ev: "长期深度玩家：明日方舟 400 干员 / 330 皮肤，逆水寒、燕云十六声一直在玩",
      gap: "没有游戏公司 / 游戏项目的正式经历，只有玩家视角和项目管理能力的迁移" },
    { id: "retail", label: "零售 / 供应链 / 电商", w: 0.9, re: /零售|商超|电商|快消|门店|选品|供应链|物流|品类/, h: 1,
      ev: "苏果智选：华润苏果门店品类结构与陈列优化（省研究生大赛二等奖）；甲方侧供应商与材料协调" },
    { id: "ai", label: "AI / AIGC / 大模型", w: 1, re: /人工智能|大模型|aigc|智能体|agent|llm|prompt|提示词|\bai\b/i, h: 1,
      ev: "自研多角色 AI Agent 原型「园智汇」（17 业务域 / 15 角色 / 198 权限）；AIGC 视频与插画" },

    // 方法论
    { id: "agile", label: "敏捷 / Scrum", w: 1.2, re: /敏捷|scrum|迭代|sprint|站会|回顾会/i, h: 1,
      ev: "Professional Scrum Master™ II（PSM II）；园智汇按迭代推进，设 DoD 与 8 道质量门禁" },
    { id: "wbs", label: "WBS / 排期 / 里程碑", w: 1, re: /wbs|工作分解|甘特|里程碑|排期|计划管理|项目计划/i, h: 1,
      ev: "主导 WBS 拆解、里程碑、周期规划与风险清单" },
    { id: "risk", label: "风险 / 质量 / 变更", w: 1, re: /风险|变更|质量|门禁|dod|完成标准|管控/i, h: 1,
      ev: "风险预案、变更管理、DoD 完成标准与 8 道自动化质量门禁" },
    { id: "req", label: "需求分析 / 原型", w: 1, re: /需求|prd|产品设计|产品经理|原型|方案设计/i, h: 1,
      ev: "需求梳理 → 原型：园智汇、苏果智选、水之子（Axure / Figma）" },
    { id: "analysis", label: "数据分析 / 调研", w: 0.9, re: /数据分析|分析报告|商业分析|市场调研|竞品|洞察|商业计划|测算/, h: 1,
      ev: "SWOT / PEST、成本收益测算、选品分析；省研究生大赛二等奖" },
    { id: "docs", label: "文档 / 归档 / 纪要", w: 0.8, re: /文档|归档|档案|纪要|报告|公文|材料|规范|制度/, h: 1,
      ev: "统筹工程档案；牵头评审 / 图纸会审 / 竣工验收并跟进决议闭环" },
    { id: "comm", label: "沟通 / 协调 / 推动", w: 1.2, re: /沟通|协调|对接|干系人|利益相关方|跨部门|跨团队|多方|组织|汇报|推动/, h: 1,
      ev: "甲方对接枢纽：设计、施工、监理、供电多方接口" },
    { id: "learn", label: "学习能力 / 自驱", w: 0.7, re: /学习能力|持续学习|快速学习|乐于学习|善于学习|自驱|快速上手|自学|主动性/, h: 1,
      ev: "计算机本科 → 项目管理硕士；自学 AI 工具并做出可运行原型" },
    { id: "english", label: "英语能力", w: 0.8, re: /英语|英文|english|cet|四六级|雅思|托福|外语/i, h: 1,
      ev: "南洋理工大学全英文授课「AI 前沿与商业创新」研修（结业）" },
    { id: "awards", label: "比赛 / 荣誉", w: 0.6, re: /比赛|大赛|获奖|奖项|奖学金|荣誉/, h: 1,
      ev: "江苏省研究生「AI 赋能管理」大赛二等奖；校级两项；硕士二等奖学金" },
    { id: "cert", label: "证书 / 持证", w: 0.7, re: /证书|持证|资格证|认证/, h: 1,
      ev: "PSM II、华为云云享专家、OSTA 物联网高级操作员、IBM SkillsBuild 终身职业技能认证" },
    { id: "psm", label: "PSM / Scrum 认证", w: 0.8, re: /psm|scrum\s*master|csm|敏捷认证/i, h: 1,
      ev: "Professional Scrum Master™ II（Scrum.org）" },
    { id: "pmp", label: "PMP / 软考 / 项目管理资格", w: 0.8, re: /pmp|prince2|软考|信息系统项目管理师|系统集成项目管理/i, h: 0.4,
      ev: "持 PSM II（Scrum.org 高级敏捷认证）+ OSTA 高级", gap: "PMP / 软考还没考；有 PSM II 与 OSTA 物联网高级操作员，Scrum 体系是实的" },

    // 工具
    { id: "excel", label: "Excel", w: 0.9, re: /excel|数据透视|vlookup|lookup|函数|电子表格/i, h: 1,
      ev: "Excel：数据透视表、VLOOKUP / IF 等函数、数据可视化" },
    { id: "sql", label: "SQL", w: 0.8, re: /sql|mysql|postgres|oracle|数据库|取数/i, h: 1,
      ev: "SQL：数据查询、取数分析与业务看板支持" },
    { id: "python", label: "Python", w: 0.8, re: /python|pandas|爬虫|脚本/i, h: 1,
      ev: "Python：写脚本；园智汇原型后端 FastAPI" },
    { id: "bi", label: "Power BI / Tableau", w: 0.8, re: /power\s*bi|tableau|(?:数据|业务|经营|报表|BI)\s*看板|可视化|报表|\bbi\b/i, h: 1,
      ev: "Power BI、Tableau、Excel 数据可视化" },
    { id: "office", label: "Office / PPT", w: 0.6, re: /office|word|ppt|powerpoint|办公软件/i, h: 1,
      ev: "Office（Word / PPT），商业计划书与路演" },
    { id: "feishu", label: "飞书 / 协同工具", w: 0.6, re: /飞书|lark|钉钉|企业微信|多维表格/i, h: 1,
      ev: "飞书：文档、多维表格、协同" },
    { id: "jira", label: "JIRA / 禅道", w: 0.7, re: /jira|禅道|tapd|confluence/i, h: 1,
      ev: "JIRA：issue、看板、迭代跟踪" },
    { id: "msproject", label: "Microsoft Project", w: 0.6, re: /ms\s*project|microsoft\s*project|(?:熟练|使用|掌握|会用)[^，。；\n]{0,12}\bproject\b/i, h: 0.5,
      ev: "排期用 WBS + 飞书 / Excel / JIRA", gap: "Microsoft Project 没正式用过，排期在飞书 / Excel / JIRA 里做，WBS 和甘特逻辑一样" },
    { id: "design", label: "Axure / Figma", w: 0.7, re: /axure|figma|墨刀|原型工具/i, h: 1,
      ev: "Axure、Figma 做原型" },
    { id: "xmind", label: "XMind / 思维导图", w: 0.5, re: /xmind|思维导图|脑图/i, h: 1,
      ev: "XMind：WBS 与业务域梳理" },

    // 全栈 / Web 开发基础（有毕业作品与原型凭证，但不算重型后端）
    { id: "fullstack", label: "全栈 / Web 开发", w: 1, re: /html5?|css|javascript|php|golang|go\s*语言|区块链|腾讯云|全栈/i, h: 0.7,
      ev: "本科毕业作品独立完成原生前端 + PHP/Golang 后端区块链管理系统并部署腾讯云；现有 React/FastAPI 原型实战",
      gap: "偏产品与原型落地全栈，非专职高并发后端/前端研发" },

    // 负向：硬门槛 / 非擅长方向，命中即进「没对上的」区
    { id: "phd", label: "博士学历", w: 1, re: /博士|phd/i, h: 0,
      gap: "目前为硕士在读，非博士学历" },
    { id: "heavy_eng", label: "重型后端 / 系统级研发栈", w: 1,
      re: /\bjava\b|spring\s*boot|c\+\+|\bc#|\brust\b|\bios\b|\bandroid\b|鸿蒙|k8s|kubernetes|docker|运维|嵌入式/i, h: 0,
      gap: "做过 PHP / Golang / Python 与原生前端全栈原型，但未从事重型企业级研发栈开发" },
    { id: "cad_eng_cert", label: "工程制图 / 算量 / 执业证", w: 1,
      re: /autocad|\bcad\b|revit|\bbim\b|广联达|一级建造师|二级建造师|一建(?!设)|二建(?!设)|造价师|注册电气/i, h: 0,
      gap: "偏甲方统筹与流程管理，未深度使用专业制图/算量软件，暂无建造师/造价师执业证" },
    { id: "finance_legal", label: "财税 / 法务 / ERP", w: 1,
      re: /\bcpa\b|\bacca\b|注册会计师|法考|法律职业资格|审计|税务|\bsap\b|erp\s*实施/i, h: 0,
      gap: "无财税/法务/SAP 专业背景与执业资格" },
    { id: "english_strong", label: "高分语言 / 海外经历", w: 1,
      re: /雅思\s*[78]|托福\s*10|专八|母语|流利口语|海外留学|海外工作/, h: 0,
      gap: "完成过南洋理工全英文研修，读写可应对，但无长期海外工作/留学或高分语言认证" },
  ];

  /* ---------- 示例 JD ---------- */

  const SAMPLES = [
    {
      name: "游戏项目管理（校招）",
      text:
        "岗位职责：\n1. 负责游戏项目研发进度跟进，拆解 WBS、制定里程碑与迭代排期；\n2. 协调程序、美术、策划等多方接口，组织例会并跟进决议闭环；\n3. 识别风险与变更，推进版本验收。\n任职要求：\n1. 2027 届本科及以上，计算机或管理类专业优先；\n2. 了解 Scrum / 敏捷开发流程，有 PSM 或 PMP 证书优先；\n3. 熟练使用 Excel、JIRA、飞书；\n4. 深度游戏玩家优先。",
    },
    {
      name: "工程项目管理（甲方）",
      text:
        "岗位职责：\n负责工程项目全过程管理，从立项申报、招投标到施工、竣工验收和结算；协调设计、施工、监理单位；管控进度、成本、质量与风险；整理归档工程资料，组织专家评审会并跟进决议。\n任职要求：\n本科及以上，工程管理、项目管理、计算机等相关专业；3 年以上工程管理经验；熟练使用 Excel、Project；持 PMP 或一级建造师优先；能接受出差。",
    },
    {
      name: "数据分析 / 运营",
      text:
        "岗位职责：\n负责业务数据分析与报表看板搭建，输出分析结论支持运营决策；梳理业务需求，撰写文档并推动跨团队落地。\n任职要求：\n本科及以上，统计、数学、计算机、管理相关专业；熟练使用 Excel、SQL、Python；会 Power BI 或 Tableau 优先；有商业分析比赛或项目经历优先；2027 届应届可投。",
    },
  ];

  /* ---------- 打分 ---------- */

  const CN = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

  function cn2num(s) {
    if (/^\d/.test(s)) return parseFloat(s);
    if (s === "十") return 10;
    if (s.length === 1) return CN[s] || 0;
    if (s[0] === "十") return 10 + (CN[s[1]] || 0);
    if (s[1] === "十") return (CN[s[0]] || 0) * 10 + (s[2] ? CN[s[2]] || 0 : 0);
    return 0;
  }

  function yearsNeeded(text) {
    // 区间只在「经验 / 工作 / 从业 / 任职 / 以上」语境里认，避免把「3-5 年规划」或「25-26 年」当年限
    const rangeA = text.match(/(?:经验|工作|从业|任职|以上)[^，。；、\n]{0,8}?(\d{1,2})\s*[-~–—到至]\s*(\d{1,2})\s*年/);
    const rangeB = text.match(/(?<![\d.])(\d{1,2})\s*[-~–—到至]\s*(\d{1,2})\s*年(?:以上|及以上)?(?:相关)?(?:工作|从业)?经验/);
    const range = rangeA || rangeB;
    if (range) {
      const lo = +range[1];
      const hi = +range[2];
      if (lo > 0 && hi > 0 && lo <= hi && hi <= 30) return lo;
    }
    const a = text.match(/(?<![\d.\-–—~到至])(\d+(?:\.\d+)?|[一二两三四五六七八九十]+)\s*年(?:以上|及以上)?[^，。；、\n]{0,12}?经验/);
    if (a) {
      const n = cn2num(a[1]);
      if (n > 0 && n <= 30) return n;
    }
    const b = text.match(/经验[^，。；、\n]{0,8}?(?<![\d.\-–—~到至])(\d+(?:\.\d+)?|[一二两三四五六七八九十]+)\s*年/);
    if (b) {
      const n = cn2num(b[1]);
      if (n > 0 && n <= 30) return n;
    }
    return null;
  }

  function yearsHit(n) {
    const ev = "全职 1 年 2 个月（2024.05–2025.07，国企甲方项目管理专员，完整推进 7 个政府投资项目）+ 硕士在读 AI 原型实战";
    const gap = `JD 写 ${n} 年经验：我全职 1 年 2 个月（完成 7 个政府投资项目）+ 硕士在读，按「1 年全职 + 应届」谈更实在`;
    if (n <= 1) return { h: 1, ev };
    if (n <= 2) return { h: 0.7, ev };
    if (n <= 3) return { h: 0.5, ev, gap };
    if (n <= 5) return { h: 0.3, ev, gap };
    return { h: 0.15, ev, gap };
  }

  function band(score) {
    if (score >= 85) return { t: "很对得上", c: "#1c7a4e", d: "大部分要求都有对应经历，招聘方可直接约面细聊。" };
    if (score >= 70) return { t: "基本对得上", c: "#284696", d: "核心几条对得上，剩余缺口面试前先确认一下。" };
    if (score >= 55) return { t: "对上一半", c: "#b07a1f", d: "有明确缺口，看岗位是否愿意在看潜力上给机会。" };
    return { t: "差得比较多", c: "#b5342a", d: "岗位要的很多没做过，除非愿意培养，否则匹配度有限。" };
  }

  function analyze(raw) {
    const text = raw.replace(/\r/g, "");
    const hits = [];
    const parts = [];
    const misses = [];
    let won = 0;
    let all = 0;
    let count = 0;

    for (const r of RULES) {
      let h, ev, gap;
      if (r.years) {
        const n = yearsNeeded(text);
        if (n == null) continue;
        ({ h, ev, gap } = yearsHit(n));
      } else if (r.fn) {
        const res = r.fn(text);
        if (!res) continue;
        h = res.h != null ? res.h : r.h;
        ev = res.ev || r.ev || "";
        gap = res.gap || r.gap || "";
      } else if (r.re.test(text)) {
        h = r.h;
        ev = r.ev;
        gap = r.gap || "";
      } else {
        continue;
      }
      count++;
      all += r.w;
      won += r.w * h;
      if (h >= 0.999) hits.push({ label: r.label, ev });
      else if (h > 0) parts.push({ label: r.label, ev, gap });
      else misses.push({ label: r.label, gap });
    }

    if (count < 2 || all < 2) {
      return { err: "能识别的岗位要求太少，把任职要求贴完整一点再试（学历、经验、技能、证书这些）。" };
    }

    const score = Math.max(1, Math.min(100, Math.round((won / all) * 100)));
    return { score, hits, parts, misses, count, ratio: Math.round((won / all) * 100) };
  }

  /* ---------- 渲染 ---------- */

  let runId = 0;
  let lastRes = null;

  function flashCopy(msg, ok) {
    if (!copyStatus) return;
    copyStatus.textContent = msg;
    copyStatus.className = "hm-copy-status" + (ok ? " is-ok" : " is-err");
    window.clearTimeout(flashCopy._t);
    if (ok) {
      flashCopy._t = window.setTimeout(() => {
        if (copyStatus) copyStatus.textContent = "";
      }, 2600);
    }
  }

  function li(cls, mark, title, sub) {
    return `<li><span class="hm-ck${cls ? " " + cls : ""}">${mark}</span><div><b>${title}</b><em>${sub}</em></div></li>`;
  }

  function render(res) {
    lastRes = res;
    if (copyStatus) copyStatus.textContent = "";
    const b = band(res.score);
    const ring = document.getElementById("hm-ring");
    const num = document.getElementById("hm-num");
    document.getElementById("hm-band").textContent = b.t;
    document.getElementById("hm-line").textContent = b.d;
    document.getElementById("hm-meta").textContent =
      `命中 ${res.hits.length} 项 · 部分 ${res.parts.length} 项 · 没对上 ${res.misses.length} 项 · 加权匹配 ${res.ratio}% · 共识别 ${res.count} 条要求点`;

    ring.style.setProperty("--hm-c", b.c);
    ring.style.setProperty("--hm-p", reduce ? res.score : 0);
    num.textContent = String(res.score);
    if (!reduce) {
      const my = ++runId;
      requestAnimationFrame(() => {
        if (my !== runId) return;
        ring.style.setProperty("--hm-p", res.score);
      });
    }

    document.getElementById("hm-hits").innerHTML = res.hits.map((x) => li("", "✓", x.label, x.ev)).join("");
    document.getElementById("hm-parts").innerHTML = res.parts
      .map((x) => li("hm-ck--part", "◐", x.label, x.gap || x.ev))
      .join("");
    document.getElementById("hm-miss").innerHTML = res.misses
      .map((x) => li("hm-ck--miss", "✕", x.label, x.gap || "站上没写过这块经历"))
      .join("");

    document.getElementById("hm-hits-sec").hidden = !res.hits.length;
    document.getElementById("hm-parts-sec").hidden = !res.parts.length;
    document.getElementById("hm-miss-sec").hidden = !res.misses.length;
    document.getElementById("hm-hits-n").textContent = res.hits.length ? `· ${res.hits.length}` : "";
    document.getElementById("hm-parts-n").textContent = res.parts.length ? `· ${res.parts.length}` : "";
    document.getElementById("hm-miss-n").textContent = res.misses.length ? `· ${res.misses.length}` : "";

    result.hidden = false;
    status.textContent = "";
  }

  function say(msg) {
    status.textContent = msg;
    result.hidden = true;
    if (copyStatus) copyStatus.textContent = "";
  }

  function run() {
    const raw = ta.value || "";
    if (raw.trim().length < 10) {
      say("把岗位的任职要求贴进来（至少一两句），再点「开始匹配」。");
      ta.focus();
      return;
    }
    const res = analyze(raw);
    if (res.err) {
      say(res.err);
      return;
    }
    render(res);
    const panel = dlg.querySelector(".hm-panel");
    if (panel) panel.scrollTop = Math.max(0, result.offsetTop - 12);
  }

  /* ---------- 事件 ---------- */

  function openDialog() {
    if (typeof dlg.showModal === "function") {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.setAttribute("open", "");
    }
    window.setTimeout(() => ta.focus(), 60);
  }

  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      if (!lastRes) {
        flashCopy("先粘贴 JD 跑出结果再复制。", false);
        return;
      }
      copyBtn.disabled = true;
      const ok = await copyText(buildReport(lastRes));
      copyBtn.disabled = false;
      flashCopy(ok ? "已复制评估报告，可直接粘贴留档 ✓" : "复制失败，请手动选择文本复制", ok);
    });
  }

  openBtn.addEventListener("click", openDialog);

  dlg.querySelectorAll("[data-hm-close]").forEach((el) => {
    el.addEventListener("click", () => {
      if (typeof dlg.close === "function") dlg.close();
      else dlg.removeAttribute("open");
    });
  });

  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) dlg.close();
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    run();
  });

  ta.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") run();
  });

  clearBtn.addEventListener("click", () => {
    ta.value = "";
    say("");
    ta.focus();
  });

  const sampleBox = document.getElementById("hm-samples");
  if (sampleBox) {
    SAMPLES.forEach((s, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hm-sample";
      btn.textContent = s.name;
      btn.addEventListener("click", () => {
        ta.value = s.text;
        run();
      });
      sampleBox.appendChild(btn);
    });
  }
})();
