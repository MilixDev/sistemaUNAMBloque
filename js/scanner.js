/**
 * scanner.js — Módulo Escáner QR
 * Cámara delantera, auto-inicio al entrar al tab, sin "drama".
 * ControlBloque · UNAM
 */
console.log('[SCANNER] scanner.js cargado v2 ✓');


const Scanner = {
  scanner:      null,
  activo:       false,
  historialHoy: [],

  init() {
    this.renderHistorial();
    this._setupBtn();
    // Auto-iniciar cámara al entrar al tab
    setTimeout(() => this.iniciar(), 120);
  },

  _setupBtn() {
    const btn = document.getElementById('btnIniciarScanner');
    if (btn && !btn._cb) {
      btn._cb = true;
      btn.addEventListener('click', () =>
        this.activo ? this.detener() : this.iniciar()
      );
    }
  },

  // ── Iniciar cámara ───────────────────────────────────────────────────────
  async iniciar() {
    if (this.activo) return;
    if (!window.Html5Qrcode) {
      App.showToast('Librería QR no disponible', 'error');
      return;
    }

    document.getElementById('scannerResultado').innerHTML = '';
    document.getElementById('scannerPlaceholder').style.display = 'none';

    this.scanner = new Html5Qrcode('qr-reader');

    const cfg = { fps: 15, qrbox: { width: 260, height: 260 }, aspectRatio: 1.0 };
    const cb  = decoded => this.onScanSuccess(decoded);
    const nop = () => {};

    // Trasera primero (celular apunta al QR), frontal como fallback (PC/webcam)
    for (const facingMode of ['environment', 'user']) {
      try {
        await this.scanner.start({ facingMode }, cfg, cb, nop);
        this.activo = true;
        this._updateBtn(true);
        return;
      } catch { /* probar siguiente */ }
    }

    App.showToast('No se pudo acceder a la cámara', 'error');
    document.getElementById('scannerPlaceholder').style.display = 'flex';
  },

  // ── Detener cámara ───────────────────────────────────────────────────────
  async detener() {
    if (this.scanner) {
      try { if (this.activo) await this.scanner.stop(); } catch { /* ignorar */ }
      try { this.scanner.clear(); } catch { /* ignorar */ }
      this.scanner = null;
    }
    this.activo = false;
    const el = document.getElementById('qr-reader');
    if (el) el.innerHTML = '';
    document.getElementById('scannerPlaceholder').style.display = 'flex';
    this._updateBtn(false);
  },

  _updateBtn(running) {
    const btn = document.getElementById('btnIniciarScanner');
    if (!btn) return;
    btn.innerHTML = running
      ? '<i data-lucide="square" class="btn-icon"></i> Detener'
      : '<i data-lucide="camera" class="btn-icon"></i> Reiniciar';
    btn.classList.toggle('active', running);
    if (window.lucide) lucide.createIcons();
  },

  // ── Lectura exitosa ──────────────────────────────────────────────────────
  async onScanSuccess(decoded) {
    await this.detener();

    let datos = null;
    try { datos = JSON.parse(decoded); }
    catch {
      App.showToast('Código QR no reconocido', 'error');
      setTimeout(() => this.iniciar(), 1500);
      return;
    }

    let registro = null;
    if (datos.id) registro = await DB.getById('registros', datos.id);

    const nombre    = datos.n || registro?.nombreCompleto || 'Desconocido';
    const curso     = datos.c || registro?.cursoNombre    || '—';
    const tutor     = datos.t || registro?.tutorNombre    || '—';
    const edad      = datos.e || registro?.edad           || '';
    const sexo      = datos.s || registro?.sexo           || 'M';
    const entregado = registro?.estado === 'entregado';

    // Guardar contexto del escaneo para usarlo en el listener (sin necesidad de strings en onclick)
    this._pendienteId     = datos.id || null;
    this._pendienteNombre = nombre;

    const fallback = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='35' r='25' fill='%23C8952C'/%3E%3Cellipse cx='50' cy='80' rx='35' ry='25' fill='%23002672'/%3E%3C/svg%3E`;
    const fotoSrc  = registro?.foto || fallback;

    const resultadoEl = document.getElementById('scannerResultado');
    resultadoEl.innerHTML = `
      <div class="scan-result ${entregado ? 'scan-warn' : ''}">
        <div class="scan-status-block">
          <div class="scan-status-icon ${entregado ? 'warn' : 'ok'}">
            <i data-lucide="${entregado ? 'alert-triangle' : 'check-circle-2'}"></i>
          </div>
          <div>
            <div class="scan-status-title">${entregado ? 'Ya fue entregado/a' : 'Código válido'}</div>
            <div class="scan-status-sub">${entregado && registro?.fechaEntrega
              ? 'Entregado ' + new Date(registro.fechaEntrega).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false })
              : 'Confirma la entrega antes de dar salida al niño'
            }</div>
          </div>
        </div>

        <div class="scan-child-block">
          <img class="scan-photo" id="scanFoto" src="${fotoSrc}" alt="Foto">
          <div>
            <div class="scan-name">${nombre}</div>
            <div class="scan-curso">${curso}</div>
            <div class="scan-meta">${sexo === 'M' ? 'Niño' : 'Niña'} · ${edad} años</div>
            <div class="scan-meta" style="margin-top:2px;">Tutor: ${tutor}</div>
          </div>
        </div>

        ${!entregado ? `<button class="btn-primary btn-confirm" id="btnConfirmarEntrega">
          <i data-lucide="check" class="btn-icon"></i> Confirmar Entrega
        </button>` : ''}
        <button class="btn-rescan" id="btnNuevoEscaneo">
          Escanear otro código
        </button>
      </div>
    `;

    if (window.lucide) lucide.createIcons();

    // Foto fallback (sin inline onerror para evitar problemas de escaping)
    const fotoImg = document.getElementById('scanFoto');
    if (fotoImg) fotoImg.onerror = () => { fotoImg.src = fallback; };

    // Botón Confirmar — listener directo, sin strings en el HTML
    const btnConfirmar = document.getElementById('btnConfirmarEntrega');
    if (btnConfirmar) {
      btnConfirmar.addEventListener('click', () => {
        console.log('[SCANNER] Botón Confirmar presionado');
        this.confirmarEntrega(this._pendienteId, this._pendienteNombre);
      });
    }

    // Botón Rescan
    const btnRescan = document.getElementById('btnNuevoEscaneo');
    if (btnRescan) {
      btnRescan.addEventListener('click', () => this.nuevoEscaneo());
    }
  },


  // ── Confirmar entrega ──────────────────────────────────────────
  async confirmarEntrega(id, nombre) {
    console.log('[SCANNER] confirmarEntrega llamado. id:', id, 'nombre:', nombre);
    console.log('[SCANNER] window.AsistenciaDinamica:', typeof window.AsistenciaDinamica);
    const hora = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false });

    // ── 1. Asistencia Dinámica PRIMERO — antes de cualquier operación BD ──
    try {
      if (window.AsistenciaDinamica) {
        AsistenciaDinamica.agregarPersona({ nombre: nombre || 'Sin nombre', hora });
      } else {
        console.error('[SCANNER] AsistenciaDinamica NO DEFINIDO en window!');
      }
    } catch (e) { console.error('[AD] error en agregarPersona:', e); }


    // ── 2. Marcar como entregado en BD ────────────────────────────────────
    let registro = null;
    try {
      if (id) {
        await Lista.marcarEntregado(id);
        registro = await DB.getById('registros', id);
        // Actualizar la burbuja con foto/curso si se obtuvieron
        if (registro && window.AsistenciaDinamica) {
          AsistenciaDinamica.actualizarUltima({
            sexo:  registro.sexo        || 'M',
            foto:  registro.foto        || null,
            curso: registro.cursoNombre || ''
          });
        }
      }
    } catch (err) {
      console.warn('[Scanner] marcarEntregado:', err);
      try {
        if (id) {
          const r = await DB.getById('registros', id);
          if (r) { r.estado = 'entregado'; r.fechaEntrega = new Date().toISOString(); await DB.update('registros', r); }
        }
      } catch { /* ignorar */ }
    }

    Sync.emit('entrega:confirmada', { id, nombre });
    this.historialHoy.unshift({ nombre, hora, ts: Date.now() });
    this.renderHistorial();
    App.showToast(`Entrega confirmada: ${nombre}`, 'success');
    this.nuevoEscaneo();
  },


  nuevoEscaneo() {
    document.getElementById('scannerResultado').innerHTML = '';
    document.getElementById('scannerPlaceholder').style.display = 'flex';
    this.iniciar();
  },

  renderHistorial() {
    const c = document.getElementById('historialEntregas');
    if (!c) return;
    if (!this.historialHoy.length) {
      c.innerHTML = '<p class="empty-line">Sin entregas registradas hoy</p>';
      return;
    }
    c.innerHTML = this.historialHoy.map(h => `
      <div class="historial-item">
        <span class="historial-check"><i data-lucide="check-circle-2"></i></span>
        <span class="historial-nombre">${h.nombre}</span>
        <span class="historial-hora">${h.hora}</span>
      </div>
    `).join('');
    if (window.lucide) lucide.createIcons();
  }
};

window.Scanner = Scanner;
