// Three things to play with at the bottom of the page. No libraries.
const at = (root, s) => root.querySelector(s);
const random = (a, b) => a + Math.random() * (b - a);
document.querySelector('.play').hidden = false;

// ---------- Tabs: one thing at a time
const tabs = [...document.querySelectorAll('.tabs button')];
function show(tab) {
  const before = tab.getBoundingClientRect().top;
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  }
  dispatchEvent(new Event('resize'));   // each one draws itself to fit once it can be seen
  scrollBy(0, tab.getBoundingClientRect().top - before);   // keep the tabs where they were
}
tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => show(tab));
  tab.addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = tabs[(i + step + tabs.length) % tabs.length];
    next.focus();
    show(next);
  });
});
show(tabs[0]);

// ---------- 1. Where is this going?
// Dots: 50% time horizons in minutes, for each model that set a new high.
// From METR, Time Horizon 1.1, CC BY 4.0: https://metr.org/time-horizons/
(() => {
  const DATA = [
    ['GPT-2', '2019-02-14', .054], ['GPT-3', '2020-05-28', .144], ['GPT-3.5', '2022-03-15', .599], ['GPT-4', '2023-03-14', 3.99],
    ['GPT-4 (Nov)', '2023-11-06', 4.04], ['GPT-4o', '2024-05-13', 6.99], ['Claude 3.5 Sonnet', '2024-06-20', 11.4], ['Claude 3.5 Sonnet (new)', '2024-10-22', 20.5],
    ['o1', '2024-12-05', 38.8], ['Claude 3.7 Sonnet', '2025-02-24', 60.4], ['o3', '2025-04-16', 120], ['GPT-5', '2025-08-07', 203],
    ['Gemini 3 Pro', '2025-11-18', 224], ['Claude Opus 4.5', '2025-11-24', 293], ['GPT-5.2', '2025-12-11', 352], ['Claude Opus 4.6', '2026-02-05', 719],
    ['Claude Mythos Preview', '2026-04-07', 1045]
  ].map(([name, date, min]) => ({ name, t: Date.parse(date), min }));
  const DAY = 864e5, DOUBLING = 129;     // METR's trend since 2023: doubles every 129 days
  const HOUR = 60, YEAR = 2000 * HOUR;   // working hours in a year
  const MARKS = [[1 / 60, '1 second'], [1, '1 minute'], [HOUR, '1 hour'], [40 * HOUR, '1 work week'], [YEAR, '1 work year'], [40 * YEAR, 'a career']];
  const FROM = Date.parse('2019-01-01'), TO = Date.parse('2033-01-01'), LOW = 1 / 40, HIGH = 150 * YEAR;
  const fig = document.querySelector('.future'), plot = at(fig, '.plot'), slider = at(fig, 'input'), says = at(fig, '.says');
  const last = DATA[DATA.length - 1];
  let picked = null;

  // The guess: each doubling takes `ratio` times as long as the one before it.
  const ratioOf = v => v < 0 ? 1 - v / 50 : 1 - v / 100;
  const daysFor = (doublings, r) => Math.abs(r - 1) < 1e-9 ? DOUBLING * doublings : DOUBLING * (1 - r ** doublings) / (1 - r);
  const when = days => new Date(last.t + days * DAY);
  const month = d => d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  function draw() {
    if (!plot.clientWidth) return;
    const w = plot.clientWidth, h = Math.min(400, Math.max(270, w * .55)), small = w < 480;
    const L = small ? 90 : 96, R = 12, T = 10, B = 28;
    const x = t => L + (t - FROM) / (TO - FROM) * (w - L - R);
    const y = m => T + (Math.log(HIGH) - Math.log(m)) / (Math.log(HIGH) - Math.log(LOW)) * (h - T - B);
    const r = ratioOf(+slider.value);
    slider.style.setProperty('--at', (+slider.value + 30) / 60);
    let line = `M${x(last.t)} ${y(last.min)}`;
    for (let k = .1; k < 40; k += .1) {
      const t = last.t + daysFor(k, r) * DAY, m = last.min * 2 ** k;
      if (t > TO || m > HIGH) break;
      line += `L${x(t).toFixed(1)} ${y(m).toFixed(1)}`;
    }
    let s = '';
    for (const [m, name] of MARKS) s += `<path class="rule" d="M${L} ${y(m)}H${w - R}"/><text x="${L - 8}" y="${y(m) + 5}" text-anchor="end">${name}</text>`;
    for (let yr = 2019; yr <= 2032; yr += small ? 3 : 2) s += `<text x="${x(Date.parse(yr + '-07-01'))}" y="${h - 6}" text-anchor="middle">${yr}</text>`;
    s += `<path class="guess" d="${line}"/>`;
    DATA.forEach((d, i) => { s += `<circle data-i="${i}" cx="${x(d.t)}" cy="${y(d.min)}" r="${picked === i ? 7 : 4.5}"${d.min > 16 * HOUR ? ' class="shaky"' : ''}/>`; });
    plot.innerHTML = `<svg width="${w}" height="${h}" role="img" aria-label="Length of task AI can do, 2019 to 2026, with your guess drawn on from there">${s}</svg>`;
    plot.onpointermove = plot.onpointerdown = e => {
      const b = plot.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top;
      let best = null, near = 24;
      DATA.forEach((d, i) => { const q = Math.hypot(x(d.t) - px, y(d.min) - py); if (q < near) { near = q; best = i; } });
      if (best !== picked) { picked = best; draw(); }
    };
    tell(r);
  }

  function tell(r) {
    if (picked !== null) {
      const d = DATA[picked], m = d.min;
      const long = m < 1 ? `${Math.round(m * 60)} seconds` : m < 90 ? `${Math.round(m)} minutes` : `${(m / 60).toFixed(m < 600 ? 1 : 0)} hours`;
      says.innerHTML = `<b>${d.name}</b>, ${month(new Date(d.t))}: tasks that take a person about ${long}.`;
      return;
    }
    const days = daysFor(Math.log2(YEAR / last.min), r), arrives = when(days);
    const year = Number.isFinite(days) && arrives < Date.parse('2060-01-01') ? `AI handles year-long projects by <b>${month(arrives)}</b>` : 'year-long projects are <b>after 2060</b>';
    says.innerHTML = r === 1 ? `Same pace as now: ${year}.`
      : r < 1 ? `Each doubling is ${Math.round((1 - r) * 100)}% quicker than the last: ${year}, and straight up by ${when(DOUBLING / (1 - r)).getFullYear()}.`
        : `Each doubling is ${Math.round((r - 1) * 100)}% slower than the last: ${year}.`;
  }

  slider.addEventListener('input', () => { picked = null; draw(); });
  plot.addEventListener('pointerleave', () => { picked = null; draw(); });
  addEventListener('resize', draw);
  draw();
})();

