const STORAGE_KEY = "zhixin_inner_wave_records_v1";
const INSIGHT_STORAGE_KEY = "zhixin_inner_wave_insights_v1";
const CRISIS_TERMS = ["想死", "不想活了", "结束一切", "自杀", "自残", "活不下去了"];

const form = document.querySelector("#recordForm");
const modeButtons = document.querySelectorAll(".mode-button");
const deepFields = document.querySelector("#deepFields");
const intensity = document.querySelector("#intensity");
const intensityValue = document.querySelector("#intensityValue");
const recordTime = document.querySelector("#recordTime");
const aiResponse = document.querySelector("#aiResponse");
const timeline = document.querySelector("#timeline");
const findings = document.querySelector("#findings");
const insightCards = document.querySelector("#insightCards");
const insightForm = document.querySelector("#insightForm");
const standaloneInsight = document.querySelector("#standaloneInsight");
const insightStatus = document.querySelector("#insightStatus");
const toggleFindingsButton = document.querySelector("#toggleFindingsButton");
const toggleTimelineButton = document.querySelector("#toggleTimelineButton");
const statRecords = document.querySelector("#statRecords");
const statLowest = document.querySelector("#statLowest");
const statInsights = document.querySelector("#statInsights");
const statLatest = document.querySelector("#statLatest");
const statMirrorRecords = document.querySelector('[data-stat-mirror="records"]');
const statMirrorLowest = document.querySelector('[data-stat-mirror="lowest"]');
const canvas = document.querySelector("#waveCanvas");
const seedDemoButton = document.querySelector("#seedDemoButton");
const clearButton = document.querySelector("#clearButton");

let mode = "quick";
let records = loadRecords();
let standaloneInsights = loadStandaloneInsights();
let findingsExpanded = false;
let timelineExpanded = false;
let wavePoints = [];

function initialize() {
  recordTime.value = toDateTimeInputValue(new Date());
  intensity.addEventListener("input", () => {
    intensityValue.textContent = intensity.value;
  });

  modeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      mode = button.dataset.mode;
      modeButtons.forEach((item) => item.classList.toggle("active", item === button));
      deepFields.classList.toggle("show", mode === "deep");
    });
  });

  form.addEventListener("submit", handleSubmit);
  insightForm.addEventListener("submit", handleInsightSubmit);
  toggleFindingsButton.addEventListener("click", toggleFindings);
  toggleTimelineButton.addEventListener("click", toggleTimeline);
  seedDemoButton.addEventListener("click", seedDemo);
  clearButton.addEventListener("click", clearRecords);
  canvas.addEventListener("click", handleWaveClick);
  renderAll();
}

function toggleFindings() {
  findingsExpanded = !findingsExpanded;
  findings.classList.toggle("compact-findings", !findingsExpanded);
  toggleFindingsButton.textContent = findingsExpanded ? "收起" : "展开";
}

function toggleTimeline() {
  timelineExpanded = !timelineExpanded;
  timeline.classList.toggle("expanded", timelineExpanded);
  toggleTimelineButton.textContent = timelineExpanded ? "收起" : "展开全部";
}

function handleInsightSubmit(event) {
  event.preventDefault();
  const text = clean(standaloneInsight.value);
  if (!text) return;
  standaloneInsights.unshift({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    text,
    createdAt: new Date().toISOString()
  });
  saveStandaloneInsights(standaloneInsights);
  standaloneInsight.value = "";
  insightStatus.textContent = "已收录。下面会显示这条感悟。";
  renderInsights();
  setTimeout(() => {
    if (insightStatus.textContent === "已收录。下面会显示这条感悟。") {
      insightStatus.textContent = "";
    }
  }, 2400);
}

