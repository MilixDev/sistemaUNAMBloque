/**
 * db.js — Capa de datos via API PHP + MySQL
 * Mantiene exactamente la misma interfaz que la versión anterior (IndexedDB),
 * por lo que todos los demás módulos funcionan sin cambios.
 * ControlBloque · UNAM
 */

const DB = {
  _base: 'api', // carpeta donde viven los archivos PHP

  init() {
    console.log('[DB] Modo API PHP + MySQL ✓');
  },

  // UUID v4 generado en el cliente
  generateId() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = (crypto.getRandomValues(new Uint8Array(1))[0] & 15) >> (c === 'x' ? 0 : 1);
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  },

  // ── Petición interna ─────────────────────────────────────────────────────
  async _req(endpoint, method = 'GET', body = null) {
    const opts = {
      method,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    };
    if (body !== null) opts.body = JSON.stringify(body);

    const res = await fetch(`${this._base}/${endpoint}`, opts);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
    return res.json();
  },

  // ── CRUD ─────────────────────────────────────────────────────────────────

  async add(col, data) {
    await this._req(`${col}`, 'POST', data);
  },

  async getAll(col) {
    return this._req(`${col}`);
  },

  async getById(col, id) {
    return this._req(`${col}?id=${encodeURIComponent(id)}`);
  },

  async update(col, data) {
    const { id } = data;
    await this._req(`${col}?id=${encodeURIComponent(id)}`, 'PUT', data);
  },

  async remove(col, id) {
    await this._req(`${col}?id=${encodeURIComponent(id)}`, 'DELETE');
  },

  async buscarNinos(query) {
    return this._req(`registros?buscar=${encodeURIComponent(query)}`);
  },

  // Stub para compatibilidad con código que usa onCollectionChange.
  // El polling real está en sync.js.
  onCollectionChange(col, callback, onError) {
    return () => {}; // función vacía de "desuscripción"
  }
};

window.DB = DB;
