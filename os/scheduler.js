// ═══════════════════════════════════════════
//  ThreadOS — CPU Scheduler (Rewritten)
//  Pure theory-based calculation, no real-time
//  simulation ticks. User controls all processes.
// ═══════════════════════════════════════════

const Scheduler = (() => {

  let currentAlgo = 'fcfs';
  let quantum = 3;
  let processes = [];   // user-defined process list
  let nextId = 1;
  let results = [];     // computed results after running
  let ganttBlocks = []; // { name, color, start, end }
  let editingId = null; // which process is being edited

  const PROC_COLORS = [
    '#9b5de5','#3a86ff','#f15bb5','#fee440','#00f5d4',
    '#fb5607','#2ed573','#a8e063','#ff9f43','#ff4757'
  ];

  // ── Init ──────────────────────────────────
  function init() {
    updateParams();
    if (processes.length === 0) _seedDefaults();
    renderProcessTable();
    renderQueue();
    renderCPU(null);
    drawGantt([]);
    clearMetrics();
  }

  function _seedDefaults() {
    const defaults = [
      { burst: 6, arrival: 0, priority: 3 },
      { burst: 4, arrival: 2, priority: 1 },
      { burst: 8, arrival: 4, priority: 4 },
      { burst: 2, arrival: 6, priority: 2 },
    ];
    defaults.forEach(d => _createProcess(d.burst, d.arrival, d.priority));
  }

  function _createProcess(burst, arrival, priority) {
    const id = nextId++;
    processes.push({
      id,
      name: `P${id}`,
      color: PROC_COLORS[(id - 1) % PROC_COLORS.length],
      burstTime: burst,
      arrivalTime: arrival,
      priority,
    });
  }

  // ── Process CRUD ──────────────────────────
  function addProcess() {
    _createProcess(4, 0, 1);
    editingId = processes[processes.length - 1].id;
    renderProcessTable();
    results = []; ganttBlocks = [];
    renderQueue();
    drawGantt([]);
    clearMetrics();
  }

  function deleteProcess(id) {
    processes = processes.filter(p => p.id !== id);
    if (editingId === id) editingId = null;
    results = []; ganttBlocks = [];
    renderProcessTable();
    renderQueue();
    drawGantt([]);
    clearMetrics();
  }

  function editProcess(id) {
    editingId = (editingId === id) ? null : id;
    renderProcessTable();
  }

  function saveProcess(id, field, value) {
    const p = processes.find(p => p.id === id);
    if (!p) return;
    const v = Math.max(1, parseInt(value) || 1);
    if (field === 'burst')    p.burstTime   = v;
    if (field === 'arrival')  p.arrivalTime = Math.max(0, parseInt(value) || 0);
    if (field === 'priority') p.priority    = v;
    results = []; ganttBlocks = [];
    renderProcessTable();
    renderQueue();
    drawGantt([]);
    clearMetrics();
  }

  function resetSim() {
    processes = [];
    results = [];
    ganttBlocks = [];
    nextId = 1;
    editingId = null;
    _seedDefaults();
    updateParams();
    renderProcessTable();
    renderQueue();
    renderCPU(null);
    drawGantt([]);
    clearMetrics();
  }

  // ── Algo params UI ────────────────────────
  function updateParams() {
    const params = document.getElementById('algoParams');
    if (!params) return;
    params.innerHTML = '';
    if (currentAlgo === 'rr') {
      params.innerHTML = `
        <div class="algo-param-row">
          <label class="ctrl-label">Quantum</label>
          <input type="number" id="quantumInput" min="1" max="20" value="${quantum}"
            style="width:54px;background:var(--surface2);border:1px solid var(--border2);color:var(--text);
                   border-radius:4px;padding:2px 6px;font-family:var(--font-mono);font-size:12px"/>
        </div>`;
      document.getElementById('quantumInput')?.addEventListener('change', e => {
        quantum = Math.max(1, parseInt(e.target.value) || 1);
      });
    }
  }

  // ── Run: compute schedule (pure calculation) ──
  function start() {
    if (processes.length === 0) return;
    const result = _computeSchedule();
    results = result.procs;
    ganttBlocks = result.gantt;
    renderQueue();
    renderCPU(null);
    drawGantt(ganttBlocks);
    updateMetrics(results);
    _renderResultsTable(results);
  }

  // ── Scheduling algorithms (textbook formulas) ─
  function _computeSchedule() {
    // Deep copy processes for simulation
    const procs = processes.map(p => ({
      ...p,
      remaining: p.burstTime,
      waitTime: 0,
      turnaround: 0,
      completion: 0,
      response: -1,
    }));

    const gantt = [];
    let time = 0;

    if (currentAlgo === 'fcfs') {
      // Sort by arrival, non-preemptive
      const sorted = [...procs].sort((a, b) => a.arrivalTime - b.arrivalTime || a.id - b.id);
      sorted.forEach(p => {
        if (time < p.arrivalTime) time = p.arrivalTime;
        p.response = time - p.arrivalTime;
        gantt.push({ name: p.name, color: p.color, start: time, end: time + p.burstTime });
        time += p.burstTime;
        p.completion = time;
        p.turnaround = p.completion - p.arrivalTime;
        p.waitTime   = p.turnaround - p.burstTime;
      });
      return { procs: sorted, gantt };
    }

    if (currentAlgo === 'sjf') {
      // Non-preemptive SJF: at each step pick shortest burst among arrived
      const pool = procs.map(p => ({ ...p }));
      const done = [];
      while (pool.length > 0) {
        const available = pool.filter(p => p.arrivalTime <= time);
        if (available.length === 0) {
          time = Math.min(...pool.map(p => p.arrivalTime));
          continue;
        }
        // Pick shortest burst; tie-break by arrival then id
        available.sort((a, b) => a.burstTime - b.burstTime || a.arrivalTime - b.arrivalTime || a.id - b.id);
        const p = available[0];
        pool.splice(pool.findIndex(x => x.id === p.id), 1);
        p.response = time - p.arrivalTime;
        gantt.push({ name: p.name, color: p.color, start: time, end: time + p.burstTime });
        time += p.burstTime;
        p.completion = time;
        p.turnaround = p.completion - p.arrivalTime;
        p.waitTime   = p.turnaround - p.burstTime;
        done.push(p);
      }
      return { procs: done, gantt };
    }

    if (currentAlgo === 'priority') {
      // Non-preemptive Priority: higher number = higher priority
      const pool = procs.map(p => ({ ...p }));
      const done = [];
      while (pool.length > 0) {
        const available = pool.filter(p => p.arrivalTime <= time);
        if (available.length === 0) {
          time = Math.min(...pool.map(p => p.arrivalTime));
          continue;
        }
        // Pick highest priority; tie-break by arrival then id
        available.sort((a, b) => b.priority - a.priority || a.arrivalTime - b.arrivalTime || a.id - b.id);
        const p = available[0];
        pool.splice(pool.findIndex(x => x.id === p.id), 1);
        p.response = time - p.arrivalTime;
        gantt.push({ name: p.name, color: p.color, start: time, end: time + p.burstTime });
        time += p.burstTime;
        p.completion = time;
        p.turnaround = p.completion - p.arrivalTime;
        p.waitTime   = p.turnaround - p.burstTime;
        done.push(p);
      }
      return { procs: done, gantt };
    }

    if (currentAlgo === 'rr') {
      // Preemptive Round Robin
      const pool = procs.map(p => ({ ...p, remaining: p.burstTime }));
      const queue = [];
      const done = [];
      // Sort by arrival initially
      pool.sort((a, b) => a.arrivalTime - b.arrivalTime || a.id - b.id);
      let poolIdx = 0;

      // Enqueue processes that arrive at time 0
      while (poolIdx < pool.length && pool[poolIdx].arrivalTime <= time) {
        queue.push(pool[poolIdx++]);
      }

      while (queue.length > 0 || poolIdx < pool.length) {
        if (queue.length === 0) {
          time = pool[poolIdx].arrivalTime;
          while (poolIdx < pool.length && pool[poolIdx].arrivalTime <= time) {
            queue.push(pool[poolIdx++]);
          }
        }

        const p = queue.shift();
        if (p.response === -1) p.response = time - p.arrivalTime;

        const runFor = Math.min(quantum, p.remaining);
        gantt.push({ name: p.name, color: p.color, start: time, end: time + runFor });
        time += runFor;
        p.remaining -= runFor;

        // Enqueue newly arrived during this slice
        while (poolIdx < pool.length && pool[poolIdx].arrivalTime <= time) {
          queue.push(pool[poolIdx++]);
        }

        if (p.remaining > 0) {
          queue.push(p);
        } else {
          p.completion = time;
          p.turnaround = p.completion - p.arrivalTime;
          p.waitTime   = p.turnaround - p.burstTime;
          done.push(p);
        }
      }
      // Restore original order for display
      done.sort((a, b) => a.id - b.id);
      return { procs: done, gantt };
    }

    // Fallback: FCFS
    return _computeSchedule();
  }

  // ── Process table (CRUD UI) ───────────────
  function renderProcessTable() {
    const el = document.getElementById('schedReadyQueue');
    if (!el) return;
    el.innerHTML = '';

    if (processes.length === 0) {
      el.innerHTML = '<div style="color:var(--text3);font-size:12px;font-family:var(--font-mono);padding:8px">No processes. Click + Add Process.</div>';
      return;
    }

    const showPri = (currentAlgo === 'priority');

    const table = document.createElement('table');
    table.style.cssText = 'width:100%;border-collapse:collapse;font-size:12px;font-family:var(--font-mono)';

    // Header
    const hdr = document.createElement('tr');
    hdr.style.cssText = 'color:var(--text3)';
    ['PID','Burst','Arrival', showPri ? 'Priority' : '', 'Actions'].filter(Boolean).forEach(h => {
      const th = document.createElement('th');
      th.textContent = h;
      th.style.cssText = 'padding:4px 8px;text-align:left;border-bottom:1px solid var(--border)';
      hdr.appendChild(th);
    });
    table.appendChild(hdr);

    processes.forEach(p => {
      const isEditing = editingId === p.id;
      const tr = document.createElement('tr');
      tr.style.cssText = `border-bottom:1px solid var(--border);${isEditing ? 'background:rgba(255,255,255,0.03)' : ''}`;

      // PID cell
      const tdId = document.createElement('td');
      tdId.style.cssText = `padding:5px 8px;color:${p.color};font-weight:bold`;
      tdId.textContent = p.name;
      tr.appendChild(tdId);

      // Editable cells
      const fields = [
        ['burst',   p.burstTime,   1],
        ['arrival', p.arrivalTime, 0],
      ];
      if (showPri) fields.push(['priority', p.priority, 1]);

      fields.forEach(([field, val, min]) => {
        const td = document.createElement('td');
        td.style.cssText = 'padding:5px 8px';
        if (isEditing) {
          const inp = document.createElement('input');
          inp.type = 'number'; inp.min = min; inp.value = val;
          inp.style.cssText = `width:52px;background:var(--surface2);border:1px solid ${p.color}40;
            color:var(--text);border-radius:4px;padding:2px 4px;font-size:12px;font-family:var(--font-mono)`;
          inp.addEventListener('change', () => saveProcess(p.id, field, inp.value));
          td.appendChild(inp);
        } else {
          td.textContent = val;
          td.style.color = 'var(--text)';
        }
        tr.appendChild(td);
      });

      // Actions
      const tdAct = document.createElement('td');
      tdAct.style.cssText = 'padding:5px 8px;white-space:nowrap';

      const editBtn = document.createElement('button');
      editBtn.className = 'btn btn-sm';
      editBtn.textContent = isEditing ? '✓' : '✎';
      editBtn.style.cssText = `margin-right:4px;padding:2px 8px;font-size:11px;border-color:${p.color}60;color:${p.color}`;
      editBtn.addEventListener('click', () => editProcess(p.id));

      const delBtn = document.createElement('button');
      delBtn.className = 'btn btn-sm btn-danger';
      delBtn.textContent = '✕';
      delBtn.style.cssText = 'padding:2px 8px;font-size:11px';
      delBtn.addEventListener('click', () => deleteProcess(p.id));

      tdAct.appendChild(editBtn);
      tdAct.appendChild(delBtn);
      tr.appendChild(tdAct);

      table.appendChild(tr);
    });

    el.appendChild(table);
  }

  // ── Render: CPU box ───────────────────────
  function renderCPU(proc) {
    const el = document.getElementById('schedCPU');
    if (!el) return;
    if (!proc) {
      el.innerHTML = '<div class="cpu-idle">IDLE</div>';
      return;
    }
    el.innerHTML = `
      <div class="cpu-exec-box" style="border-color:${proc.color};box-shadow:0 0 20px ${proc.color}40">
        <div class="cpu-exec-id" style="color:${proc.color}">${proc.name}</div>
        <div class="cpu-exec-meta" style="color:${proc.color}99">
          Burst: ${proc.burstTime}  |  Arrival: ${proc.arrivalTime}
        </div>
      </div>`;
  }

  // ── Render: queue shows process chips ─────
  function renderQueue() {
    // The process table IS the queue view — nothing extra needed here
    renderProcessTable();
  }

  // ── Results table ─────────────────────────
  function _renderResultsTable(procs) {
    // Inject into gantt area bottom or reuse metrics
    let tbl = document.getElementById('schedResultsTable');
    if (!tbl) {
      tbl = document.createElement('div');
      tbl.id = 'schedResultsTable';
      tbl.style.cssText = 'padding:8px 0 0;overflow-x:auto';
      const ganttPanel = document.querySelector('.gantt-panel');
      if (ganttPanel) ganttPanel.appendChild(tbl);
    }

    const showPri = (currentAlgo === 'priority');
    let html = `<table style="width:100%;border-collapse:collapse;font-size:11px;font-family:var(--font-mono);margin-top:8px">
      <tr style="color:var(--text3)">
        <th style="padding:3px 8px;text-align:left;border-bottom:1px solid var(--border)">PID</th>
        <th style="padding:3px 8px;text-align:right;border-bottom:1px solid var(--border)">Arrival</th>
        <th style="padding:3px 8px;text-align:right;border-bottom:1px solid var(--border)">Burst</th>
        ${showPri ? '<th style="padding:3px 8px;text-align:right;border-bottom:1px solid var(--border)">Priority</th>' : ''}
        <th style="padding:3px 8px;text-align:right;border-bottom:1px solid var(--border)">Completion</th>
        <th style="padding:3px 8px;text-align:right;border-bottom:1px solid var(--border)">Turnaround</th>
        <th style="padding:3px 8px;text-align:right;border-bottom:1px solid var(--border)">Wait</th>
        <th style="padding:3px 8px;text-align:right;border-bottom:1px solid var(--border)">Response</th>
      </tr>`;

    procs.forEach(p => {
      html += `<tr style="border-bottom:1px solid var(--border)20">
        <td style="padding:3px 8px;color:${p.color};font-weight:bold">${p.name}</td>
        <td style="padding:3px 8px;text-align:right;color:var(--text)">${p.arrivalTime}</td>
        <td style="padding:3px 8px;text-align:right;color:var(--text)">${p.burstTime}</td>
        ${showPri ? `<td style="padding:3px 8px;text-align:right;color:var(--text)">${p.priority}</td>` : ''}
        <td style="padding:3px 8px;text-align:right;color:var(--cyan)">${p.completion}</td>
        <td style="padding:3px 8px;text-align:right;color:var(--yellow)">${p.turnaround}</td>
        <td style="padding:3px 8px;text-align:right;color:var(--pink)">${p.waitTime}</td>
        <td style="padding:3px 8px;text-align:right;color:var(--purple)">${p.response}</td>
      </tr>`;
    });
    html += '</table>';
    tbl.innerHTML = html;
  }

  // ── Gantt chart ───────────────────────────
  function drawGantt(blocks) {
    const canvas = document.getElementById('ganttCanvas');
    if (!canvas) return;

    if (!blocks || blocks.length === 0) {
      canvas.width = canvas.offsetWidth || 600;
      canvas.height = 110;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'var(--text3, #3a5070)';
      ctx.font = '12px JetBrains Mono';
      ctx.textAlign = 'center';
      ctx.fillText('Click ▶ Run to generate Gantt chart', canvas.width / 2, 60);
      return;
    }

    const maxT = Math.max(...blocks.map(b => b.end), 1);
    const W    = Math.max(canvas.offsetWidth || 600, maxT * 36 + 80);
    const H    = 110;
    canvas.width  = W;
    canvas.height = H;

    const ctx  = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    const LEFT  = 44;
    const barY  = 36;
    const barH  = 38;
    const scale = (W - LEFT - 24) / maxT;

    // Time axis ticks
    ctx.font = '10px JetBrains Mono';
    ctx.textAlign = 'center';
    const step = Math.max(1, Math.ceil(maxT / 20));
    for (let t = 0; t <= maxT; t += step) {
      const x = LEFT + t * scale;
      ctx.fillStyle = '#1e2d40';
      ctx.fillRect(x, barY - 6, 1, barH + 8);
      ctx.fillStyle = '#3a5070';
      ctx.fillText(t, x, barY - 10);
    }
    // Last tick
    const lastX = LEFT + maxT * scale;
    ctx.fillStyle = '#1e2d40';
    ctx.fillRect(lastX, barY - 6, 1, barH + 8);
    ctx.fillStyle = '#3a5070';
    ctx.fillText(maxT, lastX, barY - 10);

    // Bars
    blocks.forEach(seg => {
      const x = LEFT + seg.start * scale;
      const w = Math.max(2, (seg.end - seg.start) * scale);
      ctx.fillStyle   = seg.color + '40';
      ctx.strokeStyle = seg.color;
      ctx.lineWidth   = 1.5;
      ctx.fillRect(x, barY, w, barH);
      ctx.strokeRect(x, barY, w, barH);
      if (w > 14) {
        ctx.fillStyle = seg.color;
        ctx.font      = 'bold 10px JetBrains Mono';
        ctx.textAlign = 'center';
        ctx.fillText(seg.name, x + w / 2, barY + barH / 2 + 4);
      }
    });

    // Axis label
    ctx.fillStyle = '#3a5070';
    ctx.font      = '9px JetBrains Mono';
    ctx.textAlign = 'left';
    ctx.fillText('TIME →', LEFT, H - 4);

    _updateLegend(blocks);
  }

  function _updateLegend(blocks) {
    const el = document.getElementById('ganttLegend');
    if (!el) return;
    const seen = new Set();
    el.innerHTML = '';
    blocks.forEach(b => {
      if (!seen.has(b.name)) {
        seen.add(b.name);
        el.innerHTML += `<div class="gantt-legend-item">
          <div class="gantt-color-swatch" style="background:${b.color}"></div>${b.name}
        </div>`;
      }
    });
  }

  // ── Metrics ───────────────────────────────
  function updateMetrics(procs) {
    if (!procs || procs.length === 0) return;
    const n       = procs.length;
    const maxTime = Math.max(...procs.map(p => p.completion));
    const busyTime = procs.reduce((s, p) => s + p.burstTime, 0);

    const avgWait = (procs.reduce((s, p) => s + p.waitTime,   0) / n).toFixed(2);
    const avgTAT  = (procs.reduce((s, p) => s + p.turnaround, 0) / n).toFixed(2);
    const tput    = (n / maxTime).toFixed(3);
    const util    = maxTime > 0 ? ((busyTime / maxTime) * 100).toFixed(1) : '0.0';

    document.getElementById('metricAvgWait').textContent       = avgWait;
    document.getElementById('metricAvgTurnaround').textContent = avgTAT;
    document.getElementById('metricThroughput').textContent    = tput;
    document.getElementById('metricCpuUtil').textContent       = util + '%';
  }

  function clearMetrics() {
    ['metricAvgWait','metricAvgTurnaround','metricThroughput','metricCpuUtil'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = '—';
    });
    const tbl = document.getElementById('schedResultsTable');
    if (tbl) tbl.innerHTML = '';
  }

  // ── Algorithm switch ──────────────────────
  function setAlgo(algo) {
    currentAlgo = algo;
    results = [];
    ganttBlocks = [];
    editingId = null;
    updateParams();
    renderProcessTable();
    renderCPU(null);
    drawGantt([]);
    clearMetrics();
  }

  return { init, start, resetSim, addProcess, setAlgo };
})();
