/**
 * server.js — Servidor Express + JSON storage
 * ControlBloque · UNAM
 *
 * Almacena los datos en archivos JSON dentro de /database/
 * Sin módulos nativos — funciona en cualquier contenedor Node.js.
 * Se auto-instala si Express no está presente.
 */

'use strict';

// ── Auto-instalar dependencias si no están presentes ──────────────────────
// Pterodactyl solo acepta un comando de inicio — se gestiona aquí.
const { execSync } = require('child_process');
const _fs0 = require('fs');
const _path0 = require('path');

if (!_fs0.existsSync(_path0.join(__dirname, 'node_modules', 'express'))) {
  console.log('[Setup] Instalando dependencias...');
  try {
    execSync('npm install --production', { stdio: 'inherit', cwd: __dirname });
    console.log('[Setup] Dependencias instaladas ✓\n');
  } catch (e) {
    console.error('[Setup] Error al instalar dependencias:', e.message);
    process.exit(1);
  }
}
// ─────────────────────────────────────────────────────────────────────────

// ── Cloudflare Tunnel (si CLOUDFLARE_TOKEN está configurado) ──────────────
function startTunnel() {
  const token = process.env.CLOUDFLARE_TOKEN ||
    'eyJhIjoiNTgwNWY2NjFmYzg2M2Q4NDYyNTlmMmIzYjMwYTEzYzUiLCJ0IjoiZThiODUwZTctNmViYy00YTAyLTg5MGItYzA1OTliNzk5NTIyIiwicyI6Ik5UWmhPREkyTjJZdE56STFNUzAwTWpJd0xXRm1OMkV0WkRsbFpUUXdOVEpsTnpjMyJ9';

  const binPath = _path0.join(__dirname, 'cloudflared');

  // Descargar cloudflared si no está presente
  if (!_fs0.existsSync(binPath)) {
    console.log('[Tunnel] Descargando cloudflared...');
    try {
      execSync(
        `curl -fsSL https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -o "${binPath}" && chmod +x "${binPath}"`,
        { stdio: 'inherit' }
      );
      console.log('[Tunnel] cloudflared descargado ✓');
    } catch (e) {
      console.error('[Tunnel] No se pudo descargar cloudflared:', e.message);
      return;
    }
  }

  // Iniciar el conector en segundo plano
  const proc = require('child_process').spawn(
    binPath,
    ['tunnel', '--no-autoupdate', 'run', '--token', token],
    { stdio: 'inherit' }
  );
  proc.on('error', e => console.error('[Tunnel] Error al iniciar cloudflared:', e.message));
  proc.on('exit',  c => console.log(`[Tunnel] cloudflared terminó (código ${c})`));
  console.log('[Tunnel] Túnel Cloudflare iniciado ✓');
}

startTunnel();
// ─────────────────────────────────────────────────────────────────────────

const express = require('express');
const fs      = require('fs');
const path    = require('path');

const app      = express();
const PORT     = process.env.SERVER_PORT || process.env.PORT || 3223;
const DATA_DIR = path.join(__dirname, 'database');

// ── Asegurar que existe el directorio de datos ────────────────────────────
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

// ── Middleware ────────────────────────────────────────────────────────────
app.use(express.json({ limit: '15mb' }));   // fotos base64 son grandes
app.use(express.urlencoded({ extended: false }));
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin',  '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

// Archivos estáticos (HTML, CSS, JS, imágenes)
app.use(express.static(__dirname));

// ── Utilidades JSON storage ───────────────────────────────────────────────
function readDB(col) {
  const file = path.join(DATA_DIR, `${col}.json`);
  if (!fs.existsSync(file)) return [];
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch { return []; }
}

function writeDB(col, data) {
  const file = path.join(DATA_DIR, `${col}.json`);
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
  // Actualizar el timestamp de sync del colección
  fs.writeFileSync(
    path.join(DATA_DIR, `${col}.ts`),
    new Date().toISOString(),
    'utf8'
  );
}

function now() {
  return new Date().toLocaleString('sv-SE', { timeZone: 'America/Mexico_City' })
    .replace('T', ' ');
}

