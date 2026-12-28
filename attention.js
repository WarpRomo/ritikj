// The attention figure: three ways to run attention over one sentence.
// DATA is real output from GPT-2 Large, written by art/attention.py: looks[word] = % of attention
// (from one head) on each word up to it. The rest of the 100% goes to GPT-2's start marker.
const DATA = {"words":["The","robot","read","the","book","until","it","fell","asleep",",","then","it","dreamed","about","reading","."],"looks":[[0],[6,10],[1,72,5],[0,80,6,0],[2,6,4,2,2],[1,34,43,2,1,0],[0,62,19,1,1,1,11],[0,16,9,8,15,7,18,7],[0,52,3,2,1,1,33,2,5],[0,62,13,0,0,0,13,2,3,1],[0,77,9,0,0,0,6,1,2,1,0],[0,88,2,0,0,0,2,1,1,0,0,3],[0,46,2,0,1,1,23,4,4,1,1,14,1],[0,23,4,0,0,1,32,6,9,1,1,18,2,0],[0,20,4,1,1,3,12,5,10,3,2,9,5,2,9],[0,18,9,0,0,0,18,4,4,1,1,28,3,1,0,3]]};
(() => {
  const SPEED = 50;    // squares per second on screen
  const TILE = 4;
  const fig = document.querySelector('.attention'), grid = fig.querySelector('.grid');
  const note = fig.querySelector('.note'), says = fig.querySelector('.says');
  const buttons = [...fig.querySelectorAll('.modes button')];
  const N = DATA.words.length;
  let frame = 0, mode = '';

  const rows = DATA.looks.map((look, i) => {
    const row = document.createElement('div'), word = document.createElement('button');
    const cells = look.map(v => {
      const c = document.createElement('i');
      c.style.setProperty('--w', v + '%');
      return c;
    });
    word.type = 'button';
    word.textContent = DATA.words[i];
    row.append(...cells, word);
    row.addEventListener('pointerenter', () => point(i));
    row.addEventListener('click', () => point(i));
    word.addEventListener('focus', () => point(i));
    grid.append(row);
    return { row, cells, word };
  });

  function point(i) {
    if (!mode) return;    // still running
    rows.forEach((r, j) => {
      r.row.classList.toggle('on', i === j && mode !== 'linear');
      r.word.style.setProperty('--w', (mode !== 'linear' && DATA.looks[i][j] || 0) + '%');
    });
    const top = DATA.looks[i].map((v, j) => [v, j]).filter(([v]) => v >= 10).sort((a, b) => b[0] - a[0]).slice(0, 2);
    const looks = top.map(([v, j]) => `${j === i ? 'itself' : `<i>${DATA.words[j]}</i>`} (${v}%)`).join(' and ');
    says.innerHTML = mode === 'linear' ? 'No word looks at another word directly.'
      : `<b>${DATA.words[i]}</b> ${looks ? 'looks at ' + looks : 'has nothing much to look back at'}`;
  }

  // Each way yields once per square of work, after updating the page.
  const ways = {
    // fill in the whole grid, then read it all back to mix the words
    *standard() {
      let stored = 0;
      for (const step of ['fill', 'read']) for (const r of rows) for (const c of r.cells) {
        c.className = 'done hot';
        if (step === 'fill') stored++;
        note.textContent = `${stored} scores computed, ${stored} stored`;
        yield c;
      }
      return [`${stored} stored`, `Computes ${stored} scores and stores every one.`];
    },
    // one tile at a time: compute it, use it, throw it away
    *flash() {
      let computed = 0, most = 0;
      for (let I = 0; I < N; I += TILE) for (let J = 0; J <= I; J += TILE) {
        const tile = rows.slice(I, I + TILE).flatMap(r => r.cells.slice(J, J + TILE));
        let stored = 0;
        for (const c of tile) {
          c.className = 'done hot'; computed++; stored++;
          note.textContent = `${computed} scores computed, ${stored} stored`;
          yield c;
        }
        most = Math.max(most, stored);
        for (const c of tile) c.className = 'done gone';
      }
      return [`${most} stored`, `Same ${computed} scores, but never more than ${most} stored at once.`];
    },
    // no grid: every word is folded into one running summary
    *linear() {
      let n = 0;
      for (const r of rows) {
        r.word.style.setProperty('--w', '70%'); n++;
        note.textContent = `${n} words added to the summary`;
        for (let i = 0; i < 4; i++) yield;
        r.word.style.setProperty('--w', '20%');
      }
      return ['0 stored', `No grid, just one running summary. Cheaper, but not exact.`];
    }
  };

  function run(button, instant) {
    cancelAnimationFrame(frame);
    mode = '';
    for (const b of buttons) b.setAttribute('aria-pressed', b === button);
    for (const r of rows) {
      r.row.classList.remove('on'); r.word.style.removeProperty('--w');
      for (const c of r.cells) c.className = '';
    }
    grid.classList.toggle('off', button.value === 'linear');
    says.textContent = note.textContent = '\u00a0';
    const steps = ways[button.value]();
    let last = performance.now(), owed = 0, hot = [];
    const cool = () => { for (const c of hot) c.classList.remove('hot'); hot = []; };
    const tick = now => {
      owed += instant ? Infinity : Math.min(now - last, 120) / 1000 * SPEED; last = now;
      if (owed >= 1) cool();
      while (owed >= 1) {
        const s = steps.next();
        if (s.done) {
          cool();
          [button.querySelector('span').textContent, note.textContent] = s.value;
          mode = button.value;
          point(DATA.words.indexOf('it'));
          return;
        }
        owed--;
        if (s.value) hot.push(s.value);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

  fig.hidden = false;
  for (const b of buttons) b.addEventListener('click', () => { seen.disconnect(); run(b); });
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const seen = new IntersectionObserver(e => { if (e[0].isIntersecting) { seen.disconnect(); run(buttons[0], still.matches); } }, { threshold: .6 });
  seen.observe(grid);
})();