function handleSubmit(event) {
  event.preventDefault();
  const formData = new FormData(form);
  const record = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    mode,
    time: formData.get("time"),
    scene: clean(formData.get("scene")),
    event: clean(formData.get("event")),
    thought: clean(formData.get("thought")),
    emotion: clean(formData.get("emotion")),
    intensity: Number(formData.get("intensity")),
    urge: clean(formData.get("urge")),
    body: clean(formData.get("body")),
    fear: clean(formData.get("fear")),
    ifNot: clean(formData.get("ifNot")),
    action: clean(formData.get("action")),
    nowView: clean(formData.get("nowView")),
    comparison: clean(formData.get("comparison")),
    insight: clean(formData.get("insight")),
    createdAt: new Date().toISOString()
  };

  records.unshift(record);
  saveRecords(records);
  renderResponse(record);
  renderAll();
  form.reset();
  recordTime.value = toDateTimeInputValue(new Date());
  intensity.value = "-3";
  intensityValue.textContent = "-3";
}

function renderAll() {
  renderStats();
  renderTimeline();
  renderFindings();
  renderInsights();
  drawWave();
  applyPanelExpansionState();
}

function renderStats() {
  const allInsights = [
    ...standaloneInsights.map((item) => item.text),
    ...records.map((item) => item.insight).filter(Boolean)
  ];
  const lowest = records.length ? Math.min(...records.map((item) => item.intensity)) : 0;
  const latestInsight = allInsights[0] || records[0]?.comparison || records[0]?.nowView || records[0]?.thought || "先记录一次波动";

  statRecords.textContent = String(records.length);
  statLowest.textContent = signed(lowest);
  statInsights.textContent = String(allInsights.length);
  statLatest.textContent = shorten(latestInsight, 42);
  if (statMirrorRecords) statMirrorRecords.textContent = String(records.length);
  if (statMirrorLowest) statMirrorLowest.textContent = signed(lowest);
}

function applyPanelExpansionState() {
  findings.classList.toggle("compact-findings", !findingsExpanded);
  timeline.classList.toggle("expanded", timelineExpanded);
  toggleFindingsButton.textContent = findingsExpanded ? "收起" : "展开";
  toggleTimelineButton.textContent = timelineExpanded ? "收起" : "展开全部";
}

function renderResponse(record) {
  const text = makeResponse(record, records.slice(1));
  aiResponse.textContent = text;
  aiResponse.classList.remove("empty", "crisis");
  if (containsCrisis(record)) {
    aiResponse.classList.add("crisis");
  }
}

function makeResponse(record, previousRecords) {
  if (containsCrisis(record)) {
    return [
      "你现在是安全的吗？",
      "如果你有伤害自己的冲动，请先离开危险物品，联系身边可信任的人，或立即拨打当地紧急电话。",
      "现在先不分析关系问题，先确认你的安全最重要。"
    ].join("\n");
  }

  const similar = findSimilarRecords(record, previousRecords);
  const lines = [];
  const emotionText = record.emotion ? `这次的${record.emotion}是真实的` : "这次的感受是真实的";
  lines.push(`${emotionText}。${record.event ? `遇到“${shorten(record.event, 28)}”，人很容易被不确定感带走。` : ""}`);

  if (record.thought) {
    lines.push(`你注意到了吗，“${shorten(record.event || "这件事", 18)}”是发生的事，“${shorten(record.thought, 28)}”是你给这件事加上的理解。`);
  }

  if (record.urge) {
    const want = record.ifNot || record.fear || "想确认自己有没有被放弃";
    lines.push(`你当时最想做的是“${shorten(record.urge, 18)}”。那个动作背后，可能是在要一个确认：${shorten(want, 30)}。`);
  }

  if (record.action || record.comparison || record.nowView) {
    lines.push("这次你已经把它写下来了。进步不是没情绪，而是有情绪的时候能停一下。");
  } else {
    lines.push("下次再有这种冲动时，你可以先在这里写三句话，等三分钟，再决定要不要行动。");
  }

  if (similar.length >= 4) {
    const unchanged = similar.every((item) => normalize(item.thought) === normalize(record.thought));
    lines.push(unchanged
      ? "这个模式已经出现好几次了，如果你发现一个人很难走出来，可以考虑找咨询师一起拆。"
      : "你已经记录这个模式好几次了，可以回头看看：触发点相似，但你的反应是不是正在变。");
  }

  if (record.comparison) {
    lines.push(`你写到“${shorten(record.comparison, 28)}”，这个变化值得被看见。`);
  }

  return lines.slice(0, 5).join("\n");
}