// Inicializar cursos predeterminados si no existen
if (!fs.existsSync(path.join(DATA_DIR, 'cursos.json'))) {
  writeDB('cursos', [
    { id: 'curso-marketing',   nombre: 'Marketing para niños',                   activo: true,  createdAt: now(), updatedAt: now() },
    { id: 'curso-mecatronica', nombre: 'Mecatrónica básica para la sustentación', activo: true,  createdAt: now(), updatedAt: now() },
    { id: 'curso-3d',          nombre: 'Modelado 3D para videojuegos',             activo: true,  createdAt: now(), updatedAt: now() },
    { id: 'curso-ia',          nombre: 'Entrena tu primer IA con imágenes',        activo: true,  createdAt: now(), updatedAt: now() },
    { id: 'curso-allende',     nombre: '¿Qué hay más allá?',                       activo: true,  createdAt: now(), updatedAt: now() },
    { id: 'curso-binaria',     nombre: 'Misión Binaria',                           activo: true,  createdAt: now(), updatedAt: now() },
    { id: 'curso-python',      nombre: 'Python',                                   activo: true,  createdAt: now(), updatedAt: now() },
  ]);
}
if (!fs.existsSync(path.join(DATA_DIR, 'registros.json'))) {
  writeDB('registros', []);
}

// ════════════════════════════════════════════════════════════════════════════
// API — REGISTROS
// ════════════════════════════════════════════════════════════════════════════

// GET /api/registros          → todos
// GET /api/registros?id=xxx   → uno
// GET /api/registros?buscar=x → búsqueda por nombre
app.get('/api/registros', (req, res) => {
  const { id, buscar } = req.query;
  const all = readDB('registros');

  if (id) {
    return res.json(all.find(r => r.id === id) || null);
  }
  if (buscar !== undefined) {
    const q = buscar.toLowerCase();
    return res.json(all.filter(r => r.nombreCompleto?.toLowerCase().includes(q)));
  }
  // Ordenar por fechaRegistro descendente
  res.json([...all].sort((a, b) => (b.fechaRegistro || '').localeCompare(a.fechaRegistro || '')));
});

// POST /api/registros → crear
app.post('/api/registros', (req, res) => {
  const d   = req.body;
  const all = readDB('registros');
  all.push({ ...d, createdAt: now(), updatedAt: now() });
  writeDB('registros', all);
  res.json({ ok: true, id: d.id });
});

// PUT /api/registros?id=xxx → actualizar
app.put('/api/registros', (req, res) => {
  const id  = req.query.id;
  const d   = req.body;
  const all = readDB('registros');
  const idx = all.findIndex(r => r.id === id);
  if (idx === -1) return res.status(404).json({ error: 'No encontrado' });
  all[idx] = { ...all[idx], ...d, id, updatedAt: now() };
  writeDB('registros', all);
  res.json({ ok: true });
});

// DELETE /api/registros?id=xxx → eliminar
app.delete('/api/registros', (req, res) => {
  const id  = req.query.id;
  const all = readDB('registros');
  const filtered = all.filter(r => r.id !== id);
  writeDB('registros', filtered);
  res.json({ ok: true, deleted: all.length - filtered.length });
});

// ════════════════════════════════════════════════════════════════════════════
// API — CURSOS
// ════════════════════════════════════════════════════════════════════════════

app.get('/api/cursos', (req, res) => {
  const { id } = req.query;
  const all = readDB('cursos');
  if (id) return res.json(all.find(c => c.id === id) || null);
  res.json([...all].sort((a, b) => a.nombre.localeCompare(b.nombre)));
});

app.post('/api/cursos', (req, res) => {
  const d   = req.body;
  const all = readDB('cursos');
  if (!all.find(c => c.id === d.id)) {
    all.push({ ...d, createdAt: now(), updatedAt: now() });
    writeDB('cursos', all);
  }
  res.json({ ok: true, id: d.id });
});

app.put('/api/cursos', (req, res) => {
  const id  = req.query.id;
  const d   = req.body;
  const all = readDB('cursos');
  const idx = all.findIndex(c => c.id === id);
  if (idx === -1) return res.status(404).json({ error: 'No encontrado' });
  all[idx] = { ...all[idx], ...d, id, updatedAt: now() };
  writeDB('cursos', all);
  res.json({ ok: true });
});

app.delete('/api/cursos', (req, res) => {
  const id  = req.query.id;
  const all = readDB('cursos');
  writeDB('cursos', all.filter(c => c.id !== id));
  res.json({ ok: true });
});

// ════════════════════════════════════════════════════════════════════════════
// API — SYNC (timestamp de última modificación para polling)
// ════════════════════════════════════════════════════════════════════════════
app.get('/api/sync', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const timestamps = ['registros', 'cursos'].map(col => {
    const f = path.join(DATA_DIR, `${col}.ts`);
    return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : null;
  }).filter(Boolean);

  const lastUpdated = timestamps.length
    ? timestamps.sort().reverse()[0]
    : null;

  res.json({ ok: true, lastUpdated });
});

// ════════════════════════════════════════════════════════════════════════════
// Arrancar servidor
// ════════════════════════════════════════════════════════════════════════════
app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n✓ ControlBloque · UNAM`);
  console.log(`✓ Servidor corriendo en puerto ${PORT}`);
  console.log(`✓ Datos en: ${DATA_DIR}\n`);
});
