const $ = id => document.getElementById(id)
const types = {
  'Заметка': null,
  'Персона': v => 'https://duckduckgo.com/?q=' + v,
  'Никнейм': v => 'https://whatsmyname.app/?q=' + v,
  'Email': v => 'https://duckduckgo.com/?q=%22' + v + '%22',
  'Телефон': v => 'https://duckduckgo.com/?q=%22' + v + '%22',
  'IP': v => 'https://ipinfo.io/' + v,
  'Домен': v => 'https://crt.sh/?q=' + v,
  'Крипто-адрес': v => 'https://blockchair.com/search?q=' + v,
  'Задача': null
}
let cur, data, cfg, tool = 'move', color = '#ef4444', sel = new Set(), selLink = null, edgeAt = [0, 0], past = [], future = [], timer, groups = []
const view = { x: 80, y: 60, z: 1 }
const icons = { home: 'M3 11l9-8 9 8v10H3z', plus: 'M12 5v14M5 12h14', up: 'M12 16V4M7 9l5-5 5 5M4 20h16', gear: 'M12 9a3 3 0 100 6 3 3 0 000-6M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3', pen: 'M4 20l4-1L20 7l-3-3L5 16z', cam: 'M3 7h4l2-3h6l2 3h4v13H3zM12 10a4 4 0 100 8 4 4 0 000-8', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', search: 'M10 3a7 7 0 100 14 7 7 0 000-14M15 15l6 6', undo: 'M9 7L4 12l5 5M4 12h11a5 5 0 010 10', redo: 'M15 7l5 5-5 5M20 12H9a5 5 0 000 10', target: 'M12 4a8 8 0 100 16 8 8 0 000-16M12 11v2', cube: 'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10', hand: 'M7 12V6a2 2 0 014 0V4a2 2 0 014 0v3a2 2 0 014 0v8c0 4-3 7-7 7s-6-3-9-9c2-2 3-1 4 1', move: 'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3', text: 'M5 6V4h14v2M12 4v16M9 20h6', link: 'M10 14l4-4M8 11l-3 3a4 4 0 006 6l3-3M16 13l3-3a4 4 0 00-6-6l-3 3', erase: 'M8 20L3 15 14 4l7 7-9 9zM8 20h13', map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15', spark: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z', board: 'M5 3h14v18H5zM8 8h8M8 12h8', star: 'M12 3l3 6 6 1-4 5 1 6-6-3-6 3 1-6-4-5 6-1z', folder: 'M3 5h6l2 3h10v11H3z' }
const icon = n => { const s = svgEl('svg', { viewBox: '0 0 24 24', class: 'i' }); s.append(svgEl('path', { d: icons[n], style: 'stroke:currentColor;stroke-width:1.7' })); return s }
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }
const svgEl = (tag, attrs) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e }
const ask = (label, value = '') => new Promise(res => {
  $('askLabel').textContent = label; $('askInput').value = value; $('ask').returnValue = ''
  $('ask').onclose = () => res($('ask').returnValue === 'no' || !$('ask').returnValue ? null : $('askInput').value.trim())
  $('ask').showModal()
})


const flush = () => { clearTimeout(timer); return cur && api('save', cur.f, cur.n, data) }
const save = () => { clearTimeout(timer); timer = setTimeout(flush, 300) }
const snap = () => { past.push(JSON.stringify(data)); if (past.length > 80) past.shift(); future = [] }
const at = id => data.cards.find(c => c.id === id)
const key = (f, n) => f + '/' + n