// ---------- 2. You're the scheduler
(() => {
  const GPUS = 8, JOBS = 12;
  const fig = document.querySelector('.scheduler'), board = at(fig, '.board'), next = at(fig, '.next'), says = at(fig, '.says'), again = at(fig, 'button');
  let jobs, free, placed, row, greedy, best;

  const put = (free, g, job) => {        // a job starts once all of its GPUs are free
    const start = Math.max(...free.slice(g, g + job.gpus));
    return { start, free: free.map((f, i) => i >= g && i < g + job.gpus ? start + job.hours : f) };
  };
  const spots = job => Array.from({ length: GPUS - job.gpus + 1 }, (_, g) => g);
  const play = pick => {
    let f = Array(GPUS).fill(0);
    for (const j of jobs) f = put(f, pick(f, j), j).free;
    return Math.max(...f);
  };
  const soonest = (f, j) => spots(j).reduce((a, g) => put(f, g, j).start < put(f, a, j).start ? g : a, 0);

  function deal() {
    // keep dealing until greedy can be beaten, so there is something to win
    for (let tries = 0; tries < 60; tries++) {
      jobs = Array.from({ length: JOBS }, () => ({ gpus: [1, 1, 2, 2, 3, 4, 4, 6][Math.floor(random(0, 8))], hours: Math.floor(random(1, 6)) }));
      greedy = play(soonest); best = greedy;
      for (let i = 0; i < 400; i++) best = Math.min(best, play((f, j) => Math.random() < .6 ? soonest(f, j) : spots(j)[Math.floor(random(0, spots(j).length))]));
      if (greedy - best >= 2) break;
    }
    free = Array(GPUS).fill(0); placed = []; row = null;
    draw();
  }

  function draw() {
    if (!board.clientWidth) return;
    const w = board.clientWidth, L = 50, cell = w < 480 ? 26 : 28, h = GPUS * cell, job = jobs[placed.length];
    const hours = Math.max(24, Math.ceil(greedy * 1.25), Math.max(...free) + 5), x = t => L + t * (w - L - 1) / hours;
    const box = (g, start, j, cls) => `<rect class="${cls}" x="${x(start) + 1}" y="${g * cell + 1}" width="${x(start + j.hours) - x(start) - 2}" height="${j.gpus * cell - 2}" rx="4"/>`;
    let s = '';
    for (let g = 0; g < GPUS; g++) s += `<text x="0" y="${g * cell + cell / 2 + 5}">GPU ${g + 1}</text>`;
    for (let g = 0; g <= GPUS; g++) s += `<path class="rule" d="M${L} ${g * cell + (g ? 0 : .5)}H${w}"/>`;
    for (const p of placed) s += box(p.g, p.start, p.job, 'job');
    if (job && row !== null) s += box(row, put(free, row, job).start, job, 'ghost');
    board.innerHTML = `<svg width="${w}" height="${h + 1}">${s}</svg>`;
    next.innerHTML = 'All placed.';
    if (job) {
      const u = 11, show = jobs.slice(placed.length, placed.length + 4);
      next.innerHTML = 'Next: ' + show.map((j, i) => `<svg width="${j.hours * u + 2}" height="${j.gpus * u + 2}"${i ? ' class="later"' : ''}><rect class="job" x="1" y="1" width="${j.hours * u}" height="${j.gpus * u}" rx="2"/></svg>`).join('');
      says.textContent = `${job.gpus} GPU${job.gpus > 1 ? 's' : ''} for ${job.hours} hour${job.hours > 1 ? 's' : ''}. Where should it go? (${jobs.length - placed.length} left)`;
    } else {
      const end = Math.max(...free), busy = Math.round(100 * jobs.reduce((a, j) => a + j.gpus * j.hours, 0) / (GPUS * end));
      const how = end < greedy ? 'You beat it!' : end === greedy ? 'A tie.' : 'It got you this time.';
      says.innerHTML = `<b>Done in ${end} hours</b>, GPUs ${busy}% busy. Always taking the first open spot: ${greedy} hours. ${how}${end > best ? ` ${best} is possible.` : ''}`;
    }
    again.textContent = job ? 'Start over' : 'New jobs';
  }

  const clamp = g => Math.max(0, Math.min(GPUS - jobs[placed.length].gpus, g));
  const aim = e => { if (jobs[placed.length]) { row = clamp(Math.floor((e.clientY - board.getBoundingClientRect().top) / (board.clientWidth < 480 ? 26 : 28) - (jobs[placed.length].gpus - 1) / 2)); draw(); } };
  const drop = () => {
    const job = jobs[placed.length];
    if (!job || row === null) return;
    const p = put(free, row, job);
    placed.push({ g: row, start: p.start, job }); free = p.free;
    if (jobs[placed.length]) row = clamp(row);
    draw();
  };
  board.addEventListener('pointermove', aim);
  board.addEventListener('pointerleave', () => { row = null; draw(); });
  board.addEventListener('click', e => { aim(e); drop(); });
  board.addEventListener('keydown', e => {
    if (!jobs[placed.length]) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { row = clamp((row ?? -1) + (e.key === 'ArrowDown' ? 1 : -1)); draw(); }
    else if (e.key === 'Enter' || e.key === ' ') drop();
    else return;
    e.preventDefault();
  });
  again.addEventListener('click', () => {
    if (jobs[placed.length]) { free = Array(GPUS).fill(0); placed = []; row = null; draw(); } else deal();
  });
  addEventListener('resize', draw);
  deal();
})();

