/**
 * config.js — Módulo Configuración de Cursos
 * ControlBloque
 */

const Config = {
  async init() {
    await this.renderCursos();
    this.setupForm();
  },

  async renderCursos() {
    const cursos = await DB.getAll('cursos');
    const container = document.getElementById('listaCursos');
    if (!container) return;

    if (!cursos.length) {
      container.innerHTML = '<p class="empty-line">No hay cursos registrados.</p>';
      return;
    }

    container.innerHTML = cursos.map(c => `
      <div class="curso-row-item ${!c.activo ? 'inactive' : ''}">
        <div class="curso-row-info">
          <span class="status-dot ${c.activo ? 'on' : 'off'}"></span>
          <span class="curso-name" title="${c.nombre}">${c.nombre}</span>
        </div>
        <div class="curso-row-actions">
          <button class="row-btn"
            onclick="Config.toggleActivo('${c.id}', ${c.activo})"
            title="${c.activo ? 'Desactivar' : 'Activar'}">
            <i data-lucide="${c.activo ? 'toggle-right' : 'toggle-left'}"></i>
          </button>
          <button class="row-btn danger"
            onclick="Config.eliminarCurso('${c.id}', '${c.nombre.replace(/'/g, "\\'")}')"
            title="Eliminar">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </div>
    `).join('');

    if (window.lucide) lucide.createIcons();
  },

  setupForm() {
    const form = document.getElementById('formNuevoCurso');
    if (!form || form._cb) return;
    form._cb = true;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      await this.agregarCurso();
    });
  },

  async agregarCurso() {
    const input  = document.getElementById('nuevoCursoNombre');
    const nombre = input?.value.trim();
    if (!nombre) { App.showToast('Escribe el nombre del curso', 'error'); return; }

    const cursos = await DB.getAll('cursos');
    if (cursos.find(c => c.nombre.toLowerCase() === nombre.toLowerCase())) {
      App.showToast('Ya existe un curso con ese nombre', 'error');
      return;
    }

    await DB.add('cursos', {
      id: DB.generateId(),
      nombre,
      activo: true,
      fechaCreacion: new Date().toISOString()
    });

    App.showToast(`Curso "${nombre}" agregado`, 'success');
    input.value = '';
    await this.renderCursos();
    await Registro.cargarCursos();
  },

  async toggleActivo(id, activo) {
    const curso = await DB.getById('cursos', id);
    if (!curso) return;
    curso.activo = !activo;
    await DB.update('cursos', curso);
    App.showToast(`Curso ${curso.activo ? 'activado' : 'desactivado'}`, 'info');
    await this.renderCursos();
    await Registro.cargarCursos();
  },

  async eliminarCurso(id, nombre) {
    const registros = await DB.getAll('registros');
    if (registros.some(r => r.cursoId === id)) {
      App.showToast('No puedes eliminar un curso con niños registrados', 'error');
      return;
    }

    App.showModal(`
      <button class="modal-close"><i data-lucide="x"></i></button>
      <div class="confirm-body">
        <div class="confirm-ico"><i data-lucide="alert-triangle"></i></div>
        <h3>¿Eliminar curso?</h3>
        <p>Se eliminará el curso <strong>${nombre}</strong>. Esta acción no se puede deshacer.</p>
        <div class="confirm-actions">
          <button class="btn-ghost modal-close">Cancelar</button>
          <button class="btn-danger" id="confirmDeleteCurso">Eliminar</button>
        </div>
      </div>
    `);

    document.getElementById('confirmDeleteCurso')?.addEventListener('click', async () => {
      await DB.remove('cursos', id);
      App.showToast(`Curso "${nombre}" eliminado`, 'success');
      document.getElementById('modalOverlay').classList.remove('active');
      await this.renderCursos();
      await Registro.cargarCursos();
    });
  }
};

window.Config = Config;