function apply() {
  const s = document.documentElement.style
  s.setProperty('--accent', cfg.accent); s.setProperty('--bg', cfg.bg)
  $('stage').className = cfg.grid
}
function move() {
  $('world').style.transform = `translate(${view.x}px,${view.y}px) scale(${view.z})`
  $('stage').style.backgroundPosition = `${view.x}px ${view.y}px`
  $('stage').style.backgroundSize = `${22 * view.z}px ${22 * view.z}px`
  mini(); place()
}
function row(f, n) {
  const k = key(f, n), fav = cfg.fav.includes(k)
  const main = el('button', { className: cur && key(cur.f, cur.n) === k ? 'on' : '', onclick: () => open(f, n) }, icon('board'), n)
  const star = el('button', { title: 'В избранное', className: fav ? 'fav' : '', onclick: () => { cfg.fav = fav ? cfg.fav.filter(x => x !== k) : [...cfg.fav, k]; api('setConfig', cfg); list() } }, icon('star'))
  const del = el('button', { title: 'В корзину', onclick: async () => {
    if (await ask(`Удалить «${n}»? Напишите «да»`) !== 'да') return
    if (cur && key(cur.f, cur.n) === k) leave()
    await api('remove', f, n); list()
  } }, icon('trash'))
  return el('div', { className: 'row' }, main, star, del)
}
async function list() {
  groups = await api('list')
  const q = $('filter').value.toLowerCase(), all = groups.flatMap(g => g.boards.map(n => [g.folder, n])).filter(([, n]) => n.toLowerCase().includes(q))
  $('list').replaceChildren(
    el('h4', {}, 'Избранное'), ...all.filter(b => cfg.fav.includes(key(...b))).map(b => row(...b)),
    el('h4', {}, 'Папки'), el('button', { onclick: folder }, icon('plus'), 'Новая папка'),
    ...groups.slice(1).flatMap(g => [el('div', { className: 'row' }, el('button', { title: 'Новая доска в папке', onclick: () => create(g.folder) }, icon('folder'), g.folder)), ...all.filter(b => b[0] === g.folder).map(b => row(...b))]),
    el('h4', {}, 'Доски'), ...all.filter(b => !b[0]).map(b => row(...b)))
  $('home').replaceChildren(el('button', { onclick: () => create() }, icon('plus'), 'Новая доска'), ...all.map(([f, n]) => el('button', { onclick: () => open(f, n) }, icon('board'), f ? f + ' / ' + n : n)))
}
async function folder() { const n = await ask('Название папки'); if (n) { await api('mkdir', n); list() } }
const tidy = n => (n || '').replace(/[\/\\]/g, '').replace(/^\.+/, '').trim().slice(0, 80)
async function create(f = '') {
  const n = tidy(await ask('Название доски'))
  if (n) { await api('create', f, n); open(f, n) }
}
function screen() {
  $('home').hidden = !!data; $('stage').hidden = !data; $('rename').hidden = $('shot').hidden = $('export').hidden = !data
  $('crumb').replaceChildren(...(data ? ['Доска: ', el('b', {}, cur.n)] : [el('b', {}, 'Мои доски')]))
}
function leave() { flush(); cur = data = null; closeGraph(); screen(); list() }
async function open(f, n) {
  await flush()
  data = await api('load', f, n); cur = { f, n }; past = []; future = []; sel.clear(); selLink = null; data.draw ||= []
  for (const c of data.cards) if (c.text === undefined) c.text = [c.title, c.note].filter(Boolean).join('\n')
  closeGraph(); screen(); render(); $('fit').click(); list()
}
function render() {
  $('world').replaceChildren(svgEl('svg', {}), ...data.cards.map(node))
  select(); lines(); mini()
}
function node(c) {
  const d = el('div', { className: 'node' })
  d.dataset.id = c.id
  Object.assign(d.style, { left: c.x + 'px', top: c.y + 'px', color: c.color || '', fontSize: (c.size || 12) + 'px', fontWeight: c.b ? 700 : 400, fontStyle: c.i ? 'italic' : '', textDecoration: c.s ? 'line-through' : '', background: c.hl || '' })
  if (c.type && c.type !== 'Заметка') d.append(el('small', {}, c.type))
  if (c.img) d.append(el('img', { src: c.img }))
  d.append(c.text || (c.img ? '' : 'Текст'))
  return d
}
function edit(d) {
  const c = at(d.dataset.id)
  snap()
  const t = el('div', { textContent: c.text })
  t.contentEditable = 'plaintext-only'
  t.oninput = () => { c.text = t.innerText; save(); lines() }
  t.onkeydown = e => { if (e.key === 'Escape') t.blur() }
  t.onblur = () => setTimeout(() => {
    if (!data || !d.isConnected) return
    if (!c.text.trim() && !c.img && !data.links.some(l => l.a === c.id || l.b === c.id)) { data.cards = data.cards.filter(x => x !== c); sel.delete(c.id); save() }
    render()
  })
  d.replaceChildren(t); t.focus()
  getSelection().selectAllChildren(t)
}
function select() {
  document.querySelectorAll('.h').forEach(h => h.remove())
  document.querySelectorAll('.node').forEach(n => n.classList.toggle('sel', sel.has(n.dataset.id)))
  const c = data && at([...sel][0])
  $('props').hidden = !c || !$('graph').hidden
  if (!c) return
  const d = $('world').querySelector(`[data-id="${CSS.escape(c.id)}"]`)
  const handle = (cls, k, v, left, top) => { const h = el('i', { className: cls }); h.dataset[k] = v; h.style.left = left; h.style.top = top; d.append(h) }
  if (sel.size === 1) {
    handle('h', 'side', 't', '50%', '-12px'); handle('h', 'side', 'r', 'calc(100% + 12px)', '50%'); handle('h', 'side', 'b', '50%', 'calc(100% + 12px)'); handle('h', 'side', 'l', '-12px', '50%')
    for (const x of ['0%', '100%']) for (const y of ['0%', '100%']) handle('h c', 'corner', '1', x, y)
  }
  $('size').textContent = c.size || 12
  $('type').value = c.type || 'Заметка'; $('color').value = c.color || '#e9e9ec'; $('hl').value = c.hl || '#1f1f23'
  $('check').hidden = !types[$('type').value]
  place()
}
function place() {
  const c = data && at([...sel][0])
  if (c && !$('props').hidden) Object.assign($('props').style, { left: view.x + (c.x + geom(c.id).w / 2) * view.z + 'px', top: Math.max(60, view.y + c.y * view.z - 20) + 'px' })
  $('edge').hidden = !selLink || !data
  if (selLink) Object.assign($('edge').style, { left: view.x + edgeAt[0] * view.z + 'px', top: view.y + edgeAt[1] * view.z - 14 + 'px' })
}
function geom(id) {
  const c = at(id), d = $('world').querySelector(`[data-id="${CSS.escape(id)}"]`)
  return { x: c.x, y: c.y, w: d.offsetWidth, h: d.offsetHeight }
}
const normals = { t: [0, -1], r: [1, 0], b: [0, 1], l: [-1, 0] }
function curve(a, b, sa, sb, straight, bend, both) {
  const dx = b.x + b.w / 2 - a.x - a.w / 2, dy = b.y + b.h / 2 - a.y - a.h / 2, flat = Math.abs(dx) > Math.abs(dy) * 1.2
  sa ||= flat ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'b' : 't')
  sb ||= flat ? (dx > 0 ? 'l' : 'r') : (dy > 0 ? 't' : 'b')
  const anchor = (g, s) => [g.x + g.w * (normals[s][0] + 1) / 2 + normals[s][0] * 5, g.y + g.h * (normals[s][1] + 1) / 2 + normals[s][1] * 5]
  const [x1, y1] = anchor(a, sa), [x2, y2] = anchor(b, sb), [ax, ay] = normals[sa], [bx, by] = normals[sb]
  const level = !bend && (Math.abs(y2 - y1) < 6 && ax || Math.abs(x2 - x1) < 6 && ay)
  const line = level || straight && !bend
  const k = Math.hypot(x2 - x1, y2 - y1) * .4, [ox, oy] = bend || [0, 0]
  const p = line ? [x1, y1, x2, y2] : straight ? [x1 + (x2 - x1) / 3, y1 + (y2 - y1) / 3, x2 - (x2 - x1) / 3, y2 - (y2 - y1) / 3] : [x1 + ax * k, y1 + ay * k, x2 + bx * k, y2 + by * k]
  const c1 = [p[0] + ox * 4 / 3, p[1] + oy * 4 / 3], c2 = [p[2] + ox * 4 / 3, p[3] + oy * 4 / 3]
  const d = line ? `M${x1} ${y1}L${x2} ${y2}` : `M${x1} ${y1}C${c1} ${c2} ${x2} ${y2}`
  const head = (x, y, fx, fy) => { const q = Math.atan2(y - fy, x - fx), t = o => `${x - 9 * Math.cos(q + o)} ${y - 9 * Math.sin(q + o)}`; return `M${t(.45)}L${x} ${y}L${t(-.45)}` }
  let end = head(x2, y2, ...(line ? [x1, y1] : c2))
  if (both) end += head(x1, y1, ...(line ? [x2, y2] : c1))
  return { d, end, x: (x1 + x2) / 2 + ox, y: (y1 + y2) / 2 + oy - 6 }
}
const ends = l => [geom(l.a), geom(l.b)]
function connect(a, b, sa, sb) {
  const l = { a, b, sa, sb, label: '' }
  data.links.push(l)
}
function lines(temp) {
  const svg = $('world').querySelector('svg')
  svg.replaceChildren()
  for (const l of data.links) {
    if (!at(l.a) || !at(l.b)) continue
    const p = curve(...ends(l), l.sa, l.sb, l.straight, l.bend, l.both), hit = svgEl('path', { d: p.d, class: 'hit' }), text = svgEl('text', { x: p.x, y: p.y })
    const tone = l === selLink ? 'stroke:var(--accent)' : l.color ? 'stroke:' + l.color : ''
    text.textContent = l.label || ''
    hit.onpointerdown = e => {
      e.stopPropagation()
      if (tool === 'erase') { snap(); data.links = data.links.filter(x => x !== l); save(); return lines() }
      selLink = l; edgeAt = point(e); sel.clear(); select(); lines()
      $('ecolor').value = l.color || '#b4b4bd'
      const [x, y] = edgeAt, [ox, oy] = l.bend || [0, 0]
      let moved = false
      drag(m => {
        const [nx, ny] = point(m)
        if (!moved && Math.hypot(nx - x, ny - y) < 4) return
        if (!moved) { snap(); moved = true }
        l.bend = [ox + nx - x, oy + ny - y]; edgeAt = [nx, ny]; lines()
      }, () => moved && save())
    }
    svg.append(svgEl('path', { d: p.d, style: tone + (l.dash ? ';stroke-dasharray:6 5' : '') }), svgEl('path', { d: p.end, style: tone }), hit, text)
  }
  data.draw.forEach(s => {
    const pts = s.p || s, d = 'M' + pts.join('L')
    const path = svgEl('path', { d, style: `stroke:${s.c || cfg.accent};stroke-width:2.5` }), hit = svgEl('path', { d, class: 'hit' })
    hit.onpointerdown = e => { if (tool !== 'erase') return; e.stopPropagation(); snap(); data.draw = data.draw.filter(x => x !== s); save(); lines() }
    svg.append(path, hit)
  })
  if (temp) svg.append(svgEl('path', { d: curve(...temp).d }))
  place()
}
function mini() {
  const cv = $('mini'), g = cv.getContext('2d')
  if (cv.hidden || !data || !data.cards.length) return
  const xs = data.cards.map(c => c.x), ys = data.cards.map(c => c.y), x = Math.min(...xs), y = Math.min(...ys)
  const k = Math.min(180 / (Math.max(...xs) - x + 340), 110 / (Math.max(...ys) - y + 100))
  g.clearRect(0, 0, 200, 130); g.fillStyle = cfg.accent
  for (const c of data.cards) g.fillRect(10 + (c.x - x) * k, 10 + (c.y - y) * k, 8, 4)
  const r = $('stage').getBoundingClientRect()
  g.strokeStyle = '#888'; g.strokeRect(10 + (-view.x / view.z - x) * k, 10 + (-view.y / view.z - y) * k, r.width / view.z * k, r.height / view.z * k)
}
const point = e => { const r = $('stage').getBoundingClientRect(); return [(e.clientX - r.left - view.x) / view.z, (e.clientY - r.top - view.y) / view.z] }
function drag(onMove, onUp) {
  const up = e => { removeEventListener('pointermove', onMove); removeEventListener('pointerup', up); onUp && onUp(e) }
  addEventListener('pointermove', onMove); addEventListener('pointerup', up)
}
function add(x, y) {
  snap()
  const c = { id: crypto.randomUUID(), x, y, type: 'Заметка', text: '' }
  data.cards.push(c); sel = new Set([c.id]); render(); save()
  edit($('world').querySelector(`[data-id="${c.id}"]`))
}
const near = (x, y, skip) => data.cards.filter(c => c.id !== skip).map(c => { const g = geom(c.id); return [Math.hypot(Math.max(g.x - x, 0, x - g.x - g.w), Math.max(g.y - y, 0, y - g.y - g.h)), c.id] }).filter(p => p[0] < 30).sort((a, b) => a[0] - b[0])[0]?.[1]
$('stage').onpointerdown = e => {
  if (e.target.closest('.float,[contenteditable],#graph,#mini') || e.button > 1) return
  e.preventDefault(); document.activeElement.blur()
  const [sx, sy] = [e.clientX, e.clientY], start = point(e), hit = e.target.closest('.node'), id = hit?.dataset.id
  const pan = () => { const { x, y } = view; drag(m => { view.x = x + m.clientX - sx; view.y = y + m.clientY - sy; move() }) }
  if (selLink) { selLink = null; lines() }
  const { side, corner } = e.target.dataset
  if (side) return drag(m => { const [x, y] = point(m); lines([geom(id), { x, y, w: 0, h: 0 }, side]) }, u => {
    const [x, y] = point(u), to = near(x, y, id)
    if (!to) return lines()
    const g = geom(to), dx = (x - g.x - g.w / 2) / g.w, dy = (y - g.y - g.h / 2) / g.h
    snap(); connect(id, to, side, y < g.y ? 't' : y > g.y + g.h ? 'b' : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'b' : 't'))
    lines(); save()
  })
  if (corner) {
    const c = at(id), b = hit.getBoundingClientRect(), cx = b.x + b.width / 2, cy = b.y + b.height / 2, from = Math.hypot(sx - cx, sy - cy) || 1, size = c.size || 12
    snap()
    return drag(m => { c.size = Math.round(Math.min(96, Math.max(8, size * Math.hypot(m.clientX - cx, m.clientY - cy) / from))); hit.style.fontSize = c.size + 'px'; $('size').textContent = c.size; lines() }, save)
  }
  if (e.button === 1 || tool === 'hand') return pan()
  if (tool === 'pen') {
    snap()
    const s = { c: color, p: [start] }; data.draw.push(s)
    return drag(m => { s.p.push(point(m)); lines() }, save)
  }
  if (tool === 'erase') { if (id) { sel = new Set([id]); $('del').click() } return }
  if (tool === 'text' && !id) { setTool('move'); return add(...start) }
  if (tool === 'link') {
    if (!id) return pan()
    return drag(m => lines([geom(id), { x: point(m)[0], y: point(m)[1], w: 0, h: 0 }]), u => {
      const to = document.elementFromPoint(u.clientX, u.clientY)?.closest('.node')?.dataset.id
      if (to && to !== id && !data.links.some(l => l.a === id && l.b === to)) { snap(); connect(id, to); save() }
      lines()
    })
  }
  if (id) {
    if (e.shiftKey) sel.add(id); else if (!sel.has(id)) sel = new Set([id])
    select()
    const items = [...sel].map(i => [at(i), at(i).x, at(i).y]), before = JSON.stringify(data)
    return drag(m => {
      for (const [c, x, y] of items) {
        c.x = x + (m.clientX - sx) / view.z; c.y = y + (m.clientY - sy) / view.z
        Object.assign($('world').querySelector(`[data-id="${c.id}"]`).style, { left: c.x + 'px', top: c.y + 'px' })
      }
      lines()
    }, () => { if (before !== JSON.stringify(data)) { past.push(before); future = []; save(); mini() } })
  }
  sel.clear(); select()
  if (!e.shiftKey) return pan()
  const r = $('stage').getBoundingClientRect(), b = $('box')
  drag(m => Object.assign(b, { hidden: false }) && Object.assign(b.style, { left: Math.min(sx, m.clientX) - r.left + 'px', top: Math.min(sy, m.clientY) - r.top + 'px', width: Math.abs(m.clientX - sx) + 'px', height: Math.abs(m.clientY - sy) + 'px' }), u => {
    const [x1, y1] = start, [x2, y2] = point(u)
    sel = new Set(data.cards.filter(c => c.x > Math.min(x1, x2) && c.x < Math.max(x1, x2) && c.y > Math.min(y1, y2) && c.y < Math.max(y1, y2)).map(c => c.id))
    b.hidden = true; select()
  })
}
$('stage').ondblclick = e => {
  if (e.target.closest('.float,[contenteditable],#graph') || !['move', 'text'].includes(tool)) return
  const d = e.target.closest('.node')
  d ? edit(d) : add(...point(e))
}
$('stage').addEventListener('wheel', e => {
  if (!$('graph').hidden) return
  const [wx, wy] = point(e), r = $('stage').getBoundingClientRect()
  view.z = Math.min(3, Math.max(.1, view.z * (e.deltaY < 0 ? 1.1 : 1 / 1.1)))
  view.x = e.clientX - r.left - wx * view.z; view.y = e.clientY - r.top - wy * view.z
  move()
}, { passive: true })

