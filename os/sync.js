// ═══════════════════════════════════════════
//  ThreadOS — Synchronization Simulator
//  Simplified: table-based state display,
//  clean canvas viz, correct OS theory
// ═══════════════════════════════════════════

const Sync = (() => {
  let canvas, ctx, W, H;
  let animFrame = null;
  let currentSync = 'semaphore';
  let running = false;
  let tick = 0;
  let simState = {};
  let stepInterval = null;

  // ── Pseudocode strings ─────────────────────
  const CODES = {
    semaphore: `<span class="kw">class</span> <span class="hl">Semaphore</span> {
  count; queue = [];

  <span class="cm">// P / wait — acquire</span>
  <span class="fn">wait</span>() {
    <span class="kw">if</span> (count > <span class="num">0</span>) count--;
    <span class="kw">else</span> { thread.block(); queue.push(thread); }
  }

  <span class="cm">// V / signal — release</span>
  <span class="fn">signal</span>() {
    <span class="kw">if</span> (queue.length > <span class="num">0</span>)
      queue.shift().wakeup();
    <span class="kw">else</span> count++;
  }
}

<span class="cm">// Critical section pattern:</span>
sem.<span class="fn">wait</span>();    <span class="cm">// acquire</span>
<span class="hl">criticalSection</span>();
sem.<span class="fn">signal</span>(); <span class="cm">// release</span>`,

    monitor: `<span class="kw">class</span> <span class="hl">Monitor</span> {
  mutex; condition;

  <span class="cm">// At most 1 thread inside</span>
  <span class="fn">enter</span>() { mutex.<span class="fn">lock</span>(); }
  <span class="fn">exit</span>()  { mutex.<span class="fn">unlock</span>(); }

  <span class="cm">// Wait releases lock temporarily</span>
  <span class="fn">wait</span>(cond) {
    mutex.<span class="fn">unlock</span>();
    cond.<span class="fn">wait</span>();
    mutex.<span class="fn">lock</span>();
  }

  <span class="fn">signal</span>(cond) { cond.<span class="fn">notify</span>(); }
}

<span class="cm">// Java synchronized equivalent</span>
<span class="fn">synchronized</span> <span class="fn">method</span>() {
  <span class="kw">while</span> (!condition) cond.<span class="fn">wait</span>();
  <span class="cm">// ... do work</span>
  cond.<span class="fn">signal</span>();
}`,

    'producer-consumer': `<span class="cm">// Semaphores</span>
empty = <span class="kw">new</span> <span class="fn">Semaphore</span>(<span class="num">BUFFER_SIZE</span>); <span class="cm">// free slots</span>
full  = <span class="kw">new</span> <span class="fn">Semaphore</span>(<span class="num">0</span>);           <span class="cm">// filled slots</span>
mutex = <span class="kw">new</span> <span class="fn">Semaphore</span>(<span class="num">1</span>);           <span class="cm">// buffer lock</span>

<span class="fn">producer</span>() {
  item = <span class="fn">produce</span>();
  empty.<span class="fn">wait</span>();    <span class="cm">// block if full</span>
  mutex.<span class="fn">wait</span>();    <span class="cm">// lock</span>
  buffer.<span class="fn">push</span>(item);
  mutex.<span class="fn">signal</span>(); full.<span class="fn">signal</span>();
}

<span class="fn">consumer</span>() {
  full.<span class="fn">wait</span>();     <span class="cm">// block if empty</span>
  mutex.<span class="fn">wait</span>();    <span class="cm">// lock</span>
  item = buffer.<span class="fn">pop</span>();
  mutex.<span class="fn">signal</span>(); empty.<span class="fn">signal</span>();
  <span class="fn">consume</span>(item);
}`,

    'readers-writers': `readCount = <span class="num">0</span>;
mutex   = <span class="kw">new</span> <span class="fn">Semaphore</span>(<span class="num">1</span>); <span class="cm">// protects count</span>
wrtLock = <span class="kw">new</span> <span class="fn">Semaphore</span>(<span class="num">1</span>); <span class="cm">// write exclusion</span>

<span class="fn">reader</span>() {
  mutex.<span class="fn">wait</span>();
  <span class="kw">if</span> (++readCount === <span class="num">1</span>) wrtLock.<span class="fn">wait</span>(); <span class="cm">// 1st reader blocks writers</span>
  mutex.<span class="fn">signal</span>();
  <span class="hl">readData</span>();
  mutex.<span class="fn">wait</span>();
  <span class="kw">if</span> (--readCount === <span class="num">0</span>) wrtLock.<span class="fn">signal</span>(); <span class="cm">// last reader allows writers</span>
  mutex.<span class="fn">signal</span>();
}

<span class="fn">writer</span>() {
  wrtLock.<span class="fn">wait</span>();  <span class="cm">// exclusive access</span>
  <span class="hl">writeData</span>();
  wrtLock.<span class="fn">signal</span>();
}`,

    dining: `<span class="cm">// ⚠ Deadlock-prone (everyone picks left first)</span>
<span class="fn">philosopher_unsafe</span>(i) {
  forks[i].<span class="fn">wait</span>();         <span class="cm">// pick left</span>
  forks[(i+<span class="num">1</span>)%N].<span class="fn">wait</span>();  <span class="cm">// pick right → DEADLOCK</span>
  <span class="fn">eat</span>();
  forks[i].<span class="fn">signal</span>(); forks[(i+<span class="num">1</span>)%N].<span class="fn">signal</span>();
}

<span class="cm">// ✓ Deadlock-free (odd philosopher reverses order)</span>
<span class="fn">philosopher_safe</span>(i) {
  <span class="kw">if</span> (i % <span class="num">2</span> === <span class="num">0</span>) {
    forks[i].<span class="fn">wait</span>();
    forks[(i+<span class="num">1</span>)%N].<span class="fn">wait</span>();
  } <span class="kw">else</span> {
    forks[(i+<span class="num">1</span>)%N].<span class="fn">wait</span>();
    forks[i].<span class="fn">wait</span>();
  }
  <span class="fn">eat</span>(); <span class="cm">// release both after</span>
}`
  };

  // ── Init / Resize ──────────────────────────
  function init() {
    canvas = document.getElementById('syncCanvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    _resize();
    window.addEventListener('resize', _resize);
    setSync('semaphore');
  }

  function _resize() {
    if (!canvas) return;
    W = canvas.width  = canvas.offsetWidth  || 420;
    H = canvas.height = canvas.offsetHeight || 320;
  }

  // ── Set synchronization type ───────────────
  function setSync(type) {
    stop();
    currentSync = type;
    tick = 0;
    _initState();
    _updateCode();
    _buildControls();
    _updateHeader();
    _renderStateTable();
    draw();
  }

  // ── State initialization ───────────────────
  function _initState() {
    if (currentSync === 'semaphore') {
      simState = {
        count: 1, maxCount: 1,
        queue: [],
        threads: Array.from({length: 5}, (_, i) => ({
          id: i, label: `T${i+1}`,
          state: 'THINKING',   // THINKING | WAITING | CRITICAL
          timer: 20 + i * 10,
        }))
      };
    } else if (currentSync === 'monitor') {
      simState = {
        locked: false, owner: null,
        queue: [],
        threads: Array.from({length: 4}, (_, i) => ({
          id: i, label: `T${i+1}`,
          state: 'OUTSIDE',    // OUTSIDE | QUEUED | INSIDE
          timer: 15 + i * 12,
        }))
      };
    } else if (currentSync === 'producer-consumer') {
      simState = {
        buffer: [], bufSize: 5, itemId: 1,
        producers: Array.from({length: 2}, (_, i) => ({
          id: i, label: `P${i+1}`,
          state: 'PRODUCING',  // PRODUCING | BLOCKED
          timer: 20 + i * 15
        })),
        consumers: Array.from({length: 2}, (_, i) => ({
          id: i, label: `C${i+1}`,
          state: 'CONSUMING',  // CONSUMING | BLOCKED
          timer: 30 + i * 20
        }))
      };
    } else if (currentSync === 'readers-writers') {
      simState = {
        readers: Array.from({length: 4}, (_, i) => ({
          id: i, label: `R${i+1}`,
          state: 'IDLE',       // IDLE | WAITING | READING
          timer: 10 + i * 12
        })),
        writers: Array.from({length: 2}, (_, i) => ({
          id: i, label: `W${i+1}`,
          state: 'IDLE',       // IDLE | WAITING | WRITING
          timer: 30 + i * 25
        })),
        activeReaders: 0,
        writerActive: false
      };
    } else if (currentSync === 'dining') {
      simState = {
        philosophers: Array.from({length: 5}, (_, i) => ({
          id: i, label: `P${i}`,
          state: 'THINKING',   // THINKING | HUNGRY | HAS-LEFT | EATING | DEADLOCKED
          timer: 15 + i * 8
        })),
        forks: Array(5).fill('free'),
        deadlock: false,
        mode: 'safe'           // 'safe' | 'unsafe'
      };
    }
  }

  // ── Simulation step ────────────────────────
  function _step() {
    tick++;
    if      (currentSync === 'semaphore')          _stepSemaphore();
    else if (currentSync === 'monitor')             _stepMonitor();
    else if (currentSync === 'producer-consumer')   _stepProducerConsumer();
    else if (currentSync === 'readers-writers')     _stepReadersWriters();
    else if (currentSync === 'dining')              _stepDining();
    _renderStateTable();
    draw();
  }

  function _stepSemaphore() {
    const s = simState;
    s.threads.forEach(t => {
      if (t.state === 'WAITING') return;  // blocked — no timer
      if (--t.timer > 0) return;

      if (t.state === 'THINKING') {
        if (s.count > 0) {
          s.count--;
          t.state = 'CRITICAL';
          t.timer = 25 + Math.floor(Math.random() * 20);
          _log(`${t.label} acquired → count=${s.count}`, '#00f5d4');
        } else {
          t.state = 'WAITING';
          s.queue.push(t);
          _log(`${t.label} blocked (queue len=${s.queue.length})`, '#fb5607');
        }
      } else if (t.state === 'CRITICAL') {
        if (s.queue.length > 0) {
          const next = s.queue.shift();
          next.state = 'CRITICAL';
          next.timer = 25 + Math.floor(Math.random() * 20);
          _log(`${t.label} released → ${next.label} unblocked`, '#9b5de5');
        } else {
          s.count = Math.min(s.count + 1, s.maxCount);
          _log(`${t.label} released → count=${s.count}`, '#fee440');
        }
        t.state = 'THINKING';
        t.timer = 35 + Math.floor(Math.random() * 40);
      }
    });
  }

  function _stepMonitor() {
    const s = simState;
    s.threads.forEach(t => {
      if (t.state === 'QUEUED') return;
      if (--t.timer > 0) return;

      if (t.state === 'OUTSIDE') {
        if (!s.locked) {
          s.locked = true; s.owner = t;
          t.state = 'INSIDE';
          t.timer = 20 + Math.floor(Math.random() * 25);
          _log(`${t.label} entered monitor`, '#00f5d4');
        } else {
          t.state = 'QUEUED';
          s.queue.push(t);
          _log(`${t.label} queued for monitor`, '#f15bb5');
        }
      } else if (t.state === 'INSIDE') {
        if (s.queue.length > 0) {
          const next = s.queue.shift();
          s.owner = next;
          next.state = 'INSIDE';
          next.timer = 20 + Math.floor(Math.random() * 25);
          _log(`${t.label} exited → ${next.label} entered`, '#9b5de5');
        } else {
          s.locked = false; s.owner = null;
          _log(`${t.label} exited (monitor unlocked)`, '#fee440');
        }
        t.state = 'OUTSIDE';
        t.timer = 30 + Math.floor(Math.random() * 35);
      }
    });
  }

  function _stepProducerConsumer() {
    const s = simState;
    s.producers.forEach(p => {
      if (--p.timer > 0) return;
      if (s.buffer.length < s.bufSize) {
        s.buffer.push({ id: s.itemId++ });
        p.state = 'PRODUCING';
        p.timer = 20 + Math.floor(Math.random() * 30);
        _log(`${p.label} produced item (buf=${s.buffer.length}/${s.bufSize})`, '#9b5de5');
      } else {
        p.state = 'BLOCKED';
        p.timer = 8 + Math.floor(Math.random() * 8);
        _log(`${p.label} BLOCKED — buffer full`, '#fb5607');
      }
    });
    s.consumers.forEach(c => {
      if (--c.timer > 0) return;
      if (s.buffer.length > 0) {
        const item = s.buffer.shift();
        c.state = 'CONSUMING';
        c.timer = 30 + Math.floor(Math.random() * 40);
        _log(`${c.label} consumed item ${item.id} (buf=${s.buffer.length}/${s.bufSize})`, '#00f5d4');
      } else {
        c.state = 'BLOCKED';
        c.timer = 8 + Math.floor(Math.random() * 8);
        _log(`${c.label} BLOCKED — buffer empty`, '#fb5607');
      }
    });
  }

  function _stepReadersWriters() {
    const s = simState;
    s.readers.forEach(r => {
      if (--r.timer > 0) return;
      if (r.state === 'IDLE' || r.state === 'WAITING') {
        if (!s.writerActive) {
          s.activeReaders++;
          r.state = 'READING';
          r.timer = 25 + Math.floor(Math.random() * 30);
          _log(`${r.label} reading (active=${s.activeReaders})`, '#00f5d4');
        } else {
          r.state = 'WAITING';
          r.timer = 8 + Math.floor(Math.random() * 8);
          _log(`${r.label} waiting (writer active)`, '#fee440');
        }
      } else if (r.state === 'READING') {
        s.activeReaders = Math.max(0, s.activeReaders - 1);
        r.state = 'IDLE';
        r.timer = 20 + Math.floor(Math.random() * 40);
        _log(`${r.label} done reading (active=${s.activeReaders})`, '#6a8aaa');
      }
    });
    s.writers.forEach(w => {
      if (--w.timer > 0) return;
      if (w.state === 'IDLE' || w.state === 'WAITING') {
        if (!s.writerActive && s.activeReaders === 0) {
          s.writerActive = true;
          w.state = 'WRITING';
          w.timer = 35 + Math.floor(Math.random() * 25);
          _log(`${w.label} WRITING (exclusive)`, '#f15bb5');
        } else {
          w.state = 'WAITING';
          w.timer = 8 + Math.floor(Math.random() * 8);
          _log(`${w.label} waiting (readers=${s.activeReaders}, writer=${s.writerActive})`, '#fb5607');
        }
      } else if (w.state === 'WRITING') {
        s.writerActive = false;
        w.state = 'IDLE';
        w.timer = 40 + Math.floor(Math.random() * 60);
        _log(`${w.label} done writing`, '#6a8aaa');
      }
    });
  }

  function _stepDining() {
    const s = simState;
    s.philosophers.forEach((p, i) => {
      if (p.state === 'DEADLOCKED') return;
      if (--p.timer > 0) return;

      const left  = i;
      const right = (i + 1) % 5;

      if (p.state === 'THINKING') {
        p.state = 'HUNGRY'; p.timer = 4;
        _log(`P${i} hungry`, '#fee440');

      } else if (p.state === 'HUNGRY') {
        if (s.mode === 'unsafe') {
          if (s.forks[left] === 'free') {
            s.forks[left] = i; p.state = 'HAS-LEFT'; p.timer = 6;
            _log(`P${i} picked left fork ${left}`, '#fb5607');
          } else {
            p.timer = 4 + Math.floor(Math.random() * 6);
          }
        } else {
          // safe: even→left,right / odd→right,left
          const f1 = i % 2 === 0 ? left  : right;
          const f2 = i % 2 === 0 ? right : left;
          if (s.forks[f1] === 'free' && s.forks[f2] === 'free') {
            s.forks[f1] = i; s.forks[f2] = i;
            p.state = 'EATING'; p.timer = 25 + Math.floor(Math.random() * 25);
            _log(`P${i} eating`, '#2ed573');
          } else {
            p.timer = 5 + Math.floor(Math.random() * 8);
          }
        }

      } else if (p.state === 'HAS-LEFT') {
        if (s.forks[right] === 'free') {
          s.forks[right] = i; p.state = 'EATING'; p.timer = 25 + Math.floor(Math.random() * 25);
          s.deadlock = false;
          _log(`P${i} got both forks, eating`, '#2ed573');
        } else {
          const allStuck = s.philosophers.every(ph => ph.state === 'HAS-LEFT' || ph.state === 'DEADLOCKED');
          if (allStuck) {
            s.deadlock = true;
            p.state = 'DEADLOCKED';
            _log('⚠ DEADLOCK! All hold left fork, wait for right.', '#ff4757');
          } else {
            p.timer = 5 + Math.floor(Math.random() * 6);
          }
        }

      } else if (p.state === 'EATING') {
        s.forks[left] = s.forks[right] = 'free';
        p.state = 'THINKING'; p.timer = 35 + Math.floor(Math.random() * 40);
        s.deadlock = false;
        _log(`P${i} done eating`, '#6a8aaa');
      }
    });
  }

  // ── State table (DOM, replaces canvas-only info) ──
  function _renderStateTable() {
    const header = document.getElementById('syncArenaHeader');
    if (!header) return;

    // Use a status bar in the header area
    const stateEl = document.getElementById('syncStatusBar') || (() => {
      const d = document.createElement('div');
      d.id = 'syncStatusBar';
      d.style.cssText = 'font-family:var(--font-mono);font-size:11px;display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;align-items:center';
      header.parentNode.insertBefore(d, header.nextSibling);
      return d;
    })();

    const chips = [];

    if (currentSync === 'semaphore') {
      const s = simState;
      chips.push(_chip(`sem=${s.count}/${s.maxCount}`, '#00f5d4'));
      chips.push(_chip(`queue=[${s.queue.map(t=>t.label).join(',')||'—'}]`, '#fb5607'));
      s.threads.forEach(t => chips.push(_chip(t.label + ':' + t.state, _stateColor(t.state))));

    } else if (currentSync === 'monitor') {
      const s = simState;
      chips.push(_chip(s.locked ? `locked by ${s.owner?.label}` : 'unlocked', s.locked ? '#00f5d4' : '#6a8aaa'));
      chips.push(_chip(`queue=[${s.queue.map(t=>t.label).join(',')||'—'}]`, '#f15bb5'));
      s.threads.forEach(t => chips.push(_chip(t.label + ':' + t.state, _stateColor(t.state))));

    } else if (currentSync === 'producer-consumer') {
      const s = simState;
      chips.push(_chip(`buffer ${s.buffer.length}/${s.bufSize}`, '#9b5de5'));
      chips.push(_chip(`[${s.buffer.map(x=>x.id).join(' ')||'empty'}]`, '#3a5070'));
      [...s.producers, ...s.consumers].forEach(t => chips.push(_chip(t.label + ':' + t.state, _stateColor(t.state))));

    } else if (currentSync === 'readers-writers') {
      const s = simState;
      chips.push(_chip(`readers=${s.activeReaders}`, '#00f5d4'));
      chips.push(_chip(s.writerActive ? 'WRITING' : 'no writer', s.writerActive ? '#f15bb5' : '#6a8aaa'));
      [...s.readers, ...s.writers].forEach(t => chips.push(_chip(t.label + ':' + t.state, _stateColor(t.state))));

    } else if (currentSync === 'dining') {
      const s = simState;
      if (s.deadlock) chips.push(_chip('⚠ DEADLOCK', '#ff4757'));
      chips.push(_chip('mode:' + s.mode, s.mode === 'unsafe' ? '#fb5607' : '#2ed573'));
      chips.push(_chip(`forks:[${s.forks.map(f => f === 'free' ? '○' : f).join('')}]`, '#6a8aaa'));
      s.philosophers.forEach(p => chips.push(_chip(p.label + ':' + p.state, _stateColor(p.state))));
    }

    stateEl.innerHTML = chips.join('');
  }

  function _chip(text, color) {
    return `<span style="background:${color}18;color:${color};border:1px solid ${color}40;
      border-radius:4px;padding:1px 6px;white-space:nowrap">${text}</span>`;
  }

  function _stateColor(state) {
    const map = {
      THINKING: '#6a8aaa', HUNGRY: '#fee440', EATING: '#2ed573',
      'HAS-LEFT': '#fb5607', DEADLOCKED: '#ff4757',
      WAITING: '#fb5607', CRITICAL: '#00f5d4',
      OUTSIDE: '#6a8aaa', QUEUED: '#f15bb5', INSIDE: '#00f5d4',
      PRODUCING: '#9b5de5', CONSUMING: '#00f5d4', BLOCKED: '#ff4757',
      IDLE: '#6a8aaa', READING: '#00f5d4', WRITING: '#f15bb5',
    };
    return map[state] || '#6a8aaa';
  }

  // ── Canvas draw ────────────────────────────
  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);

    if      (currentSync === 'semaphore')          _drawSemaphore();
    else if (currentSync === 'monitor')             _drawMonitor();
    else if (currentSync === 'producer-consumer')   _drawProducerConsumer();
    else if (currentSync === 'readers-writers')     _drawReadersWriters();
    else if (currentSync === 'dining')              _drawDining();
  }

  function _drawSemaphore() {
    const s = simState;
    const cx = W / 2, cy = H * 0.35;

    // Semaphore ring
    const pct = s.maxCount > 0 ? s.count / s.maxCount : 0;
    _drawRing(cx, cy, 42, pct, '#00f5d4');
    ctx.fillStyle = '#00f5d4'; ctx.font = 'bold 20px JetBrains Mono';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(s.count, cx, cy);
    ctx.font = '9px JetBrains Mono'; ctx.fillStyle = '#3a5070';
    ctx.fillText('SEMAPHORE', cx, cy + 20);

    // Threads in a row
    const cols = Math.ceil(s.threads.length / 2);
    s.threads.forEach((t, i) => {
      const row = Math.floor(i / cols);
      const col = i % cols;
      const tx = (W * 0.12) + col * ((W * 0.76) / (cols - 1 || 1));
      const ty = H * 0.72 + row * 52;
      _drawThreadNode(tx, ty, t.label, t.state, _stateColor(t.state), 18);
    });
  }

  function _drawMonitor() {
    const s = simState;
    const mw = W * 0.48, mh = H * 0.44;
    const mx = (W - mw) / 2, my = (H - mh) / 2;

    ctx.fillStyle = s.locked ? 'rgba(0,245,212,0.06)' : 'rgba(255,255,255,0.02)';
    ctx.strokeStyle = s.locked ? '#00f5d4' : '#1e2d40';
    ctx.lineWidth = s.locked ? 2 : 1;
    ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#3a5070'; ctx.font = '9px JetBrains Mono';
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('MONITOR', W / 2, my + 14);

    if (s.owner) {
      ctx.fillStyle = '#00f5d4'; ctx.font = 'bold 13px JetBrains Mono';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.owner.label, W / 2, my + mh / 2);
    } else {
      ctx.fillStyle = '#1e2d40'; ctx.font = '11px JetBrains Mono';
      ctx.textBaseline = 'middle';
      ctx.fillText('IDLE', W / 2, my + mh / 2);
    }

    // Threads outside
    s.threads.forEach((t, i) => {
      const angle = (i / s.threads.length) * Math.PI * 2 - Math.PI / 2;
      const r = Math.min(W, H) * 0.42;
      const tx = W / 2 + Math.cos(angle) * r;
      const ty = H / 2 + Math.sin(angle) * r;
      _drawThreadNode(tx, ty, t.label, t.state, _stateColor(t.state), 18);
    });
  }

  function _drawProducerConsumer() {
    const s = simState;
    const slotW = (W * 0.5) / s.bufSize;
    const bufX  = W * 0.25, bufY = H / 2 - 22;

    ctx.fillStyle = '#3a5070'; ctx.font = '9px JetBrains Mono';
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(`BUFFER  ${s.buffer.length}/${s.bufSize}`, W / 2, bufY - 10);

    for (let i = 0; i < s.bufSize; i++) {
      const x = bufX + i * slotW;
      const filled = i < s.buffer.length;
      ctx.fillStyle   = filled ? 'rgba(155,93,229,0.25)' : 'rgba(255,255,255,0.03)';
      ctx.strokeStyle = filled ? '#9b5de5' : '#1e2d40';
      ctx.lineWidth   = 1;
      ctx.fillRect(x + 2, bufY, slotW - 4, 36);
      ctx.strokeRect(x + 2, bufY, slotW - 4, 36);
      if (filled) {
        ctx.fillStyle = '#9b5de5'; ctx.font = 'bold 10px JetBrains Mono';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(s.buffer[i].id, x + slotW / 2, bufY + 18);
        ctx.textBaseline = 'alphabetic';
      }
    }

    s.producers.forEach((p, i) => {
      _drawThreadNode(W * 0.1, H * 0.25 + i * 70, p.label, p.state, _stateColor(p.state), 18);
    });
    s.consumers.forEach((c, i) => {
      _drawThreadNode(W * 0.9, H * 0.25 + i * 70, c.label, c.state, _stateColor(c.state), 18);
    });
  }

  function _drawReadersWriters() {
    const s = simState;
    const rx = W / 2, ry = H / 2;

    const dbColor = s.writerActive ? '#f15bb5' : s.activeReaders > 0 ? '#00f5d4' : '#1e2d40';
    ctx.fillStyle = dbColor + '15'; ctx.strokeStyle = dbColor; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(rx - 52, ry - 28, 104, 56, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = dbColor; ctx.font = 'bold 11px JetBrains Mono';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('DATA', rx, ry - 8);
    ctx.font = '9px JetBrains Mono';
    ctx.fillText(s.writerActive ? 'WRITING' : `READERS: ${s.activeReaders}`, rx, ry + 10);

    s.readers.forEach((r, i) => {
      const ty = H * 0.15 + i * ((H * 0.7) / s.readers.length);
      _drawThreadNode(W * 0.12, ty, r.label, r.state, _stateColor(r.state), 16);
    });
    s.writers.forEach((w, i) => {
      const ty = H * 0.3 + i * (H * 0.35);
      _drawThreadNode(W * 0.88, ty, w.label, w.state, _stateColor(w.state), 16);
    });
  }

  function _drawDining() {
    const s = simState;
    const cx = W / 2, cy = H / 2;
    const tableR = Math.min(W, H) * 0.18;
    const philR  = Math.min(W, H) * 0.36;

    ctx.fillStyle = s.deadlock ? 'rgba(255,71,87,0.08)' : 'rgba(255,255,255,0.03)';
    ctx.strokeStyle = s.deadlock ? '#ff4757' : '#1e2d40';
    ctx.lineWidth = s.deadlock ? 2 : 1;
    ctx.beginPath(); ctx.arc(cx, cy, tableR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = s.deadlock ? '#ff4757' : '#3a5070';
    ctx.font = 'bold 10px JetBrains Mono'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(s.deadlock ? '⚠ DEADLOCK' : 'TABLE', cx, cy);

    // Forks
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2 + Math.PI / 5;
      const fx = cx + Math.cos(a) * tableR * 0.7;
      const fy = cy + Math.sin(a) * tableR * 0.7;
      ctx.fillStyle = s.forks[i] !== 'free' ? '#fb5607' : '#2ed573';
      ctx.beginPath(); ctx.arc(fx, fy, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#000'; ctx.font = '8px JetBrains Mono';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(i, fx, fy);
    }

    // Philosophers
    for (let i = 0; i < 5; i++) {
      const p = s.philosophers[i];
      const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const px = cx + Math.cos(angle) * philR;
      const py = cy + Math.sin(angle) * philR;
      _drawThreadNode(px, py, `P${i}`, p.state, _stateColor(p.state), 20);
    }
  }

  function _drawThreadNode(x, y, label, state, color, r) {
    ctx.fillStyle = color + '25'; ctx.strokeStyle = color; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color; ctx.font = `bold ${Math.max(8, r * 0.55)}px JetBrains Mono`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y);
    ctx.font = '7px JetBrains Mono'; ctx.fillStyle = '#6a8aaa';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(state, x, y + r + 10);
  }

  function _drawRing(x, y, r, pct, color) {
    const start = -Math.PI / 2;
    ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.strokeStyle = '#1e2d40';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, start, start + pct * Math.PI * 2); ctx.stroke();
  }

  // ── Controls / UI ──────────────────────────
  function _updateCode() {
    const pre = document.getElementById('syncCodePre');
    if (pre) pre.innerHTML = CODES[currentSync] || '';
  }

  function _updateHeader() {
    const el = document.getElementById('syncArenaHeader');
    if (!el) return;
    const titles = {
      semaphore:           'Semaphore — Counting & Binary',
      monitor:             'Monitor — Mutex + Condition',
      'producer-consumer': 'Producer-Consumer — Bounded Buffer',
      'readers-writers':   'Readers-Writers',
      dining:              'Dining Philosophers — Deadlock Demo',
    };
    el.textContent = titles[currentSync] || '';

    // Remove stale status bar if switching
    const old = document.getElementById('syncStatusBar');
    if (old) old.remove();
  }

  function _buildControls() {
    const row = document.getElementById('syncControlsRow');
    if (!row) return;
    row.innerHTML = '';

    const _btn = (label, cls, fn) => {
      const b = document.createElement('button');
      b.className = `btn ${cls}`; b.textContent = label;
      b.addEventListener('click', fn); row.appendChild(b);
    };

    _btn('▶ Run',  'btn-primary', start);
    _btn('■ Stop', '',            stop);
    _btn('↺ Reset','',            () => { stop(); _initState(); _renderStateTable(); draw(); });

    if (currentSync === 'semaphore') {
      const lbl = document.createElement('label'); lbl.className = 'ctrl-label'; lbl.textContent = 'Max';
      const inp = document.createElement('input'); inp.type = 'number'; inp.min = 1; inp.max = 5; inp.value = 1;
      inp.style.cssText = 'width:44px;background:var(--surface2);border:1px solid var(--border2);color:var(--text);border-radius:4px;padding:2px 4px;font-size:12px';
      inp.addEventListener('change', () => {
        simState.maxCount = Math.max(1, +inp.value || 1);
        simState.count    = Math.min(simState.count, simState.maxCount);
      });
      row.appendChild(lbl); row.appendChild(inp);
    }

    if (currentSync === 'dining') {
      const modeBtn = document.createElement('button');
      modeBtn.className = 'btn';
      modeBtn.textContent = 'Mode: SAFE';
      modeBtn.style.cssText = 'color:#2ed573;border-color:#2ed57360';
      modeBtn.addEventListener('click', () => {
        stop(); _initState();
        simState.mode = simState.mode === 'safe' ? 'unsafe' : 'safe';
        modeBtn.textContent = `Mode: ${simState.mode.toUpperCase()}`;
        modeBtn.style.color = simState.mode === 'safe' ? '#2ed573' : '#fb5607';
        modeBtn.style.borderColor = simState.mode === 'safe' ? '#2ed57360' : '#fb560760';
        _renderStateTable(); draw();
      });
      row.appendChild(modeBtn);
    }
  }

  // ── Log ────────────────────────────────────
  function _log(msg, color = '#6a8aaa') {
    const el = document.getElementById('syncEventLog');
    if (!el) return;
    const div = document.createElement('div');
    div.style.cssText = `color:${color};padding:2px 0;border-bottom:1px solid rgba(255,255,255,0.03);font-size:11px`;
    div.textContent = `[${tick}] ${msg}`;
    el.prepend(div);
    while (el.children.length > 60) el.removeChild(el.lastChild);
  }

  // ── Start / Stop ───────────────────────────
  function start() {
    if (running) return;
    running = true;
    // Use setInterval at fixed rate (not rAF) for predictable step speed
    stepInterval = setInterval(() => { if (running) _step(); }, 200);
  }

  function stop() {
    running = false;
    if (stepInterval) { clearInterval(stepInterval); stepInterval = null; }
  }

  return { init, setSync, start, stop };
})();
