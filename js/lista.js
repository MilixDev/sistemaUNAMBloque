/**
 * lista.js — Módulo Lista de Niños (CRUD)
 * ControlBloque · UNAM
 * Incluye: fotos, horarios de entrada/salida, sync en tiempo real
 */

const Lista = {
  filtros: { curso: '', estado: '', documentacion: '', busqueda: '' },
  todos:   [],
  cursos:  [],
  _syncListenerAdded: false,
  _syncTimer: null,

  async init() {
    this.cursos = await DB.getAll('cursos');
    this.setupFiltros();
    this.setupExportBtn();
    this._setupSyncListener(); // real-time sync
    await this.cargar();
  },

  // ── Sync en tiempo real ─────────────────────────────────────────────────
  _setupSyncListener() {
    if (this._syncListenerAdded) return;
    this._syncListenerAdded = true;

    Sync.on('*', (datos, msg) => {
      // Solo recargamos si la pestaña Niños está visible
      if (App.currentTab !== 'ninos') return;

      clearTimeout(this._syncTimer);
      this._syncTimer = setTimeout(async () => {
        await Lista.cargar();
        Lista._showSyncNotice(msg);
      }, 250); // debounce para rafagas
    });
  },

  _showSyncNotice(msg) {
    const etiquetas = {
      'registro:nuevo':      `Nuevo registro: ${msg.datos?.nombre || ''}`,
      'registro:actualizado': `Registro actualizado: ${msg.datos?.nombre || ''}`,
      'registro:eliminado':  'Registro eliminado',
      'entrega:confirmada':  `Entrega confirmada: ${msg.datos?.nombre || ''}`,
    };
    const texto = etiquetas[msg.tipo] || 'Datos actualizados';
    App.showToast(texto, 'info');
    Lista._pulseSyncDot();
  },

  _pulseSyncDot() {
    const dot = document.getElementById('syncDot');
    if (!dot) return;
    dot.classList.add('syncing');
    setTimeout(() => dot.classList.remove('syncing'), 1800);
  },

  // ── Cargar datos ────────────────────────────────────────────────────────
  async cargar() {
    this.todos  = await DB.getAll('registros');
    this.cursos = await DB.getAll('cursos');
    this.renderFiltrosCursos();
    this.renderLista();
    // Actualizar timestamp de sync
    const ts = document.getElementById('syncTime');
    if (ts) {
      ts.textContent = new Date().toLocaleTimeString('es-MX', {
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
      });
    }
  },

  // ── Filtros ─────────────────────────────────────────────────────────────
  setupFiltros() {
    const busqueda = document.getElementById('lista-busqueda');
    if (busqueda && !busqueda._cb) {
      busqueda._cb = true;
      busqueda.addEventListener('input', e => {
        this.filtros.busqueda = e.target.value.toLowerCase();
        this.renderLista();
      });
    }
    document.querySelectorAll('.chip[data-filtro-tipo="estado"], .chip[data-filtro-tipo="documentacion"]').forEach(chip => {
      if (!chip._cb) {
        chip._cb = true;
        chip.addEventListener('click', () => {
          const tipo = chip.dataset.filtroTipo;
          document.querySelectorAll(`.chip[data-filtro-tipo="${tipo}"]`).forEach(c => c.classList.remove('active'));
          chip.classList.add('active');
          this.filtros[tipo] = chip.dataset.filtro === 'todos' ? '' : chip.dataset.filtro;
          this.renderLista();
        });
      }
    });
  },

  setupExportBtn() {
    const btn = document.getElementById('btnExportarPDF');
    if (btn && !btn._cb) {
      btn._cb = true;
      btn.addEventListener('click', () => Exportar.mostrarDialogo());
    }
  },

  renderFiltrosCursos() {
    const container = document.getElementById('filtro-cursos');
    if (!container) return;
    container.innerHTML = `
      <button class="chip active" data-filtro="todos" data-filtro-tipo="curso">Todos</button>
      ${this.cursos.map(c =>
        `<button class="chip" data-filtro="${c.id}" data-filtro-tipo="curso">${c.nombre}</button>`
      ).join('')}
    `;
    container.querySelectorAll('.chip').forEach(chip => {
      chip.addEventListener('click', () => {
        container.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        this.filtros.curso = chip.dataset.filtro === 'todos' ? '' : chip.dataset.filtro;
        this.renderLista();
      });
    });
  },

  filtrar() {
    const resultado = this.todos.filter(r => {
      const ok_bus = !this.filtros.busqueda || r.nombreCompleto.toLowerCase().includes(this.filtros.busqueda);
      const ok_cur = !this.filtros.curso    || r.cursoId === this.filtros.curso;
      const ok_est = !this.filtros.estado   || r.estado === this.filtros.estado;
      const ok_doc = !this.filtros.documentacion || r.documentacion === this.filtros.documentacion;
      return ok_bus && ok_cur && ok_est && ok_doc;
    });

    // Si se filtra por "entregado", ordenar del más reciente al más antiguo
    if (this.filtros.estado === 'entregado') {
      resultado.sort((a, b) => {
        const ta = a.fechaEntrega ? new Date(a.fechaEntrega).getTime() : 0;
        const tb = b.fechaEntrega ? new Date(b.fechaEntrega).getTime() : 0;
        return tb - ta;  // descendente: más reciente primero
      });
    }

    return resultado;
  },

  // ── Render ──────────────────────────────────────────────────────────────
  renderLista() {
    const container = document.getElementById('listaNinos');
    if (!container) return;
    const filtrados = this.filtrar();

    // KPIs
    const total      = filtrados.length;
    const entregados = filtrados.filter(r => r.estado === 'entregado').length;
    const sinDoc     = filtrados.filter(r => r.documentacion === 'no').length;
    document.getElementById('lista-stat-total').textContent      = total;
    document.getElementById('lista-stat-entregados').textContent  = entregados;
    document.getElementById('lista-stat-pendientes').textContent  = total - entregados;
    document.getElementById('lista-stat-sindoc').textContent      = sinDoc;

    if (!filtrados.length) {
      container.innerHTML = `
        <div class="empty-state">
          <i data-lucide="inbox" class="empty-ico"></i>
          <p>No se encontraron registros con los filtros actuales.</p>
        </div>`;
      if (window.lucide) lucide.createIcons();
      return;
    }

    const fallback = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='35' r='25' fill='%23C8952C'/%3E%3Cellipse cx='50' cy='80' rx='35' ry='25' fill='%23002672'/%3E%3C/svg%3E`;

    container.innerHTML = filtrados.map(r => {
      const entregado = r.estado === 'entregado';
      const conDoc    = r.documentacion === 'si';
      const fotoSrc   = r.foto || 'assets/default-child.png';

      const fmtTime = iso => iso
        ? new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false })
        : null;

      const entrada = fmtTime(r.fechaEntrada);
      const salida  = fmtTime(r.fechaEntrega);

      const fechaReg = new Date(r.fechaRegistro).toLocaleDateString('es-MX', {
        day: '2-digit', month: '2-digit', year: '2-digit'
      });

      const safeName = r.nombreCompleto.replace(/'/g, "\\'");

      return `
        <div class="nino-row">
          <div class="nino-avatar">
            <img src="${fotoSrc}" alt="Foto de ${r.nombreCompleto}"
              onerror="this.src='${fallback}'">
            <div class="nino-avatar-badge">${r.sexo}</div>
          </div>

          <div class="nino-info">
            <div class="nino-nombre">${r.nombreCompleto}</div>
            <div class="nino-curso">${r.cursoNombre}</div>
            <div class="nino-sub">Tutor: ${r.tutorNombre || '—'} &nbsp;·&nbsp; Reg: ${fechaReg}</div>
            <div class="nino-times">
              <span class="time-chip ${entrada ? 'tc-green' : 'tc-gray'}">
                <i data-lucide="log-in"></i>
                ${entrada || 'Sin entrada'}
              </span>
              <span class="time-chip ${salida ? 'tc-blue' : 'tc-gray'}">
                <i data-lucide="log-out"></i>
                ${salida || 'Sin salida'}
              </span>
            </div>
          </div>

          <div class="nino-badges">
            <span class="badge ${entregado ? 'badge-green' : 'badge-amber'}">
              ${entregado ? 'Entregado' : 'En Curso'}
            </span>
            <span class="badge ${conDoc ? 'badge-blue' : 'badge-red'}">
              ${conDoc ? 'Doc. OK' : 'Sin Doc.'}
            </span>
          </div>

          <div class="nino-actions">
            <button class="row-btn" onclick="Lista.verQR('${r.id}')" title="Ver QR">
              <i data-lucide="qr-code"></i>
            </button>
            <button class="row-btn" onclick="Registro.cargarParaEditar('${r.id}')" title="Editar">
              <i data-lucide="pencil"></i>
            </button>
            <button class="row-btn danger"
              onclick="Lista.eliminar('${r.id}', '${safeName}')" title="Eliminar">
              <i data-lucide="trash-2"></i>
            </button>
          </div>
        </div>`;
    }).join('');

    if (window.lucide) lucide.createIcons();
  },

  async verQR(id) {
    const r = await DB.getById('registros', id);
    if (r) Registro.mostrarQR(r);
  },

  // ── Entregado (usado por el escáner) ────────────────────────────────────
  async marcarEntregado(id) {
    const r = await DB.getById('registros', id);
    if (!r) return;
    r.estado       = 'entregado';
    r.fechaEntrega = new Date().toISOString();
    await DB.update('registros', r);
    Sync.emit('entrega:confirmada', { id, nombre: r.nombreCompleto });
    // Solo recargar la lista si el tab Niños está activo (evita crash si no está inicializado)
    if (App.currentTab === 'ninos') {
      try { await this.cargar(); } catch { /* ignorar */ }
    }
  },


  // ── Eliminar ─────────────────────────────────────────────────────────────
  async eliminar(id, nombre) {
    App.showModal(`
      <button class="modal-close"><i data-lucide="x"></i></button>
      <div class="confirm-body">
        <div class="confirm-ico"><i data-lucide="alert-triangle"></i></div>
        <h3>¿Eliminar registro?</h3>
        <p>Se eliminará el registro de <strong>${nombre}</strong>. Esta acción no se puede deshacer.</p>
        <div class="confirm-actions">
          <button class="btn-ghost modal-close">Cancelar</button>
          <button class="btn-danger" id="confirmDelete">Eliminar</button>
        </div>
      </div>
    `);
    document.getElementById('confirmDelete')?.addEventListener('click', async () => {
      await DB.remove('registros', id);
      document.getElementById('modalOverlay').classList.remove('active');
      Sync.emit('registro:eliminado', { id, nombre });
      App.showToast(`Registro de ${nombre} eliminado`, 'success');
      await this.cargar();
    });
  }
};

window.Lista = Lista;
