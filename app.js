const $ = s => document.querySelector(s);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

let list = [], cur, aliyah = 1, run = 0;
let view = load('view', 'shnayim'), size = Number(load('size', 21)) || 21;
if (!['shnayim', 'chumash', 'tikun'].includes(view)) view = 'shnayim';
const doneList = () => [load(key(), [])].flat().filter(Number.isInteger);
const cache = {};

async function json(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
const chapter = ref => cache[ref] ||= json(`https://www.sefaria.org/api/texts/${ref}?context=0&commentary=0`)
  .then(d => { if (!Array.isArray(d.he)) throw new Error('bad data'); return d.he; }).catch(e => { delete cache[ref]; throw e; });

function clean(x) {
  if (Array.isArray(x)) return x.map(clean).join(' ');
  const t = document.createElement('template');
  t.innerHTML = x || '';
  t.content.querySelectorAll('sup, .footnote').forEach(n => n.remove());
  return t.content.textContent.replace(/\{[פס]\}/g, '').trim();
}
const bare = s => s.replace(/\u05BE/g, ' ').replace(/[\u0591-\u05C7]/g, '');
const safe = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function gem(n) {
  const t = n % 100;
  const tail = t === 15 ? 'טו' : t === 16 ? 'טז' : ' יכלמנסעפצ'[Math.floor(t / 10)].trim() + ' אבגדהוזחט'[t % 10].trim();
  return ['', 'ק'][Math.floor(n / 100)] + tail;
}

async function verses(r) {
  const [c1, v1] = r.b.split(':').map(Number), [c2, v2] = r.e.split(':').map(Number);
  const out = [];
  for (let c = c1; c <= c2; c++) {
    const [mk, tg, rs] = await Promise.all([r.k, 'Onkelos_' + r.k, 'Rashi_on_' + r.k].map(b => chapter(`${b}.${c}`)));
    const last = c === c2 ? v2 : mk.length;
    for (let v = c === c1 ? v1 : 1; v <= last; v++)
      out.push({ c, v, mk: safe(clean(mk[v - 1])), tg: safe(clean(tg[v - 1])), rs: safe(clean(rs[v - 1] || '')) });
  }
  return out;
}

const num = x => `<span class="num">${gem(x.c)}, ${gem(x.v)}</span>`;
const rashi = x => x.rs ? `<div class="rs">${x.rs}</div>` : '';

function html(vs) {
  if (view === 'tikun')
    return `<div class="card">${vs.map(x => `<div class="pair"><p class="mk">${num(x)}${x.mk}</p><p class="st">${bare(x.mk)}</p></div>`).join('')}</div>`;
  if (view === 'chumash')
    return `<div class="card"><div class="side"><p class="mk">${vs.map(x => num(x) + x.mk).join(' ')}</p><p class="tg">${vs.map(x => x.tg).join(' ')}</p></div>
      <div class="rs cols">${vs.filter(x => x.rs).map(x => num(x) + x.rs).join('<br>')}</div></div>`;
  if ($('#full').checked) {
    const all = vs.map(x => num(x) + x.mk).join(' ');
    return `<div class="card"><p class="mk">${all}</p><hr><p class="mk">${all}</p><hr><p class="tg">${vs.map(x => x.tg).join(' ')}</p>${vs.filter(x => x.rs).map(x => `<div class="rs">${num(x)}${x.rs}</div>`).join('')}</div>`;
  }
  return vs.map(x => `<article class="card"><p class="mk">${num(x)}${x.mk}</p><p class="mk">${x.mk}</p><p class="tg">${x.tg}</p>${rashi(x)}</article>`).join('');
}

const key = () => 'done:' + cur.date.slice(0, 4) + ':' + cur.name.en;

function progress() {
  const done = doneList();
  document.querySelectorAll('#aliyot button').forEach((b, i) => {
    b.className = (i + 1 === aliyah ? 'on ' : '') + (done.includes(i + 1) ? 'done' : '');
  });
  $('#prog').value = done.length / 7;
}

// מספר פרשה: מזהה הסרטון ביוטיוב וזמן ההתחלה (בשניות) של כל עלייה
const VIDEOS = { 12: { id: 'hCFq_-5f1p8', starts: [0, 211, 327, 428, 606, 694, 1099] } };
let yt, ready = false, loaded = '';

function audio() {
  const rec = VIDEOS[[cur.parshaNum].flat().join('-')];
  const q = encodeURIComponent(`קריאה בתורה ${$('#name').textContent} נוסח ספרדי ירושלמי`);
  $('#listen').innerHTML = `<a target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${q}">${rec ? 'לקריאות נוספות ביוטיוב' : 'עוד אין נגן לפרשה הזו. לחיפוש הקריאה ביוטיוב'}</a>`;
  $('#player').hidden = !rec;
  if (!rec) { if (ready) yt.stopVideo(); loaded = ''; return; }
  const at = { videoId: rec.id, startSeconds: rec.starts[aliyah - 1] };
  if (ready) {
    if (loaded === rec.id + aliyah) return;
    if (loaded.startsWith(rec.id) && yt.getPlayerState() === 1) yt.seekTo(at.startSeconds, true);
    else yt.cueVideoById(at);
    loaded = rec.id + aliyah;
  } else if (!yt && $('#home').hidden) {
    window.onYouTubeIframeAPIReady = () => {
      yt = new YT.Player('yt', {
        videoId: rec.id,
        playerVars: { playsinline: 1, rel: 0 },
        events: {
          onReady: () => { ready = true; audio(); },
          onError: () => { $('#player').hidden = true; $('#listen').innerHTML = `<a target="_blank" rel="noopener" href="https://youtu.be/${rec.id}">הנגן לא נטען כאן. לפתיחה ביוטיוב</a>`; }
        }
      });
    };
    yt = {};
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.append(s);
  }
}

async function show() {
  const id = ++run;
  document.querySelectorAll('#views button').forEach(b => b.classList.toggle('on', b.dataset.v === view));
  $('#name').textContent = 'פרשת ' + cur.name.he.replace(/^פרשת /, '');
  progress();
  audio();
  $('#text').innerHTML = '<p class="card">טוען את העלייה…</p>';
  try {
    const vs = await verses(cur.fullkriyah[aliyah]);
    if (id !== run) return;
    $('#text').innerHTML = html(vs) + '<button class="mark">סיימתי את העלייה</button>';
    $('.mark').onclick = () => {
      save(key(), [...new Set([...doneList(), aliyah])]);
      if (aliyah < 7) { aliyah++; show(); scrollTo(0, 0); } else progress();
    };
  } catch {
    if (id !== run) return;
    $('#text').innerHTML = '<p class="card">הטקסט לא נטען. בדוק את החיבור לאינטרנט.</p><button class="mark">לנסות שוב</button>';
    $('.mark').onclick = show;
  }
}

async function init() {
  const day = n => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA');
  try {
    const parts = await Promise.all([[0, 179], [180, 359], [360, 385]].map(([a, b]) =>
      json(`https://www.hebcal.com/leyning?cfg=json&i=on&start=${day(a)}&end=${day(b)}`)));
    list = parts.flatMap(p => p.items).filter(x => x.type === 'shabbat' && x.parshaNum && x.fullkriyah);
    $('#parsha').innerHTML = list.map((x, i) => `<option value="${i}">${safe(x.name.he)} (${safe(x.date.split('-').reverse().join('.'))})</option>`).join('');
    cur = list[0];
    show();
  } catch {
    $('#name').textContent = 'אין חיבור';
    $('#text').innerHTML = '<p class="card">לוח הפרשות לא נטען. בדוק את החיבור לאינטרנט.</p><button class="mark">לנסות שוב</button>';
    $('.mark').onclick = init;
  }
}

$('#aliyot').innerHTML = [...'אבגדהוז'].map((l, i) => `<button data-a="${i + 1}" aria-label="עלייה ${i + 1}">${l}</button>`).join('');
$('#aliyot').onclick = e => { if (cur && e.target.dataset.a) { aliyah = +e.target.dataset.a; show(); } };
$('#views').onclick = e => { if (cur && e.target.dataset.v) { view = e.target.dataset.v; save('view', view); show(); } };
$('#parsha').onchange = e => { cur = list[e.target.value]; aliyah = 1; show(); };
$('#full').onchange = () => cur && show();

const resize = d => {
  size = Math.min(34, Math.max(16, size + d));
  document.documentElement.style.setProperty('--fs', size + 'px');
  save('size', size);
};
$('#plus').onclick = () => resize(2);
$('#minus').onclick = () => resize(-2);
$('#night').onclick = () => save('dark', document.body.classList.toggle('dark'));
document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => ready && yt.seekTo(yt.getCurrentTime() + +b.dataset.s, true));

document.documentElement.style.overflowAnchor = 'none';
addEventListener('scroll', () => {
  const long = document.documentElement.scrollHeight - innerHeight > 600;
  if (scrollY > 220 && long) $('#bar').classList.add('small');
  else if (scrollY < 30) $('#bar').classList.remove('small');
}, { passive: true });

document.body.classList.toggle('dark', load('dark', false));
resize(0);
init();
