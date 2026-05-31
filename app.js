const nodes = [
  { id: 1, name: "DN自动分配科室", next: [2], col: 0, lane: "main" },
  { id: 2, name: "Owner check Case", next: [3, 4, 5], col: 1, lane: "main" },
  { id: 3, name: "Inhibit Layer", next: [4], col: 2, lane: "top" },
  { id: 4, name: "Do Monitor", next: [6], col: 2, lane: "main" },
  { id: 5, name: "Inhibit Tool/Chamber", next: [4], col: 2, lane: "bottom" },
  { id: 6, name: "Check Monitor Data", next: [7, 4], col: 3, lane: "main" },
  { id: 7, name: "Get leading Lot", next: [8], col: 4, lane: "main" },
  { id: 8, name: "Update Leading State", next: [9], col: 5, lane: "main" },
  { id: 9, name: "DI Check data", next: [10, 4], col: 6, lane: "main" },
  { id: 10, name: "Get more leading lot", next: [7], col: 7, lane: "main" },
  { id: 11, name: "Release Tool/Chamber/Recipe", next: [12], col: 8, lane: "main" },
  { id: 12, name: "DN Close", next: [], col: 9, lane: "main" }
];

const paths = [
  { from: 1, to: 2 },
  { from: 2, to: 3 },
  { from: 2, to: 4 },
  { from: 2, to: 5 },
  { from: 3, to: 4 },
  { from: 5, to: 4 },
  { from: 4, to: 6 },
  { from: 6, to: 7 },
  { from: 6, to: 4, type: "return", label: "NG" },
  { from: 7, to: 8 },
  { from: 8, to: 9 },
  { from: 9, to: 10, label: "OK" },
  { from: 9, to: 4, type: "return", label: "NG" },
  { from: 10, to: 7, type: "loop", label: "需要增加 leading lot" },
  { from: 11, to: 12 }
];

const demoState = {
  currentNode: 6,
  visited: new Set([1, 2, 3, 4, 5]),
  dataTab: "leading",
  infoTab: "action",
  records: [
    ["05-29 09:18", "DN自动分配科室", "系统自动分配至 DI 工程科室。", "Done"],
    ["05-29 09:32", "Owner check Case", "Owner 确认 DN 范围，选择执行 Inhibit Layer。", "Done"],
    ["05-29 10:05", "Inhibit Layer", "完成 Layer inhibit，流转至 Do Monitor。", "Done"],
    ["05-29 10:48", "Do Monitor", "Monitor chart 已上传，等待数据复核。", "Done"],
    ["05-29 11:20", "Check Monitor Data", "当前等待 QE 确认 monitor 窗口。", "Current"]
  ]
};

const workflowMap = document.querySelector("#workflowMap");
const dataTabContent = document.querySelector("#dataTabContent");
const infoTabContent = document.querySelector("#infoTabContent");
const currentNodeChip = document.querySelector("#currentNodeChip");
const recordCount = document.querySelector("#recordCount");

function nodeById(id) {
  return nodes.find((node) => node.id === id);
}

function nodeState(node) {
  if (node.id === demoState.currentNode) return "current";
  if (demoState.visited.has(node.id)) return "done";
  return "future";
}

function stateLabel(state) {
  return { done: "✓", current: "当前", future: "待处理" }[state];
}

function renderWorkflow() {
  const nodeHtml = nodes.map((node) => {
    const state = nodeState(node);
    const selectable = nodeById(demoState.currentNode).next.includes(node.id);
    return `
      <button class="workflow-node ${state} ${selectable ? "is-selectable" : ""}" type="button" data-node="${node.id}">
        <span class="node-meta">
          <span class="node-num">${node.id}</span>
          <span class="node-state">${stateLabel(state)}</span>
        </span>
        <span class="node-name">${node.name}</span>
      </button>
    `;
  }).join("");

  workflowMap.innerHTML = `
    <svg class="connector-layer" aria-hidden="true">
      <defs>
        <marker id="arrowBlue" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto">
          <path d="M0,0 L9,4.5 L0,9 z" fill="#5e86ae"></path>
        </marker>
      </defs>
      <g class="connector-paths"></g>
    </svg>
    ${nodeHtml}
  `;

  requestAnimationFrame(() => {
    layoutWorkflowNodes();
    drawWorkflowConnectors();
  });
}

