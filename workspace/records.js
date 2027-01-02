import { dayKey } from "./practice.js";
export const sections = {
  files: [
    "项目档案",
    "AI 项目|工程项目|数字化交付|数据分析|科研|游戏|其他",
    "进行中|收尾|暂缓|已归档",
    "项目名称",
    "背景与目标",
    "本人角色与关键动作",
    "结果、验收与证据",
    "复盘与下一步",
    "投入时间、费用与实际收益",
  ],
  jobs: [
    "春招台账",
    "工业数字化|能源装备|技术售前|项目管理|其他",
    "待投递|已投递|笔试|面试|待反馈|录用|已结束",
    "公司与岗位",
    "关键要求与地点",
    "匹配案例与简历版本",
    "真实反馈与追问",
    "下一步",
    "投递与面试日期",
  ],
  cases: [
    "案例投稿",
    "产品复盘|工程案例|技术实战|面试附件",
    "选题|撰写中|待核实|已投稿|已发布|退稿",
    "案例标题",
    "读者遇到什么问题",
    "做了什么取舍",
    "证据与尚未验证的结论",
    "发布渠道与下一步",
    "正文草稿",
  ],
  market: [
    "商业实验",
    "需求访谈|演示|试用|报价",
    "构想|在验证|暂缓|已结束",
    "实验名称",
    "用户与问题",
    "验证动作",
    "真实反馈",
    "下次决定",
    "报价、实收与成本",
  ],
  people: [
    "人脉与资源",
    "校友|导师|同行|资料",
    "待联系|已联系|待跟进|已结束",
    "称呼或资源名",
    "关联行业",
    "希望请教的问题",
    "沟通要点",
    "下一次联系",
    "可以提供的帮助",
  ],
  papers: [
    "科研收尾",
    "硕士论文|其他研究",
    "收尾|等待反馈|暂缓|已归档",
    "研究事项",
    "待处理意见",
    "修改位置",
    "验证依据",
    "提交或归档动作",
    "版本与日期",
  ],
  studio: [
    "创意工作室",
    "摄影|影像|游戏|写作",
    "暂缓|随手记|进行中|已归档",
    "作品名",
    "想法与动机",
    "创作过程",
    "成品与反馈",
    "下次开始的位置",
    "素材与授权",
  ],
  strategy: [
    "目标与决策",
    "季度目标|重要决定|月度复盘",
    "观察中|执行中|暂缓|已结束",
    "问题或目标",
    "为什么现在做",
    "选择与放弃",
    "结果证据",
    "重想的条件",
    "复查结论",
  ],
  money: [
    "个人收支",
    "收入|必要支出|订阅|储备",
    "计划|已发生|待核对",
    "事项",
    "金额与币种",
    "日期及周期",
    "用途",
    "下次核对",
    "备注",
  ],
  life: [
    "生活与精力",
    "休息|运动|关系|出行",
    "随手记|计划中|已完成",
    "想做的事",
    "期待",
    "实际安排",
    "感受",
    "想保留什么",
    "给自己的话",
  ],
  ai: [
    "AI 协作",
    "提示词|流程|错误案例",
    "待测试|可复用|需改进",
    "名称",
    "适用情境",
    "输入与步骤",
    "结果与人工核验",
    "失败时怎么处理",
    "可复用文本",
  ],
  skills: [
    "能力证据",
    "商业沟通|技术与 AI|项目交付|表达与英语|创造力",
    "L0 未接触|L1 理解|L2 有指导|L3 独立完成|L4 解决实际问题|L5 可指导",
    "能力名称",
    "练习情境",
    "独立完成的部分",
    "可核查的作品",
    "升级条件",
    "需要的帮助",
  ],
};
export const fields = ["title", "why", "action", "evidence", "next", "extra"];
export const makeRecord = (kind, values = {}) => ({
  kind,
  id: "entry-" + crypto.randomUUID(),
  type: sections[kind][1].split("|")[0],
  stage: sections[kind][2].split("|")[0],
  updated: dayKey(),
  ...values,
});
export const isPaused = (c) => /^A0[1-7]$/.test(c.id);
export function seedRecords(markdown, cards) {
  const entries = [];
  for (const line of markdown.split(/\r?\n/)) {
    if (!line.startsWith("- 档案 · ")) continue;
    const [title, type, stage, why, action, evidence, next, link] = line
      .slice("- 档案 · ".length)
      .trim()
      .split(" | ");
    if (
      title &&
      sections.files[1].split("|").includes(type) &&
      sections.files[2].split("|").includes(stage)
    )
      entries.push(
        makeRecord("files", {
          title,
          type,
          stage,
          why,
          action,
          evidence,
          next,
          link,
        }),
      );
  }
  for (const c of cards) {
    if (
      !c.day ||
      entries.some((e) => e.title === c.project) ||
      ["项目组合", "春招", "工程交付"].includes(c.project)
    )
      continue;
    entries.push(
      makeRecord("files", {
        title: c.project,
        type: isPaused(c) ? "游戏" : "其他",
        stage: isPaused(c) ? "暂缓" : "进行中",
        why: "由现有清单建立索引，实际状态可编辑。",
      }),
    );
  }
  return entries;
}
export function markdownOf(record, linked) {
  const lines = [
    "# " + record.title,
    "",
    record.type + " · " + record.stage + " · " + record.updated,
    "",
  ];
  for (const [i, key] of fields.entries())
    if (i && record[key])
      lines.push("## " + sections[record.kind][i + 3], "", record[key], "");
  if (record.due) lines.push("跟进日期 " + record.due, "");
  if (record.link) lines.push("依据或资料位置", record.link, "");
  if (linked.length) lines.push("## 关联行动与笔记", "");
  for (const c of linked)
    lines.push(
      "### " + c.title,
      "",
      ...c.steps.map((s, i) => "- [" + (c.done[i] ? "x" : " ") + "] " + s),
      "",
      "验收目标 · " + c.accept,
      "",
      c.note,
      "",
    );
  return lines.join("\n");
}
export const dateRange = (end, n = 7) =>
  Array.from({ length: n }, (_, i) =>
    new Date(Date.parse(end) - i * 86400000).toISOString().slice(0, 10),
  );