let raf
function closeGraph() { cancelAnimationFrame(raf); $('graph').hidden = true; $('g3d').classList.remove('on') }
function graph() {
  if (!$('graph').hidden) return closeGraph()
  $('graph').hidden = false; $('g3d').classList.add('on'); select()
  const cv = $('graph').firstChild, g = cv.getContext('2d'), r = $('stage').getBoundingClientRect()
  cv.width = r.width; cv.height = r.height
  $('info').textContent = `3D-граф: узлов ${data.cards.length}, связей ${data.links.length}. Ctrl+тянуть: кластер`
  const rnd = () => Math.random() * 300 - 150
  const ns = data.cards.map(c => ({ c, x: rnd(), y: rnd(), z: rnd() })), by = new Map(ns.map(n => [n.c.id, n]))
  const es = data.links.map(l => [by.get(l.a), by.get(l.b)]).filter(([a, b]) => a && b)
  const pull = (a, b, f) => { for (const k of 'xyz') { const d = (b[k] - a[k]) * f; a[k] += d; b[k] -= d } }
  for (let i = 0; i < 200; i++) {
    for (const a of ns) for (const b of ns) if (a !== b) pull(a, b, -Math.min(.05, 60 / ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 + 1)))
    for (const [a, b] of es) pull(a, b, .02)
    for (const n of ns) for (const k of 'xyz') n[k] *= .99
  }
  let ry = 0, rx = .2, zoom = 1, busy = false
  const frame = () => {
    if (!busy) ry += .002
    g.clearRect(0, 0, cv.width, cv.height)
    for (const n of ns) {
      const x = n.x * Math.cos(ry) + n.z * Math.sin(ry), z = n.z * Math.cos(ry) - n.x * Math.sin(ry)
      const y = n.y * Math.cos(rx) - z * Math.sin(rx), depth = z * Math.cos(rx) + n.y * Math.sin(rx)
      n.s = 700 / Math.max(150, 700 + depth) * zoom
      n.px = cv.width / 2 + x * n.s; n.py = cv.height / 2 + y * n.s
    }
    g.strokeStyle = '#ffffff30'
    for (const [a, b] of es) { g.beginPath(); g.moveTo(a.px, a.py); g.lineTo(b.px, b.py); g.stroke() }
    g.font = '11px sans-serif'; g.textAlign = 'center'
    for (const n of ns) {
      g.fillStyle = n.c.color || '#b9b9c4'
      g.beginPath(); g.arc(n.px, n.py, (4 + Math.min(6, es.filter(e => e.includes(n)).length)) * n.s, 0, 7); g.fill()
      g.fillText(n.c.text.split('\n')[0].slice(0, 40), n.px, n.py - 14 * n.s)
    }
    raf = requestAnimationFrame(frame)
  }
  frame()
  cv.onwheel = e => { zoom = Math.min(5, Math.max(.2, zoom * (e.deltaY < 0 ? 1.1 : .9))) }
  cv.onpointerdown = e => {
    busy = true
    const n = ns.find(n => Math.hypot(n.px - e.offsetX, n.py - e.offsetY) < 14)
    let { clientX: x, clientY: y } = e
    drag(m => {
      const dx = m.clientX - x, dy = m.clientY - y; x = m.clientX; y = m.clientY
      if (e.ctrlKey && n) for (const k of new Set([n, ...es.filter(p => p.includes(n)).flat()])) { k.x += dx / k.s * Math.cos(ry); k.z += dx / k.s * Math.sin(ry); k.y += dy / k.s }
      else { ry += dx * .006; rx += dy * .006 }
    }, () => { busy = false })
  }
}