function layoutWorkflowNodes() {
  const mapRect = workflowMap.getBoundingClientRect();
  const sampleNode = workflowMap.querySelector(".workflow-node");
  if (!sampleNode) return;

  const nodeWidth = sampleNode.getBoundingClientRect().width;
  const columns = 10;
  const sidePad = 12;
  const available = Math.max(0, mapRect.width - nodeWidth - sidePad * 2);
  const laneTop = { top: 12, main: 66, bottom: 120 };

  for (const node of nodes) {
    const el = workflowMap.querySelector(`[data-node="${node.id}"]`);
    if (!el) continue;
    const x = sidePad + (available * node.col) / (columns - 1);
    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${laneTop[node.lane]}px`;
  }
}

function nodeAnchor(nodeId, side) {
  const mapRect = workflowMap.getBoundingClientRect();
  const el = workflowMap.querySelector(`[data-node="${nodeId}"]`);
  const rect = el.getBoundingClientRect();
  const anchors = {
    left: { x: rect.left - mapRect.left, y: rect.top - mapRect.top + rect.height / 2 },
    right: { x: rect.right - mapRect.left, y: rect.top - mapRect.top + rect.height / 2 },
    top: { x: rect.left - mapRect.left + rect.width / 2, y: rect.top - mapRect.top },
    bottom: { x: rect.left - mapRect.left + rect.width / 2, y: rect.bottom - mapRect.top }
  };
  return anchors[side];
}

function drawWorkflowConnectors() {
  layoutWorkflowNodes();
  const svg = workflowMap.querySelector(".connector-layer");
  const layer = workflowMap.querySelector(".connector-paths");
  if (!svg || !layer) return;

  const rect = workflowMap.getBoundingClientRect();
  svg.setAttribute("viewBox", `0 0 ${rect.width} ${rect.height}`);
  svg.setAttribute("width", rect.width);
  svg.setAttribute("height", rect.height);
  layer.innerHTML = paths.map(renderConnector).join("");
}

function renderConnector(path) {
  const start = nodeAnchor(path.from, getStartSide(path));
  const end = nodeAnchor(path.to, getEndSide(path));
  const className = `connector ${path.type || ""}`;

  if (path.type === "return") {
    const laneY = path.from === 6 ? 168 : 190;
    const arrowEnd = { ...end, x: end.x - 4 };
    const d = orthogonalPath(start, arrowEnd, laneY);
    return `<path class="${className}" d="${d}"></path>${renderPathLabel(path.label, (start.x + end.x) / 2, laneY - 5)}`;
  }

  if (path.type === "loop") {
    const d = orthogonalPath(start, end, 8);
    return `<path class="${className}" d="${d}"></path>${renderPathLabel(path.label, end.x + 92, 27)}`;
  }

  const d = straightOrOrthogonal(start, end);
  const label = path.label ? renderPathLabel(path.label, (start.x + end.x) / 2, Math.min(start.y, end.y) - 7) : "";
  return `<path class="${className}" d="${d}"></path>${label}`;
}

function renderPathLabel(label, x, y) {
  return label ? `<text class="connector-label" x="${x}" y="${y}">${label}</text>` : "";
}

function getStartSide(path) {
  if (path.type === "return") return "bottom";
  if (path.type === "loop") return "top";
  if (path.from === 3) return "bottom";
  if (path.from === 5) return "top";
  return "right";
}

function getEndSide(path) {
  if (path.type === "return") return "left";
  if (path.type === "loop") return "top";
  if (path.to === 3 || path.to === 5) return "left";
  if (path.from === 3) return "top";
  if (path.from === 5) return "bottom";
  return "left";
}

function straightOrOrthogonal(start, end) {
  if (Math.abs(start.x - end.x) < 10 || Math.abs(start.y - end.y) <= 8) {
    return `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
  }

  const midX = (start.x + end.x) / 2;
  return `M ${start.x} ${start.y} L ${midX} ${start.y} L ${midX} ${end.y} L ${end.x} ${end.y}`;
}

