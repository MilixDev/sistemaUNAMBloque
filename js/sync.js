/**
 * sync.js — Sincronización entre dispositivos por polling
 * Consulta api/sync.php cada 3 segundos.
 * Si el timestamp de la BD cambió, recarga los datos en la vista activa.
 * ControlBloque · UNAM
 */

const Sync = {
  _handlers:    {},
  _lastUpdated: null,
  _timer:       null,
  _pollMs:      3000, // cada 3 segundos

  init() {
    this._poll();                                          // primera consulta inmediata
    this._timer = setInterval(() => this._poll(), this._pollMs);
    console.log('[Sync] Polling activo — cada', this._pollMs / 1000, 's');
  },

  async _poll() {
    try {
      // cache-bust para evitar que el navegador cachee la respuesta
      const res  = await fetch(`api/sync?_=${Date.now()}`);
      const data = await res.json();
      const ts   = data.lastUpdated;

      if (this._lastUpdated !== null && ts !== this._lastUpdated) {
        // Datos modificados en otro dispositivo → notificar
        this._dispatch({ tipo: '*', datos: { lastUpdated: ts } });
      }
      this._lastUpdated = ts;

    } catch { /* ignorar errores de red temporales */ }
  },

  // Los módulos llaman emit() tras cada escritura.
  // Con polling, no necesitamos emitir nada al server — sync.php lo detecta solo.
  emit() {},

  on(tipo, handler) {
    if (!this._handlers[tipo]) this._handlers[tipo] = [];
    if (!this._handlers[tipo].includes(handler)) {
      this._handlers[tipo].push(handler);
    }
  },

  off(tipo, handler) {
    if (!this._handlers[tipo]) return;
    this._handlers[tipo] = this._handlers[tipo].filter(h => h !== handler);
  },

  _dispatch(msg) {
    const run = arr => arr?.forEach(h => {
      try { h(msg.datos, msg); } catch (e) { console.error('[Sync] handler error:', e); }
    });
    run(this._handlers[msg.tipo]);
    run(this._handlers['*']);
  }
};

window.Sync = Sync;