function setTool(t) {
  tool = t
  document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t))
  $('palette').hidden = t !== 'pen'
}
function travel(from, to) {
  if (!data || !from.length) return
  selLink = null; to.push(JSON.stringify(data)); data = JSON.parse(from.pop()); render(); save()
}
document.querySelectorAll('[data-i]').forEach(b => b.prepend(icon(b.dataset.i)))
document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool))
$('palette').append(...['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#6b8cd6', '#ffffff'].map((c, i) => el('button', { style: 'background:' + c, className: i ? '' : 'on', onclick: e => { color = c; for (const b of $('palette').children) b.classList.toggle('on', b === e.currentTarget) } })))
$('type').append(...Object.keys(types).map(t => el('option', { textContent: t })))
$('type').onchange = $('color').onchange = e => { snap(); for (const id of sel) at(id)[e.target.id] = e.target.value; render(); save() }
$('check').onclick = () => { const c = at([...sel][0]), v = c.text.split('\n')[0].trim(); if (v) api('open', types[c.type](encodeURIComponent(v))) }
$('del').onclick = () => { snap(); data.cards = data.cards.filter(c => !sel.has(c.id)); data.links = data.links.filter(l => !sel.has(l.a) && !sel.has(l.b)); sel.clear(); render(); save() }
$('dup').onclick = () => { snap(); const copies = [...sel].map(id => ({ ...at(id), id: crypto.randomUUID(), x: at(id).x + 30, y: at(id).y + 30 })); data.cards.push(...copies); sel = new Set(copies.map(c => c.id)); render(); save() }
$('undo').onclick = () => travel(past, future)
$('redo').onclick = () => travel(future, past)
$('fit').onclick = () => {
  const pts = data.cards.map(c => [c.x, c.y]), r = $('stage').getBoundingClientRect()
  if (!pts.length) Object.assign(view, { x: 80, y: 60, z: 1 })
  else {
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x + 340, h = Math.max(...ys) - y + 100
    const z = Math.max(.1, Math.min(1, (r.width - 140) / w, (r.height - 160) / h))
    Object.assign(view, { z, x: (r.width - w * z) / 2 - x * z, y: (r.height - h * z) / 2 - y * z })
  }
  move()
}
$('layout').onclick = () => {
  snap()
  const depth = Object.fromEntries(data.cards.map(c => [c.id, 0])), next = {}
  for (let i = 1; i < data.cards.length; i++) for (const l of data.links) depth[l.b] = Math.min(data.cards.length - 1, Math.max(depth[l.b], depth[l.a] + 1))
  for (const c of data.cards) { const d = depth[c.id]; next[d] ||= 0; c.x = d * 420; c.y = next[d]; next[d] += geom(c.id).h + 24 }
  for (const l of data.links) { delete l.bend; delete l.sa; delete l.sb }
  render(); save(); $('fit').click()
}
$('find').onclick = async () => {
  const q = await ask('Найти на доске (пусто: сбросить)')
  if (q === null) return
  let first
  document.querySelectorAll('.node').forEach(n => { const c = at(n.dataset.id), ok = (c.text + c.type).toLowerCase().includes(q.toLowerCase()); n.classList.toggle('dim', !ok); if (ok && q) first ||= c })
  if (first) { const r = $('stage').getBoundingClientRect(); Object.assign(view, { z: 1, x: r.width / 2 - first.x, y: r.height / 2 - first.y }); move() }
}
$('g3d').onclick = graph
$('map').onclick = () => { $('mini').hidden = !$('mini').hidden; $('map').classList.toggle('on'); mini() }
$('wide').onclick = () => document.body.classList.toggle('wide')
$('shot').onclick = () => api('png', cur.n)
$('rename').onclick = async () => {
  const n = tidy(await ask('Новое название', cur.n))
  if (!n) return
  await flush()
  const old = key(cur.f, cur.n)
  cur.n = await api('rename', cur.f, cur.n, n)
  cfg.fav = cfg.fav.map(k => k === old ? key(cur.f, cur.n) : k); api('setConfig', cfg); screen(); list()
}
addEventListener('keydown', e => {
  if (!data || e.target.closest('input,[contenteditable],select,dialog')) return
  const k = e.code.replace('Key', '')
  if (e.ctrlKey) {
    const id = { Z: 'undo', Y: 'redo', D: 'dup', F: 'find' }[k]
    if (id) { e.preventDefault(); $(id).click() }
  } else if (k === 'Delete') $('del').click()
  else if (k === 'G') graph()
  else { const t = { H: 'hand', V: 'move', T: 'text', L: 'link', P: 'pen', E: 'erase' }[k]; if (t) setTool(t) }
})
addEventListener('beforeunload', flush)
$('goHome').onclick = leave
$('newBoard').onclick = () => create()
$('import').onclick = async () => { const n = await api('import'); if (n) open('', n) }
$('filter').oninput = list
$('settings').onclick = () => { for (const k of ['accent', 'bg', 'grid']) $(k).value = cfg[k]; $('dir').textContent = cfg.dir; $('prefs').showModal() }
for (const k of ['accent', 'bg', 'grid']) $(k).oninput = () => { cfg[k] = $(k).value; apply(); api('setConfig', cfg) }
$('pick').onclick = async () => {
  await flush()
  const dir = await api('pickDir')
  if (dir !== cfg.dir) { cfg.dir = $('dir').textContent = dir; cur = data = null; leave() }
}
$('gh').onclick = e => { e.preventDefault(); api('open', 'https://github.com/TheExtraDev/') }
const change = fn => { snap(); for (const id of sel) fn(at(id)); render(); save() }
$('hl').onchange = e => change(c => { c.hl = e.target.value })
document.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
  const a = b.dataset.a
  if (a === 'more') $('more').hidden = !$('more').hidden
  else if (a === 'minus' || a === 'plus') change(c => { c.size = Math.min(96, Math.max(8, (c.size || 12) + (a === 'plus' ? 2 : -2))) })
  else change(c => { c[a] = !c[a] })
  place()
})
document.querySelectorAll('[data-e]').forEach(b => b.onclick = async () => {
  const a = b.dataset.e, l = selLink
  const text = a === 'label' ? await ask('Подпись связи', l.label) : null
  if (a === 'label' && text === null) return
  snap()
  if (a === 'curve' || a === 'straight') { l.straight = a === 'straight'; delete l.bend }
  if (a === 'solid' || a === 'dash') l.dash = a === 'dash'
  if (a === 'label') l.label = text
  if (a === 'flip') { [l.a, l.b, l.sa, l.sb] = [l.b, l.a, l.sb, l.sa] }
  if (a === 'both') l.both = !l.both
  if (a === 'del') { data.links = data.links.filter(x => x !== l); selLink = null }
  save(); lines()
})
$('ecolor').onchange = e => { snap(); selLink.color = e.target.value; lines(); save() }
$('export').onclick = () => el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(data)])), download: cur.n + '.json' }).click()
let mouse = null
$('stage').addEventListener('pointermove', e => { mouse = point(e) })
const busy = e => !data || e.target.closest?.('input,[contenteditable],dialog')
addEventListener('copy', e => {
  if (busy(e) || !sel.size) return
  e.clipboardData.setData('text/plain', 'extraosint:' + JSON.stringify({ cards: [...sel].map(at), links: data.links.filter(l => sel.has(l.a) && sel.has(l.b)) }))
  e.preventDefault()
})
addEventListener('paste', e => {
  if (busy(e)) return
  e.preventDefault()
  const [x, y] = mouse || [(200 - view.x) / view.z, (200 - view.y) / view.z]
  const put = cards => { snap(); data.cards.push(...cards); sel = new Set(cards.map(c => c.id)); render(); save() }
  const file = [...e.clipboardData.files].find(f => f.type.startsWith('image/'))
  if (file) {
    const r = new FileReader()
    r.onload = () => put([{ id: crypto.randomUUID(), x, y, type: 'Заметка', text: '', img: r.result }])
    return r.readAsDataURL(file)
  }
  const text = e.clipboardData.getData('text/plain')
  if (!text) return
  if (!text.startsWith('extraosint:')) return put([{ id: crypto.randomUUID(), x, y, type: 'Заметка', text }])
  const src = JSON.parse(text.slice(11)), ids = new Map(src.cards.map(c => [c.id, crypto.randomUUID()]))
  put(src.cards.map(c => ({ ...c, id: ids.get(c.id), x: c.x + 30, y: c.y + 30 })))
  for (const l of src.links) connect(ids.get(l.a), ids.get(l.b), l.sa, l.sb)
  lines(); save()
})
addEventListener('keydown', e => {
  if (busy(e) || !e.ctrlKey || e.code !== 'KeyA') return
  e.preventDefault(); sel = new Set(data.cards.map(c => c.id)); select()
})
setTool('move')
api('config').then(c => { cfg = c; apply(); screen(); list() })