function orthogonalPath(start, end, laneY) {
  return `M ${start.x} ${start.y} L ${start.x} ${laneY} L ${end.x} ${laneY} L ${end.x} ${end.y}`;
}

function renderDataTab() {
  if (demoState.dataTab === "sameDn") {
    dataTabContent.innerHTML = `
      <table class="mini-table">
        <thead><tr><th>DN单号</th><th>Title</th><th>Owner</th><th>当前节点</th><th>关联类型</th></tr></thead>
        <tbody>
          <tr><td>DN-2026-0527-011</td><td>Pad Shift repeat issue</td><td>Li Wei</td><td>DN Close</td><td>历史相似</td></tr>
          <tr><td>DN-2026-0528-006</td><td>DI offset review</td><td>Chen Yu</td><td>DI Check data</td><td>同 Tool</td></tr>
          <tr><td>DN-2026-0529-018</td><td>DI HL Pad Shift</td><td>Wang Min</td><td>Check Monitor Data</td><td>当前单</td></tr>
        </tbody>
      </table>
    `;
    return;
  }

  dataTabContent.innerHTML = `
    <div class="lot-summary">
      <span><b>Hold</b> 1</span>
      <span><b>Review</b> 1</span>
      <span><b>Release</b> 1</span>
    </div>
    <table class="mini-table">
      <thead><tr><th>Leading Lot</th><th>Monitor Result</th><th>Wafer Map</th><th>Reviewer</th><th>State</th><th>Decision</th></tr></thead>
      <tbody>
        <tr><td>PDU4821-LL-006</td><td>Pending Review</td><td>Uploaded</td><td>QE Wang</td><td><span class="status review">Review</span></td><td>Hold</td></tr>
        <tr><td>PDU4821-LL-007</td><td>Pass</td><td>Ready</td><td>QE Wang</td><td><span class="status pass">OK</span></td><td>Release</td></tr>
        <tr><td>PDU4821-LL-008</td><td>Sampling</td><td>Waiting</td><td>DI Zhang</td><td><span class="status hold">Hold</span></td><td>Check</td></tr>
      </tbody>
    </table>
  `;
}

function renderInfoTab() {
  recordCount.textContent = demoState.records.length;
  if (demoState.infoTab === "records") {
    infoTabContent.innerHTML = `
      <div class="record-list">
        ${demoState.records.map((record) => `
          <div class="record-item">
            <span>${record[0]}</span>
            <strong>${record[1]}</strong>
            <span>${record[3]}</span>
            <span></span>
            <span>${record[2]}</span>
          </div>
        `).join("")}
      </div>
    `;
    return;
  }

  const current = nodeById(demoState.currentNode);
  const next = current.next;
  const forwardTarget = next.find((item) => item > demoState.currentNode) || next[0];
  const returnTarget = next.find((item) => item < demoState.currentNode);
  infoTabContent.innerHTML = `
    <div class="action-panel">
      <h3>当前处理: ${current.id} ${current.name}</h3>
      <div class="action-row">
        ${forwardTarget ? `<button class="primary-action" type="button" data-goto-node="${forwardTarget}">${primaryActionText(current.id, forwardTarget)}</button>` : `<button class="primary-action" type="button" disabled>等待系统放行</button>`}
        ${returnTarget ? `<button class="warning-action" type="button" data-goto-node="${returnTarget}">${returnActionText(current.id, returnTarget)}</button>` : `<button class="warning-action" type="button" disabled>无返工路径</button>`}
      </div>
      <div class="checklist">
        <label><input type="checkbox" checked> Monitor chart 已上传</label>
        <label><input type="checkbox" checked> 数据窗口覆盖 3 lots</label>
        <label><input type="checkbox"> QE 复核完成</label>
      </div>
      <div class="form-grid">
        <label>Owner
          <select>
            <option>Wang Min</option>
            <option>Li Wei</option>
            <option>QE Zhang</option>
          </select>
        </label>
        <label>处理角色
          <select>
            <option>QE Reviewer</option>
            <option>DI Owner</option>
            <option>Process Engineer</option>
          </select>
        </label>
      </div>
      <label class="comment-field">处理意见
        <textarea placeholder="填写 monitor data 判定、返工原因或下一节点说明。"></textarea>
      </label>
    </div>
  `;
}

