const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron')
const fs = require('fs')
const path = require('path')

let win, cfg
const cfgFile = () => path.join(app.getPath('userData'), 'config.json')
const saveCfg = () => fs.writeFileSync(cfgFile(), JSON.stringify(cfg))
const clean = s => String(s || '').replace(/[\/\\\0]/g, '').replace(/^\.+/, '').trim().slice(0, 80)
const dirOf = f => path.join(cfg.dir, clean(f))
const fileOf = (f, n) => path.join(dirOf(f), clean(n) + '.json')

const api = {
  config: () => cfg,
  setConfig: c => { cfg = { ...cfg, ...c, dir: cfg.dir }; saveCfg() },
  pickDir: async () => {
    const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] })
    if (!r.canceled) { cfg.dir = r.filePaths[0]; saveCfg() }
    return cfg.dir
  },
  list: () => {
    fs.mkdirSync(cfg.dir, { recursive: true })
    const boards = f => fs.readdirSync(dirOf(f)).filter(n => n.endsWith('.json')).map(n => n.slice(0, -5))
    const folders = fs.readdirSync(cfg.dir, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.')).map(e => e.name)
    return ['', ...folders].map(f => ({ folder: f, boards: boards(f) }))
  },
  mkdir: f => { if (clean(f)) fs.mkdirSync(dirOf(f), { recursive: true }) },
  create: (f, n) => { if (clean(n) && !fs.existsSync(fileOf(f, n))) fs.writeFileSync(fileOf(f, n), '{"cards":[],"links":[],"draw":[]}') },
  load: (f, n) => JSON.parse(fs.readFileSync(fileOf(f, n), 'utf8')),
  save: (f, n, d) => fs.writeFileSync(fileOf(f, n), JSON.stringify(d)),
  remove: (f, n) => shell.trashItem(fileOf(f, n)),
  rename: (f, n, m) => { if (clean(m) && !fs.existsSync(fileOf(f, m))) { fs.renameSync(fileOf(f, n), fileOf(f, m)); return clean(m) } return n },
  import: async () => {
    const r = await dialog.showOpenDialog(win, { filters: [{ name: 'JSON', extensions: ['json'] }], properties: ['openFile'] })
    if (r.canceled) return
    const d = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8'))
    if (!Array.isArray(d.cards) || !Array.isArray(d.links)) return
    const base = clean(path.basename(r.filePaths[0], '.json')) || 'import'
    let n = base
    for (let i = 2; fs.existsSync(fileOf('', n)); i++) n = base + ' ' + i
    fs.writeFileSync(fileOf('', n), JSON.stringify(d))
    return n
  },
  open: u => { if (/^https:\/\//.test(u)) shell.openExternal(u) },
  png: async name => {
    const img = await win.webContents.capturePage()
    const r = await dialog.showSaveDialog(win, { defaultPath: clean(name) + '.png' })
    if (!r.canceled) fs.writeFileSync(r.filePath, img.toPNG())
  }
}

app.whenReady().then(() => {
  cfg = { dir: path.join(app.getPath('documents'), 'ExtraOsint'), accent: '#8fa8ff', bg: '#17171a', grid: 'dots', fav: [] }
  try { Object.assign(cfg, JSON.parse(fs.readFileSync(cfgFile(), 'utf8'))) } catch {}
  ipcMain.handle('api', (e, name, args) => api[name](...args))
  win = new BrowserWindow({ width: 1280, height: 800, backgroundColor: cfg.bg, autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload.js') } })
  win.loadFile('index.html')
})
app.on('window-all-closed', () => app.quit())