function renderTimeline() {
  timeline.innerHTML = "";
  if (!records.length) {
    timeline.innerHTML = `<p class="empty-state">还没有记录。先保存一条波动，时间线会在这里出现。</p>`;
    return;
  }

  const template = document.querySelector("#recordTemplate");
  records.forEach((record) => {
    const node = template.content.firstElementChild.cloneNode(true);
    node.id = `record-${record.id}`;
    node.dataset.recordId = record.id;
    node.querySelector(".record-meta").textContent = `${formatDateTime(record.time)} · ${record.scene || "未写场景"} · 强度 ${signed(record.intensity)}`;
    node.querySelector("h3").textContent = record.event || "未写触发事件";
    node.querySelector(".record-thought").textContent = record.thought ? `我是怎么想的：${record.thought}` : "快速记录：先保存了事件、情绪和强度。";

    const tags = node.querySelector(".record-tags");
    [
      tag(record.emotion, record.intensity < 0 ? "negative" : "positive"),
      tag(record.urge && `想做：${record.urge}`),
      tag(record.fear && `怕：${record.fear}`),
      tag(record.comparison && "有前后对比")
    ].filter(Boolean).forEach((item) => tags.appendChild(item));

    node.querySelector("button").addEventListener("click", () => {
      records = records.filter((item) => item.id !== record.id);
      saveRecords(records);
      renderAll();
    });
    timeline.appendChild(node);
  });
}

function renderFindings() {
  const groups = {
    scenes: countBy(records.map((item) => item.scene).filter(Boolean)),
    emotions: countBy(splitList(records.flatMap((item) => item.emotion || ""))),
    urges: countBy(records.map((item) => item.urge).filter(Boolean)),
    fears: countBy(records.map((item) => item.fear).filter(Boolean))
  };

  const strongest = [...records].sort((a, b) => Math.abs(b.intensity) - Math.abs(a.intensity))[0];
  const pauses = records.filter((item) => item.action || item.comparison || item.nowView).length;

  findings.innerHTML = "";
  findings.appendChild(findingCard("高频场景", topList(groups.scenes, "还需要更多记录，才能看见高频场景。")));
  findings.appendChild(findingCard("高频情绪", topList(groups.emotions, "记录几次后，这里会显示常出现的情绪。")));
  findings.appendChild(findingCard("常见行动冲动", topList(groups.urges, "这里会整理你最常想做什么。")));
  findings.appendChild(findingCard("真正害怕的事", topList(groups.fears, "深度记录后，这里会慢慢浮现更底层的害怕。")));
  findings.appendChild(findingCard("波动最大的一次", strongest ? `${formatDateTime(strongest.time)}：${strongest.event}（${signed(strongest.intensity)}）` : "还没有足够记录。"));
  findings.appendChild(findingCard("停一下的证据", pauses ? `目前有 ${pauses} 条记录出现了实际行动、现在怎么看或前后对比。` : "还没有出现明确的“停一下”证据。"));
}