function primaryActionText(currentId, targetId) {
  if (currentId === 9 && targetId === 10) return "OK，进入 10 Get more leading lot";
  if (currentId === 10 && targetId === 7) return "需要增加 leading lot，返回 7";
  return `通过，进入 ${targetId} ${nodeById(targetId).name}`;
}

function returnActionText(currentId, targetId) {
  if (currentId === 9 && targetId === 4) return "NG，返回 4 Do Monitor";
  return `异常，返回 ${targetId} ${nodeById(targetId).name}`;
}

function gotoNode(id) {
  const current = nodeById(demoState.currentNode);
  if (!current.next.includes(id) && id !== demoState.currentNode) return;

  const from = demoState.currentNode;
  demoState.visited.add(from);
  if (id < from) {
    for (const node of nodes) {
      if (node.id > id) demoState.visited.delete(node.id);
    }
  }
  demoState.currentNode = id;
  if (id === 12) demoState.visited.add(12);
  demoState.records.unshift([
    new Date().toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }),
    `${from} ${nodeById(from).name}`,
    id < from ? `判定需要回流，进入 ${id} ${nodeById(id).name}。` : `提交通过，进入 ${id} ${nodeById(id).name}。`,
    id < from ? "Return" : "Done"
  ]);
  currentNodeChip.textContent = `当前节点: ${id} ${nodeById(id).name}`;
  renderAll();
}

function renderWaferMap() {
  const map = document.querySelector(".wafer-map");
  const hot = new Set([13, 14, 22, 23, 24, 31, 32, 41]);
  const warn = new Set([12, 21, 33, 40]);
  map.innerHTML = Array.from({ length: 63 }, (_, index) => {
    const row = Math.floor(index / 9);
    const col = index % 9;
    const outside = (row < 1 || row > 5) && (col < 2 || col > 6);
    if (outside) return "<span></span>";
    return `<span class="wafer-dot ${hot.has(index) ? "hot" : warn.has(index) ? "warn" : ""}"></span>`;
  }).join("");
}

function renderAll() {
  renderWorkflow();
  renderDataTab();
  renderInfoTab();
}

document.body.addEventListener("click", (event) => {
  const dataTab = event.target.closest("[data-data-tab]");
  const infoTab = event.target.closest("[data-info-tab]");
  const goto = event.target.closest("[data-goto-node]");
  const node = event.target.closest("[data-node]");

  if (dataTab) {
    demoState.dataTab = dataTab.dataset.dataTab;
    document.querySelectorAll("[data-data-tab]").forEach((tab) => tab.classList.toggle("active", tab === dataTab));
    renderDataTab();
  }

  if (infoTab) {
    demoState.infoTab = infoTab.dataset.infoTab;
    document.querySelectorAll("[data-info-tab]").forEach((tab) => tab.classList.toggle("active", tab === infoTab));
    renderInfoTab();
  }

  if (goto) {
    gotoNode(Number(goto.dataset.gotoNode));
  }

  if (node) {
    const id = Number(node.dataset.node);
    if (nodeById(demoState.currentNode).next.includes(id)) gotoNode(id);
  }
});

document.querySelector("#refreshButton").addEventListener("click", () => {
  const button = document.querySelector("#refreshButton");
  button.textContent = "已刷新";
  setTimeout(() => {
    button.textContent = "刷新";
  }, 900);
});

window.addEventListener("resize", () => {
  requestAnimationFrame(drawWorkflowConnectors);
});

renderAll();
renderWaferMap();