// ---------- 3. Is it really faster?
(() => {
  const fig = document.querySelector('.faster'), plot = at(fig, '.plot'), says = at(fig, '.says');
  const [once, ten, yes, no] = fig.querySelectorAll('button');
  const LOW = 80, HIGH = 140;
  let real, runs, over, right = 0, played = 0;

  const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  const time = base => Math.max(LOW + 1, Math.min(HIGH - 1, base + 6 * bell() + (Math.random() < .1 ? random(10, 28) : 0)));   // some runs just go badly
  const middle = a => { const s = [...a].sort((p, q) => p - q), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  function start() { real = Math.random() < .5; runs = [[], []]; over = false; run(1); }
  function run(n) {
    for (let i = 0; i < n; i++) { runs[0].push(time(100)); runs[1].push(time(real ? 95 : 100)); }
    draw();
    const gap = 100 * (1 - middle(runs[1]) / middle(runs[0])), n1 = runs[0].length;
    says.textContent = `After ${n1} run${n1 > 1 ? 's' : ''} each, the new one looks ${Math.abs(gap).toFixed(1)}% ${gap >= 0 ? 'faster' : 'slower'}. Is it real?`;
  }
  function draw() {
    if (!plot.clientWidth) return;
    const w = plot.clientWidth, L = 44, x = v => L + (v - LOW) / (HIGH - LOW) * (w - L - 8);
    let s = '';
    ['Old', 'New'].forEach((name, k) => {
      const y = 28 + k * 48;
      s += `<text x="0" y="${y + 5}">${name}</text><path class="rule" d="M${L} ${y}H${w}"/>`;
      runs[k].forEach((v, i) => { s += `<circle cx="${x(v).toFixed(1)}" cy="${y + (i * 7 % 5 - 2) * 4}" r="4.5"/>`; });
      s += `<path class="mid" d="M${x(middle(runs[k]))} ${y - 17}v34"/>`;
    });
    s += `<text x="${L}" y="118">faster</text><text x="${w - 4}" y="118" text-anchor="end">slower</text>`;
    plot.innerHTML = `<svg width="${w}" height="124">${s}</svg>`;
    once.textContent = over ? 'Play again' : 'Run again';
    for (const b of [ten, yes, no]) b.disabled = over;
  }
  function answer(guess) {
    over = true; played++;
    const good = guess === real, n = runs[0].length;
    if (good) right++;
    says.innerHTML = `<b>${good ? 'Right!' : 'Nope.'}</b> ${real ? 'It really was 5% faster.' : 'It was the exact same code. All of that was noise.'} You used ${n} run${n > 1 ? 's' : ''}. Score: ${right} of ${played}.`;
    draw();
  }
  once.addEventListener('click', () => over ? start() : run(1));
  ten.addEventListener('click', () => run(10));
  yes.addEventListener('click', () => answer(true));
  no.addEventListener('click', () => answer(false));
  addEventListener('resize', draw);
  start();
})();
