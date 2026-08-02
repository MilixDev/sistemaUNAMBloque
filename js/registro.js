/**
 * registro.js — Módulo de Nuevo Registro
 * ControlBloque · UNAM
 */

const Registro = {
  cursoFijo:    null,
  cursoLocked:  false,
  editandoId:   null,
  _fotoBase64:  null,
  _guardando:   false,   // ← anti-duplicado

  async init() {
    await this.cargarCursos();
    this.setupForm();
    this.setupFotoCaptura();
    this.setupCursoLock();
    this.setupAutocompletado();
    this.restoreCursoFijo();
  },

  // ── Cursos ──────────────────────────────────────────────
  async cargarCursos() {
    const cursos = await DB.getAll('cursos');
    const select = document.getElementById('reg-curso');
    if (!select) return;
    const val = select.value;
    select.innerHTML = '<option value="">Selecciona un curso</option>';
    cursos.filter(c => c.activo).forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id; opt.textContent = c.nombre;
      select.appendChild(opt);
    });
    if (this.cursoFijo) select.value = this.cursoFijo;
    else if (val)       select.value = val;
  },

  // ── Candado de curso ────────────────────────────────────
  setupCursoLock() {
    const lockBtn = document.getElementById('cursoLockBtn');
    const select  = document.getElementById('reg-curso');
    if (!lockBtn || !select) return;
    lockBtn.addEventListener('click', () => {
      this.cursoLocked = !this.cursoLocked;
      if (this.cursoLocked) {
        this.cursoFijo = select.value;
        localStorage.setItem('cursoFijo', this.cursoFijo);
      } else {
        this.cursoFijo = null;
        localStorage.removeItem('cursoFijo');
      }
      this._applyLockUI(this.cursoLocked);
    });
    select.addEventListener('change', () => {
      if (!this.cursoLocked) this.cursoFijo = select.value;
    });
  },

  _applyLockUI(locked) {
    const lockBtn = document.getElementById('cursoLockBtn');
    const select  = document.getElementById('reg-curso');
    const hint    = document.getElementById('cursoFijoLabel');
    if (!lockBtn) return;
    if (locked) {
      lockBtn.innerHTML = '<i data-lucide="lock"></i>';
      lockBtn.classList.add('locked');
      if (select) select.disabled = true;
      if (hint) hint.style.display = 'flex';
    } else {
      lockBtn.innerHTML = '<i data-lucide="lock-open"></i>';
      lockBtn.classList.remove('locked');
      if (select) select.disabled = false;
      if (hint) hint.style.display = 'none';
    }
    if (window.lucide) lucide.createIcons();
  },

  restoreCursoFijo() {
    const saved = localStorage.getItem('cursoFijo');
    if (!saved) return;
    this.cursoFijo = saved; this.cursoLocked = true;
    const select = document.getElementById('reg-curso');
    if (select) select.value = saved;
    this._applyLockUI(true);
  },

  // ── Autocompletado ──────────────────────────────────────
  setupAutocompletado() {
    const input = document.getElementById('reg-nombres');
    const lista = document.getElementById('sugerenciasNombres');
    if (!input) return;
    let timer;
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const q = input.value.trim();
        if (q.length < 2) { lista.style.display = 'none'; return; }
        const res = await DB.buscarNinos(q);
        if (!res.length) { lista.style.display = 'none'; return; }
        // Guardar referencia completa al registro para poder acceder a la foto
        const resFull = res.slice(0, 5);
        lista.innerHTML = resFull.map((r, i) => `
          <div class="sugerencia-item"
            data-idx="${i}"
            data-nombres="${r.nombres}"
            data-apellidos="${r.apellidos}"
            data-edad="${r.edad}"
            data-sexo="${r.sexo}"
            data-tutor="${r.tutorNombre || ''}"
            data-emergencia="${r.numeroEmergencia}">
            ${r.foto ? `<img src="${r.foto}" class="sug-avatar" alt="">` : `<span class="sug-avatar-placeholder">${(r.nombres[0]||'').toUpperCase()}</span>`}
            <div>
              <strong>${r.nombreCompleto}</strong>
              <small>${r.edad} años · ${r.sexo === 'M' ? 'Niño' : 'Niña'}</small>
            </div>
          </div>`).join('');
        lista.style.display = 'block';
        lista.querySelectorAll('.sugerencia-item').forEach(item => {
          item.addEventListener('click', () => {
            const idx  = parseInt(item.dataset.idx);
            const foto = resFull[idx]?.foto || null;
            this._rellenarDatos(item.dataset, foto);
            lista.style.display = 'none';
          });
        });
      }, 280);
    });
    document.addEventListener('click', e => {
      if (!input.contains(e.target)) lista.style.display = 'none';
    });
  },

  _rellenarDatos(d, foto = null) {
    document.getElementById('reg-nombres').value    = d.nombres;
    document.getElementById('reg-apellidos').value  = d.apellidos;
    document.getElementById('reg-edad').value       = d.edad;
    document.getElementById('reg-tutor').value      = d.tutor || '';
    document.getElementById('reg-emergencia').value = d.emergencia;
    document.querySelectorAll('.sexo-option').forEach(b =>
      b.classList.toggle('active', b.dataset.value === d.sexo));
    document.getElementById('reg-sexo').value = d.sexo;

    // ── Restaurar foto si el niño ya tenía una ────────────────────────────
    if (foto) {
      this._fotoBase64 = foto;
      this._mostrarFotoPreview(foto);
    } else {
      // Dejar la foto actual intacta (usuario puede haber tomado una nueva)
    }

    App.showToast('Datos pre-llenados — cambia el curso si es necesario', 'info');
  },

  // ── Foto ─────────────────────────────────────────────────────────────────
  _cameraStream: null,

  setupFotoCaptura() {
    // Solo registrar el cambio del input nativo (no se puede con onclick)
    const fi = document.getElementById('reg-foto');
    if (fi && !fi._cbFile) {
      fi._cbFile = true;
      fi.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const b64 = await this._resizeImage(file, 420, 0.78);
        if (!b64) return;
        this._fotoBase64 = b64;
        this._mostrarFotoPreview(b64);
        App.showToast('Foto capturada ✓', 'success');
        fi.value = '';
      });
    }
  },

  quitarFoto() {
    this._fotoBase64 = null;
    const img = document.getElementById('photoPreviewImg');
    if (img) { img.src = 'assets/default-child.png'; img.style.opacity = '0.35'; }
    document.getElementById('btnQuitarFoto')?.setAttribute('hidden', '');
    const b = document.getElementById('btnTomarFoto');
    if (b) b.innerHTML = '<i data-lucide="camera" class="btn-icon"></i> Tomar Foto';
    if (window.lucide) lucide.createIcons();
  },

  async abrirCamara() {
    // Verificar que getUserMedia esté disponible (requiere HTTPS)
    if (!navigator.mediaDevices?.getUserMedia) {
      // Fallback directo: input con capture abre la cámara en el celular
      document.getElementById('reg-foto')?.click();
      return;
    }

    try {
      this._cameraStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' }, // trasera si hay, si no la que esté
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });
      const video = document.getElementById('camFotoVideo');
      if (video) { video.srcObject = this._cameraStream; await video.play(); }
      const overlay = document.getElementById('camFotoOverlay');
      if (overlay) overlay.style.display = 'flex';
      if (window.lucide) lucide.createIcons();
    } catch (e) {
      console.warn('[Foto] getUserMedia falló, usando input nativo:', e.message);
      // Fallback automático sin mostrar error al usuario
      document.getElementById('reg-foto')?.click();
    }
  },

  _mostrarFotoPreview(b64) {
    const img = document.getElementById('photoPreviewImg');
    if (img) { img.src = b64; img.style.opacity = '1'; }
    document.getElementById('btnQuitarFoto')?.removeAttribute('hidden');
    const b = document.getElementById('btnTomarFoto');
    if (b) { b.innerHTML = '<i data-lucide="camera" class="btn-icon"></i> Cambiar Foto'; }
    if (window.lucide) lucide.createIcons();
  },

  capturarFoto() {
    const video  = document.getElementById('camFotoVideo');
    const canvas = document.getElementById('camFotoCanvas');
    if (!video || !canvas) return;
    const W = video.videoWidth || 640, H = video.videoHeight || 480;
    const scale   = Math.min(420 / W, 420 / H, 1);
    canvas.width  = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    this._fotoBase64 = canvas.toDataURL('image/jpeg', 0.78);
    this._mostrarFotoPreview(this._fotoBase64);
    this.cerrarCamara();
    App.showToast('Foto capturada ✓', 'success');
  },

  cerrarCamara() {
    if (this._cameraStream) {
      this._cameraStream.getTracks().forEach(t => t.stop());
      this._cameraStream = null;
    }
    const video = document.getElementById('camFotoVideo');
    if (video) video.srcObject = null;
    const overlay = document.getElementById('camFotoOverlay');
    if (overlay) overlay.style.display = 'none';
  },

  _resizeImage(file, maxPx, quality) {
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const ratio = Math.min(maxPx / img.width, maxPx / img.height, 1);
        const c = document.createElement('canvas');
        c.width  = Math.round(img.width  * ratio);
        c.height = Math.round(img.height * ratio);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  },

  // ── Form setup ──────────────────────────────────────────
  setupForm() {
    document.querySelectorAll('.sexo-option').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.sexo-option').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('reg-sexo').value = btn.dataset.value;
      });
    });
    document.querySelectorAll('.doc-option').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.doc-option').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('reg-documentacion').value = btn.dataset.value;
      });
    });
    document.getElementById('formRegistro').addEventListener('submit', async e => {
      e.preventDefault();
      if (this._guardando) return;   // ← bloquear doble envío
      await this.guardarRegistro();
    });
    document.getElementById('btnLimpiar').addEventListener('click', () => this.limpiarForm());
  },

  // ── Guardar ─────────────────────────────────────────────
  async guardarRegistro() {
    if (this._guardando) return;   // ← doble-seguro
    this._guardando = true;

    // Deshabilitar botón visualmente para feedback inmediato
    const submitBtn = document.getElementById('reg-submitBtn');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<i data-lucide="loader-circle" class="btn-icon spin-icon"></i> Guardando…`;
      if (window.lucide) lucide.createIcons();
    }

    try {
      const cursoId          = document.getElementById('reg-curso').value;
      const nombres          = document.getElementById('reg-nombres').value.trim();
      const apellidos        = document.getElementById('reg-apellidos').value.trim();
      const tutorNombre      = document.getElementById('reg-tutor').value.trim();
      const edad             = parseInt(document.getElementById('reg-edad').value);
      const sexo             = document.getElementById('reg-sexo').value;
      const numeroEmergencia = document.getElementById('reg-emergencia').value.trim();
      const documentacion    = document.getElementById('reg-documentacion').value;

      if (!cursoId || !nombres || !apellidos || !tutorNombre || !edad || !sexo || !numeroEmergencia || !documentacion) {
        App.showToast('Completa todos los campos requeridos', 'error');
        return;
      }

      const cursos         = await DB.getAll('cursos');
      const curso          = cursos.find(c => c.id === cursoId);
      const id             = this.editandoId || DB.generateId();
      const nombreCompleto = `${nombres} ${apellidos}`;

      const registro = {
        id, cursoId,
        cursoNombre: curso?.nombre || '',
        nombres, apellidos, nombreCompleto,
        tutorNombre, edad, sexo, numeroEmergencia, documentacion,
        foto:          this._fotoBase64 || null,
        estado:        'pendiente',
        fechaRegistro: new Date().toISOString(),
        fechaEntrada:  new Date().toISOString(),
        fechaEntrega:  null
      };

      if (this.editandoId) {
        const prev = await DB.getById('registros', this.editandoId);
        registro.estado        = prev?.estado        || 'pendiente';
        registro.fechaRegistro = prev?.fechaRegistro || registro.fechaRegistro;
        registro.fechaEntrada  = prev?.fechaEntrada  || null;
        registro.fechaEntrega  = prev?.fechaEntrega  || null;
        await DB.update('registros', registro);
        App.showToast(`Registro de ${nombreCompleto} actualizado`, 'success');
        Sync.emit('registro:actualizado', { id, nombre: nombreCompleto });
        this.editandoId = null;
        this._resetSubmitBtn();
      } else {
        await DB.add('registros', registro);
        App.showToast(`${nombreCompleto} registrado correctamente`, 'success');
        Sync.emit('registro:nuevo', { id, nombre: nombreCompleto, curso: registro.cursoNombre });
        this.mostrarQR(registro);
        this.limpiarForm(false);
      }
    } catch (err) {
      console.error('Error al guardar:', err);
      App.showToast('Error al guardar el registro', 'error');
    } finally {
      // Siempre liberar el lock y restaurar el botón
      this._guardando = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        // Restaurar el texto correcto del botón según modo
        if (this.editandoId) {
          submitBtn.innerHTML = '<i data-lucide="save" class="btn-icon"></i> Guardar Cambios';
        } else {
          this._resetSubmitBtn();
        }
        if (window.lucide) lucide.createIcons();
      }
    }
  },

  _resetSubmitBtn() {
    const btn = document.getElementById('reg-submitBtn');
    if (btn) {
      btn.innerHTML = '<i data-lucide="check" class="btn-icon"></i> Registrar Niño';
      if (window.lucide) lucide.createIcons();
    }
  },

  limpiarForm(limpiarCurso = true) {
    ['reg-nombres','reg-apellidos','reg-tutor','reg-emergencia'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    document.getElementById('reg-edad').value = '';
    document.querySelectorAll('.sexo-option, .doc-option').forEach(b => b.classList.remove('active'));
    document.getElementById('reg-sexo').value          = '';
    document.getElementById('reg-documentacion').value = '';

    // Foto
    this.cerrarCamara();
    this._fotoBase64 = null;
    const photoImg = document.getElementById('photoPreviewImg');
    if (photoImg) { photoImg.src = 'assets/default-child.png'; photoImg.style.opacity = '0.35'; }
    document.getElementById('btnQuitarFoto')?.setAttribute('hidden', '');
    const btnFoto = document.getElementById('btnTomarFoto');
    if (btnFoto) { btnFoto.innerHTML = '<i data-lucide="camera" class="btn-icon"></i> Tomar Foto'; }

    if (limpiarCurso && !this.cursoLocked) {
      document.getElementById('reg-curso').value = '';
    }
    this.editandoId = null;
    this._resetSubmitBtn();
    document.getElementById('reg-nombres')?.focus();
  },

  async cargarParaEditar(id) {
    const r = await DB.getById('registros', id);
    if (!r) return;
    this.editandoId = id;

    const select = document.getElementById('reg-curso');
    select.disabled = false;
    select.value = r.cursoId;

    document.getElementById('reg-nombres').value      = r.nombres;
    document.getElementById('reg-apellidos').value    = r.apellidos;
    document.getElementById('reg-tutor').value        = r.tutorNombre || '';
    document.getElementById('reg-edad').value         = r.edad;
    document.getElementById('reg-emergencia').value   = r.numeroEmergencia;
    document.getElementById('reg-sexo').value         = r.sexo;
    document.getElementById('reg-documentacion').value = r.documentacion;

    document.querySelectorAll('.sexo-option').forEach(b =>
      b.classList.toggle('active', b.dataset.value === r.sexo));
    document.querySelectorAll('.doc-option').forEach(b =>
      b.classList.toggle('active', b.dataset.value === r.documentacion));

    // Restaurar foto
    this._fotoBase64 = r.foto || null;
    const photoImg = document.getElementById('photoPreviewImg');
    if (photoImg) {
      photoImg.src     = r.foto || 'assets/default-child.png';
      photoImg.style.opacity = r.foto ? '1' : '0.35';
    }
    const btnQuitar = document.getElementById('btnQuitarFoto');
    if (btnQuitar) {
      r.foto ? btnQuitar.removeAttribute('hidden') : btnQuitar.setAttribute('hidden', '');
    }

    const btn = document.getElementById('reg-submitBtn');
    if (btn) {
      btn.innerHTML = '<i data-lucide="save" class="btn-icon"></i> Guardar Cambios';
      if (window.lucide) lucide.createIcons();
    }
    App.navigateTo('registro');
    document.getElementById('formRegistro').scrollIntoView({ behavior: 'smooth' });
  },

  // ── QR Pass ─────────────────────────────────────────────
  mostrarQR(registro) {
    const payload = JSON.stringify({
      id:  registro.id,
      n:   registro.nombreCompleto,
      c:   registro.cursoNombre,
      t:   registro.tutorNombre,
      e:   registro.edad,
      s:   registro.sexo,
      f:   registro.fechaRegistro.split('T')[0],
      em:  registro.numeroEmergencia
    });

    const fecha  = new Date(registro.fechaRegistro).toLocaleDateString('es-MX', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
    const folio    = registro.id.slice(-8).toUpperCase();
    const fotoSrc  = registro.foto || 'assets/default-child.png';
    const fallback = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='35' r='25' fill='%23C8952C'/%3E%3Cellipse cx='50' cy='80' rx='35' ry='25' fill='%23002672'/%3E%3C/svg%3E`;

    App.showModal(`
      <button class="modal-close" aria-label="Cerrar"><i data-lucide="x"></i></button>

      <div class="qr-wrapper">
        <div class="qr-pass" id="qrCard">

          <!-- Cabecera -->
          <div class="qr-pass-head">
            <div class="qr-pass-head-circles"></div>
            <img src="logo.png" alt="Logo" class="qr-pass-logo"
              onerror="this.style.display='none'">
            <div class="qr-pass-brand">
              <span class="qr-pass-brand-title">Control de Acceso</span>
              <span class="qr-pass-brand-unam">U · N · A · M</span>
            </div>
            <div class="qr-pass-folio">#${folio}</div>
          </div>

          <div class="qr-pass-stripe"></div>

          <!-- Cuerpo -->
          <div class="qr-pass-body">
            <div class="qr-pass-avatar-wrap">
              <div class="qr-pass-avatar-frame">
                <img src="${fotoSrc}" alt="Foto" class="qr-pass-photo"
                  onerror="this.src='${fallback}'">
              </div>
              <div class="qr-pass-sex-badge">${registro.sexo}</div>
            </div>

            <h3 class="qr-pass-name">${registro.nombreCompleto}</h3>

            <div class="qr-pass-course-pill">
              <i data-lucide="book-open" style="width:11px;height:11px;"></i>
              ${registro.cursoNombre}
            </div>

            <div class="qr-pass-grid">
              <div class="qr-pass-cell">
                <span class="qr-cell-label">Edad</span>
                <span class="qr-cell-val">${registro.edad} años</span>
              </div>
              <div class="qr-pass-cell-divider"></div>
              <div class="qr-pass-cell">
                <span class="qr-cell-label">Tutor</span>
                <span class="qr-cell-val">${registro.tutorNombre}</span>
              </div>
              <div class="qr-pass-cell-divider"></div>
              <div class="qr-pass-cell">
                <span class="qr-cell-label">Contacto</span>
                <span class="qr-cell-val">${registro.numeroEmergencia}</span>
              </div>
            </div>

            <div class="qr-pass-code-section">
              <p class="qr-pass-code-label">Código de Acceso</p>
              <div class="qr-pass-code-box" id="qrContainer"></div>
            </div>
          </div>

          <div class="qr-pass-foot">
            <i data-lucide="shield-check" style="width:13px;height:13px;flex-shrink:0;"></i>
            <span>Presenta al recoger a tu hijo/a &nbsp;·&nbsp; ${fecha}</span>
          </div>
        </div>

        <div class="qr-btns">
          <button class="btn-gold" onclick="Registro.imprimirQR()">
            <i data-lucide="printer" class="btn-icon"></i> Imprimir
          </button>
          <button class="btn-outline" onclick="Registro.compartirQR()">
            <i data-lucide="share-2" class="btn-icon"></i> Compartir
          </button>
        </div>
      </div>
    `);

    this._generarQR(payload);
    this._registroQR = registro;
  },

  _generarQR(data) {
    const intentar = (n) => {
      const container = document.getElementById('qrContainer');
      if (!container) {
        if (n > 0) setTimeout(() => intentar(n - 1), 180);
        return;
      }
      if (typeof qrcode === 'function') {
        try {
          const qr = qrcode(0, 'M');
          qr.addData(data);
          qr.make();
          container.innerHTML = qr.createSvgTag(5, 4);
          const path = container.querySelector('path');
          if (path) { path.setAttribute('fill', '#002672'); path.setAttribute('stroke', 'none'); }
          const svg = container.querySelector('svg');
          if (svg) { svg.style.display = 'block'; svg.style.maxWidth = '100%'; }
          return;
        } catch (e) { console.error('qrcode-generator:', e); }
      }
      if (window.QRCode?.toCanvas) {
        const c = document.createElement('canvas');
        container.appendChild(c);
        QRCode.toCanvas(c, data, { width: 200, margin: 2, color: { dark: '#002672', light: '#FFFFFF' } }, err => {
          if (err) console.error(err);
        });
        return;
      }
      if (n > 0) setTimeout(() => intentar(n - 1), 200);
      else container.innerHTML = `<p style="font-size:11px;color:#B91C1C;text-align:center;padding:8px;">No se pudo generar el QR.<br>Verifica tu conexión.</p>`;
    };
    setTimeout(() => intentar(10), 250);
  },

  imprimirQR() { window.print(); },

  async compartirQR() {
    if (!this._registroQR) return;
    const r = this._registroQR;
    const texto = [
      'PASE DE ACCESO — Sistema de Control de Acceso · UNAM',
      `Alumno/a: ${r.nombreCompleto}`,
      `Curso:    ${r.cursoNombre}`,
      `Tutor:    ${r.tutorNombre}`,
      `Contacto: ${r.numeroEmergencia}`,
      '',
      'Presenta el código QR al recoger a tu hijo/a.'
    ].join('\n');

    if (navigator.share) {
      try { await navigator.share({ title: 'Pase de Acceso', text: texto }); }
      catch { /* cancelado */ }
    } else {
      await navigator.clipboard?.writeText(texto);
      App.showToast('Información copiada al portapapeles', 'info');
    }
  }
};

window.Registro = Registro;
