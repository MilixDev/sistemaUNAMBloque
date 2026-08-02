/**
 * exportar.js — Generación de PDF por curso
 * ControlBloque
 * Requiere: jsPDF + jspdf-autotable (cargados vía CDN)
 */

const Exportar = {

  async mostrarDialogo() {
    const cursos = await DB.getAll('cursos');

    App.showModal(`
      <button class="modal-close"><i data-lucide="x"></i></button>
      <div class="export-header">
        <i data-lucide="file-down" style="width:20px;height:20px;color:#002672;"></i>
        <div>
          <div class="export-title">Exportar PDF</div>
          <div class="export-sub">Reporte imprimible con registros del curso</div>
        </div>
      </div>

      <div class="form-group" style="margin-top:18px;">
        <label class="form-label">Curso</label>
        <select class="form-input" id="exportCursoSel">
          <option value="todos">Todos los cursos</option>
          ${cursos.map(c => `<option value="${c.id}">${c.nombre}</option>`).join('')}
        </select>
      </div>

      <div class="form-group">
        <label class="form-label">Estado</label>
        <select class="form-input" id="exportEstadoSel">
          <option value="todos">Todos</option>
          <option value="pendiente">En Curso</option>
          <option value="entregado">Entregados</option>
        </select>
      </div>

      <div class="export-options">
        <label class="check-row">
          <input type="checkbox" id="expIncluirFotos"> Incluir fotos de niños
        </label>
        <label class="check-row">
          <input type="checkbox" id="expIncluirTiempos" checked> Incluir horarios de entrada/salida
        </label>
      </div>

      <button class="btn-primary" style="width:100%;margin-top:16px;" id="btnGenerarPDF">
        <i data-lucide="download" class="btn-icon"></i>
        Generar y Descargar PDF
      </button>
    `);

    if (window.lucide) lucide.createIcons();

    document.getElementById('btnGenerarPDF')?.addEventListener('click', async () => {
      const cursoId   = document.getElementById('exportCursoSel').value;
      const estado    = document.getElementById('exportEstadoSel').value;
      const conFotos  = document.getElementById('expIncluirFotos').checked;
      const conTiempos = document.getElementById('expIncluirTiempos').checked;
      document.getElementById('modalOverlay').classList.remove('active');
      await this.generarPDF(cursoId, estado, { conFotos, conTiempos });
    });
  },

  // ─────────────────────────────────────────────────────────────
  async generarPDF(cursoId, estadoFiltro, opts = {}) {
    if (!window.jspdf) {
      App.showToast('Librería PDF no cargada — revisa tu conexión', 'error');
      return;
    }

    App.showToast('Generando PDF…', 'info');

    try {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const W   = 297; // A4 landscape width

      const cursos   = await DB.getAll('cursos');
      let registros  = await DB.getAll('registros');

      // Filtrar por curso
      let cursoNombre = 'Todos los Cursos';
      if (cursoId !== 'todos') {
        const c = cursos.find(c => c.id === cursoId);
        cursoNombre = c?.nombre || 'Curso';
        registros = registros.filter(r => r.cursoId === cursoId);
      }

      // Filtrar por estado
      if (estadoFiltro !== 'todos') {
        registros = registros.filter(r => r.estado === estadoFiltro);
      }

      const ahora = new Date().toLocaleString('es-MX', {
        year: 'numeric', month: 'long', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });

      // ── Cabecera azul ──────────────────────────────────────────
      doc.setFillColor(0, 38, 114);
      doc.rect(0, 0, W, 38, 'F');

      // Franja dorada
      doc.setFillColor(200, 149, 44);
      doc.rect(0, 38, W, 2.5, 'F');

      // Título
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(19);
      doc.text('REPORTE DE ASISTENCIA', W / 2, 14, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(12);
      doc.text(cursoNombre, W / 2, 23, { align: 'center' });

      doc.setFontSize(8.5);
      doc.setTextColor(170, 200, 245);
      doc.text(`Generado: ${ahora}`, W / 2, 31, { align: 'center' });

      // ── Barra de resumen ───────────────────────────────────────
      const total      = registros.length;
      const entregados = registros.filter(r => r.estado === 'entregado').length;
      const pendientes = total - entregados;
      const conDoc     = registros.filter(r => r.documentacion === 'si').length;
      const conEntrada = registros.filter(r => r.fechaEntrada).length;

      doc.setFillColor(240, 244, 252);
      doc.rect(10, 45, W - 20, 16, 'F');
      doc.setDrawColor(200, 210, 240);
      doc.rect(10, 45, W - 20, 16, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(0, 38, 114);

      const statY = 55.5;
      const stats = [
        [`Total: ${total}`, 22],
        [`Entregados: ${entregados}`, 65],
        [`En Curso: ${pendientes}`, 118],
        [`Con Doc.: ${conDoc}`, 170],
        [`Con Entrada: ${conEntrada}`, 225],
      ];
      stats.forEach(([txt, x]) => doc.text(txt, x, statY));

      // ── Tabla ─────────────────────────────────────────────────
      const fmtTime = iso => iso
        ? new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false })
        : '—';
      const fmtDate = iso => iso
        ? new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: '2-digit' })
        : '—';

      // Columnas base
      let head  = [['#', 'Nombre Completo', 'Tutor / Responsable', 'Edad', 'Sexo', 'Doc.', 'Estado']];
      let colStyles = {
        0: { cellWidth: 10,  halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 62 },
        2: { cellWidth: 58 },
        3: { cellWidth: 16,  halign: 'center' },
        4: { cellWidth: 14,  halign: 'center' },
        5: { cellWidth: 14,  halign: 'center' },
        6: { cellWidth: 26,  halign: 'center' },
      };

      if (opts.conTiempos) {
        head[0].push('Entrada', 'Salida');
        colStyles[7] = { cellWidth: 28, halign: 'center' };
        colStyles[8] = { cellWidth: 28, halign: 'center' };
      }

      const body = registros.map((r, i) => {
        const row = [
          i + 1,
          r.nombreCompleto,
          r.tutorNombre || '—',
          `${r.edad} años`,
          r.sexo === 'M' ? 'Niño' : 'Niña',
          r.documentacion === 'si' ? 'Sí' : 'No',
          r.estado === 'entregado' ? 'Entregado' : 'En Curso',
        ];
        if (opts.conTiempos) {
          const entradaStr = r.fechaEntrada
            ? `${fmtDate(r.fechaEntrada)}\n${fmtTime(r.fechaEntrada)}`
            : '—';
          const salidaStr = r.fechaEntrega
            ? `${fmtDate(r.fechaEntrega)}\n${fmtTime(r.fechaEntrega)}`
            : '—';
          row.push(entradaStr, salidaStr);
        }
        return row;
      });

      // Manejar fotos (una por página separada o thumbnails)
      const startY = 66;

      doc.autoTable({
        startY,
        head,
        body,
        theme: 'striped',
        headStyles: {
          fillColor: [0, 38, 114],
          textColor: [255, 255, 255],
          fontSize: 9,
          fontStyle: 'bold',
          cellPadding: { top: 5, right: 4, bottom: 5, left: 4 },
          halign: 'center'
        },
        bodyStyles: {
          fontSize: 8.5,
          cellPadding: { top: 4, right: 3, bottom: 4, left: 3 },
          textColor: [25, 35, 60],
          valign: 'middle'
        },
        alternateRowStyles: { fillColor: [247, 250, 255] },
        columnStyles: colStyles,
        didParseCell: (data) => {
          if (data.section !== 'body') return;
          const idx = data.column.index;
          const raw = String(data.cell.raw);

          // Estado
          if (idx === 6) {
            if (raw === 'Entregado') {
              data.cell.styles.textColor = [13, 110, 60];
              data.cell.styles.fontStyle = 'bold';
            } else {
              data.cell.styles.textColor = [170, 75, 5];
            }
          }
          // Documentación
          if (idx === 5) {
            if (raw === 'No') data.cell.styles.textColor = [180, 20, 20];
            else data.cell.styles.textColor = [13, 110, 60];
          }
        },
        // Dibujar foto en filas si se incluyeron
        didDrawCell: opts.conFotos ? (data) => {
          if (data.section === 'body' && data.column.index === 1) {
            const r = registros[data.row.index];
            if (r?.foto) {
              try {
                const x = data.cell.x - 0.5;
                const y = data.cell.y + 0.5;
                const h = data.cell.height - 1;
                // Mini thumbnail to the left of the name
                doc.addImage(r.foto, 'JPEG', x, y, h, h);
              } catch { /* ignorar si falla */ }
            }
          }
        } : undefined,
        margin: { left: 10, right: 10 }
      });

      // ── Footer en cada página ──────────────────────────────────
      const pages = doc.internal.getNumberOfPages();
      for (let p = 1; p <= pages; p++) {
        doc.setPage(p);
        const ph = doc.internal.pageSize.height;
        doc.setFillColor(0, 38, 114);
        doc.rect(0, ph - 10, W, 10, 'F');
        doc.setTextColor(160, 190, 235);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.text('Sistema de Control de Acceso · UNAM', 12, ph - 3.5);
        doc.text(`Página ${p} / ${pages}`, W - 12, ph - 3.5, { align: 'right' });
      }

      // ── Guardar ────────────────────────────────────────────────
      const safe = cursoNombre
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9\s]/g, '')
        .replace(/\s+/g, '_')
        .substring(0, 30)
        .toLowerCase();
      const fecha = new Date().toISOString().split('T')[0];
      doc.save(`reporte_${safe}_${fecha}.pdf`);

      App.showToast(`PDF listo — ${total} registro(s)`, 'success');

    } catch (err) {
      console.error('PDF generation error:', err);
      App.showToast('Error al generar el PDF', 'error');
    }
  }
};

window.Exportar = Exportar;