export function weekText(history, entries) {
  const range = dateRange(dayKey()),
    days = range.flatMap((d) => history[d] || []);
  const open = entries.filter(
    (e) =>
      e.due &&
      e.due <= dayKey() &&
      !["已结束", "已归档", "暂缓", "已完成", "已发布", "录用"].includes(
        e.stage,
      ),
  );
  const updated = entries.filter((e) => range.includes(e.updated) && !e.seeded);
  const notes = days
    .filter((c) => c.note)
    .map((c) => c.date + " · " + c.tag + "　" + c.note);
  return [
    "# 近七天复盘",
    range[6] + " — " + range[0],
    ...["春招", "表达", "英语"].map(
      (s, i) =>
        s +
        "　常规完成 " +
        days.filter((c) => c.slot === i && c.done.every(Boolean)).length +
        " 次，轻量完成 " +
        days.filter(
          (c) => c.slot === i && c.lightDone && !c.done.every(Boolean),
        ).length +
        " 次",
    ),
    "",
    "## 到期未结",
    ...open.map((e) => e.due + "　" + e.title + " · " + (e.next || e.stage)),
    ...(open.length ? [] : ["暂无到期提醒"]),
    "",
    "## 更新过的条目",
    ...updated.map((e) => e.updated + "　" + e.title + " · " + e.stage),
    ...(updated.length ? [] : ["暂无手动更新"]),
    "",
    "## 练习笔记",
    ...notes,
    ...(notes.length ? [] : ["暂未记录"]),
    "",
    "## 下周取舍",
    "哪次回答被追问了？依据是什么？",
    "谁需要我跟进？哪个机会会最先过期？",
    "哪项练习用时最多却没有改善？",
    "哪个能力已有独立完成的证据？",
    "有什么可以暂停，给休息留出时间？",
    "下周只保留哪三件事？",
  ].join("\n");
}