function renderInsights() {
  const recordInsights = records
    .filter((record) => record.insight)
    .map((record) => ({
      id: `record-${record.id}`,
      text: record.insight,
      source: "来自记录",
      createdAt: record.time || record.createdAt,
      removable: false
    }));

  const manualInsights = standaloneInsights.map((item) => ({
    id: item.id,
    text: item.text,
    source: "随手收录",
    createdAt: item.createdAt,
    removable: true
  }));

  const insights = [...manualInsights, ...recordInsights];

  insightCards.innerHTML = "";
  if (!insights.length) {
    insightCards.innerHTML = `<p class="empty-state">还没有收录感悟。你可以在上方独立收录，也可以在左侧记录时顺手写一句。</p>`;
    return;
  }

  insights.forEach((insight) => {
    const ready = isGoodInsight(insight.text);
    const card = document.createElement("article");
    card.className = "insight-card";
    card.innerHTML = `
      <div class="insight-meta">
        <span>${escapeHtml(insight.source)} · ${formatDateTime(insight.createdAt)}</span>
        <span class="insight-status ${ready ? "" : "draft"}">${ready ? "可成卡" : "待打磨"}</span>
      </div>
      <p>${escapeHtml(insight.text)}</p>
      <div class="insight-actions">
        <button class="ghost-button copy-insight" type="button">复制这张卡</button>
        ${insight.removable ? '<button class="text-button delete-insight" type="button">删除</button>' : ""}
      </div>
    `;
    card.querySelector(".copy-insight").addEventListener("click", async () => {
      await navigator.clipboard?.writeText(insight.text);
      card.querySelector(".copy-insight").textContent = "已复制";
    });
    const deleteButton = card.querySelector(".delete-insight");
    if (deleteButton) {
      deleteButton.addEventListener("click", () => {
        standaloneInsights = standaloneInsights.filter((item) => item.id !== insight.id);
        saveStandaloneInsights(standaloneInsights);
        renderInsights();
      });
    }
    insightCards.appendChild(card);
  });
}

function drawWave() {
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);
  wavePoints = [];
  ctx.fillStyle = "#fffaf3";
  ctx.fillRect(0, 0, width, height);

  const margin = { top: 26, right: 28, bottom: 42, left: 46 };
  const chartWidth = width - margin.left - margin.right;
  const chartHeight = height - margin.top - margin.bottom;
  const zeroY = margin.top + chartHeight / 2;

  ctx.strokeStyle = "rgba(81, 68, 54, 0.14)";
  ctx.lineWidth = 1;
  for (let value = -10; value <= 10; value += 5) {
    const y = scaleY(value, margin, chartHeight);
    ctx.beginPath();
    ctx.moveTo(margin.left, y);
    ctx.lineTo(width - margin.right, y);
    ctx.stroke();
    ctx.fillStyle = "#8c857c";
    ctx.font = "12px Microsoft YaHei";
    ctx.fillText(String(value), 12, y + 4);
  }

  ctx.strokeStyle = "rgba(39, 36, 32, 0.34)";
  ctx.beginPath();
  ctx.moveTo(margin.left, zeroY);
  ctx.lineTo(width - margin.right, zeroY);
  ctx.stroke();

  const sorted = [...records].sort((a, b) => new Date(a.time) - new Date(b.time));
  if (!sorted.length) {
    ctx.fillStyle = "#746f68";
    ctx.font = "16px Microsoft YaHei";
    ctx.fillText("保存记录后，这里会出现你的情绪波浪。", margin.left + 20, zeroY - 12);
    return;
  }

  const points = sorted.map((record, index) => {
    const x = sorted.length === 1
      ? margin.left + chartWidth / 2
      : margin.left + (index / (sorted.length - 1)) * chartWidth;
    return { x, y: scaleY(record.intensity, margin, chartHeight), record };
  });

  ctx.strokeStyle = "#8a3f34";
  ctx.lineWidth = 3;
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.stroke();

  points.forEach((point) => {
    ctx.beginPath();
    ctx.arc(point.x, point.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = point.record.intensity < 0 ? "#8a3f34" : "#5f684d";
    ctx.fill();
    wavePoints.push({
      x: point.x,
      y: point.y,
      radius: 14,
      recordId: point.record.id
    });
  });

  ctx.fillStyle = "#746f68";
  ctx.font = "12px Microsoft YaHei";
  const first = points[0].record;
  const last = points[points.length - 1].record;
  ctx.fillText(formatShortDate(first.time), margin.left, height - 16);
  ctx.textAlign = "right";
  ctx.fillText(formatShortDate(last.time), width - margin.right, height - 16);
  ctx.textAlign = "left";
}

function handleWaveClick(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleYValue = canvas.height / rect.height;
  const x = (event.clientX - rect.left) * scaleX;
  const y = (event.clientY - rect.top) * scaleYValue;
  const target = wavePoints.find((point) => {
    const dx = point.x - x;
    const dy = point.y - y;
    return Math.sqrt(dx * dx + dy * dy) <= point.radius;
  });
  if (!target) return;

  timelineExpanded = true;
  applyPanelExpansionState();
  const item = document.querySelector(`#record-${CSS.escape(target.recordId)}`);
  if (!item) return;
  item.scrollIntoView({ behavior: "smooth", block: "center" });
  item.classList.add("is-linked");
  setTimeout(() => item.classList.remove("is-linked"), 1800);
}

function scaleY(value, margin, chartHeight) {
  return margin.top + ((10 - value) / 20) * chartHeight;
}

function findingCard(title, content) {
  const card = document.createElement("article");
  card.className = "finding-card";
  const body = Array.isArray(content)
    ? `<ul>${content.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
    : `<p>${escapeHtml(content)}</p>`;
  card.innerHTML = `<h3>${escapeHtml(title)}</h3>${body}`;
  return card;
}

function topList(map, emptyText) {
  const items = Object.entries(map)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([key, count]) => `${key} · ${count} 次`);
  return items.length ? items : emptyText;
}

function tag(text, variant = "") {
  if (!text) return null;
  const span = document.createElement("span");
  span.className = `tag ${variant}`.trim();
  span.textContent = text;
  return span;
}

function findSimilarRecords(record, source) {
  const current = normalize(record.event + record.scene);
  return source.filter((item) => {
    const candidate = normalize(item.event + item.scene);
    return current && candidate && (current.includes(candidate.slice(0, 8)) || candidate.includes(current.slice(0, 8)) || item.scene === record.scene);
  });
}

function containsCrisis(record) {
  const text = Object.values(record).join(" ");
  return CRISIS_TERMS.some((term) => text.includes(term));
}

function isGoodInsight(text) {
  const weak = ["爱自己", "值得更好", "变得强大", "一切都会好", "放过自己"];
  const strong = ["我一", "我把", "我不是", "我发现", "我注意到", "我害怕", "我真正"];
  return text && !weak.some((term) => text.includes(term)) && strong.some((term) => text.includes(term));
}

function countBy(values) {
  return values.reduce((acc, item) => {
    const key = clean(item);
    if (!key) return acc;
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}

function splitList(values) {
  return values
    .join("、")
    .split(/[、,，\s]+/)
    .map(clean)
    .filter(Boolean);
}

function loadRecords() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveRecords(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function loadStandaloneInsights() {
  try {
    return JSON.parse(localStorage.getItem(INSIGHT_STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveStandaloneInsights(items) {
  localStorage.setItem(INSIGHT_STORAGE_KEY, JSON.stringify(items));
}

function seedDemo() {
  records = demoRecords();
  standaloneInsights = demoInsights();
  saveRecords(records);
  saveStandaloneInsights(standaloneInsights);
  aiResponse.textContent = "示例已载入。你可以看看波浪图、我的发现和前后对比的呈现方式。";
  aiResponse.classList.remove("empty", "crisis");
  renderAll();
}

function clearRecords() {
  if (!confirm("确认清空本机保存的所有记录吗？")) return;
  records = [];
  standaloneInsights = [];
  saveRecords(records);
  saveStandaloneInsights(standaloneInsights);
  aiResponse.textContent = "记录已清空。";
  aiResponse.className = "ai-response empty";
  renderAll();
}

function demoRecords() {
  const base = new Date();
  const daysAgo = (days, hour) => {
    const date = new Date(base);
    date.setDate(date.getDate() - days);
    date.setHours(hour, 20, 0, 0);
    return toDateTimeInputValue(date);
  };
  return [
    {
      id: "demo-5",
      mode: "deep",
      time: daysAgo(0, 20),
      scene: "微信聊天",
      event: "他晚上很久没有回消息",
      thought: "我害怕他是不是又不想理我了",
      emotion: "焦虑 委屈",
      intensity: -5,
      urge: "发一大段话问清楚",
      body: "胸口堵，肩膀紧",
      fear: "我怕自己不重要",
      ifNot: "如果我不问，我会一直悬着",
      action: "先写了记录，暂时没发",
      nowView: "他不回消息是事实，我害怕被忽视是我的解释",
      comparison: "这次没有立刻追问",
      insight: "我一遇到不确定，就把它解释成不重要"
    },
    {
      id: "demo-4",
      mode: "deep",
      time: daysAgo(1, 22),
      scene: "微信聊天",
      event: "他说今天有点累，想早点睡",
      thought: "他是不是不想和我说话",
      emotion: "失落",
      intensity: -4,
      urge: "继续追问他怎么了",
      body: "胃有点紧",
      fear: "我怕被放在后面",
      ifNot: "如果我不问，他可能就离我更远",
      action: "问了一句，后来停住了",
      nowView: "累也可能只是累，不一定是关系出问题",
      comparison: "这次比上次停得早",
      insight: "我发现我很容易把对方的状态解释成关系要坏了"
    },
    {
      id: "demo-3",
      mode: "quick",
      time: daysAgo(3, 19),
      scene: "微信聊天",
      event: "他回消息只有两个字",
      thought: "他很敷衍我",
      emotion: "生气",
      intensity: -7,
      urge: "冷他一下",
      body: "",
      fear: "",
      ifNot: "",
      action: "",
      nowView: "",
      comparison: "",
      insight: ""
    },
    {
      id: "demo-2",
      mode: "deep",
      time: daysAgo(5, 21),
      scene: "约定变化",
      event: "他临时说今天见不了",
      thought: "他是不是根本没有把我放在心上",
      emotion: "委屈 愤怒",
      intensity: -8,
      urge: "翻旧账，问他是不是不想继续",
      body: "手心出汗，心跳快",
      fear: "我怕自己又被放弃",
      ifNot: "如果我不说，他以后会更随便",
      action: "发了很长一段话",
      nowView: "我那时候是真的很怕，但发完关系更僵",
      comparison: "",
      insight: "我不是不能提需求，是我害怕提需求后关系会断"
    },
    {
      id: "demo-1",
      mode: "quick",
      time: daysAgo(6, 18),
      scene: "微信聊天",
      event: "他下午没有回我",
      thought: "他肯定不在乎我了",
      emotion: "焦虑",
      intensity: -9,
      urge: "马上打电话质问",
      body: "",
      fear: "",
      ifNot: "",
      action: "打了电话",
      nowView: "",
      comparison: "",
      insight: ""
    }
  ];
}

function demoInsights() {
  return [
    {
      id: "insight-demo-2",
      text: "我注意到，我不是不能等，而是一等就会开始证明自己不重要。",
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 8).toISOString()
    },
    {
      id: "insight-demo-1",
      text: "我不是想发消息，我是想让对方马上把我的位置还给我。",
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 30).toISOString()
    }
  ];
}

function toDateTimeInputValue(date) {
  const pad = (num) => String(num).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDateTime(value) {
  if (!value) return "未写时间";
  const date = new Date(value);
  return `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function formatShortDate(value) {
  const date = new Date(value);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function signed(value) {
  return value > 0 ? `+${value}` : String(value);
}

function shorten(text, length) {
  if (!text) return "";
  return text.length > length ? `${text.slice(0, length)}...` : text;
}

function normalize(text) {
  return clean(text).replace(/\s+/g, "");
}

function clean(value) {
  return String(value || "").trim();
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

initialize();
