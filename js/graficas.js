/**
 * graficas.js — Módulo Gráficas y Estadísticas
 * ControlBloque - Sistema de Control de Acceso
 */

const Graficas = {
  charts: {},

  async init() {
    if (!window.Chart) return;
    const registros = await DB.getAll('registros');
    const cursos = await DB.getAll('cursos');
    this.renderEstadisticasRapidas(registros);
    this.renderGraficaCursos(registros, cursos);
    this.renderGraficaEstado(registros);
    this.renderGraficaSexo(registros);
    this.renderGraficaDocumentacion(registros, cursos);
  },

  destroyChart(key) {
    if (this.charts[key]) {
      this.charts[key].destroy();
      this.charts[key] = null;
    }
  },

  coloresUNAM(n) {
    const base = ['#002672','#C8952C','#1a4db5','#DBA83D','#0D3580','#a07020','#2d5fcc','#d4962e'];
    return Array.from({ length: n }, (_, i) => base[i % base.length]);
  },

  renderEstadisticasRapidas(registros) {
    const total = registros.length;
    const entregados = registros.filter(r => r.estado === 'entregado').length;
    const pendientes = total - entregados;
    const conDoc = registros.filter(r => r.documentacion === 'si').length;
    const sinDoc = total - conDoc;

    document.getElementById('graf-total').textContent = total;
    document.getElementById('graf-entregados').textContent = entregados;
    document.getElementById('graf-pendientes').textContent = pendientes;
    document.getElementById('graf-sindoc').textContent = sinDoc;

    const pctEntregados = total > 0 ? Math.round((entregados / total) * 100) : 0;
    document.getElementById('graf-pct-entregados').textContent = `${pctEntregados}%`;
    document.getElementById('graf-pct-doc').textContent =
      total > 0 ? `${Math.round((conDoc / total) * 100)}%` : '0%';
  },

  renderGraficaCursos(registros, cursos) {
    this.destroyChart('cursos');
    const ctx = document.getElementById('chartCursos')?.getContext('2d');
    if (!ctx) return;

    const conteo = {};
    cursos.forEach(c => { conteo[c.id] = { nombre: c.nombre, count: 0 }; });
    registros.forEach(r => {
      if (conteo[r.cursoId]) conteo[r.cursoId].count++;
    });

    const labels = Object.values(conteo).filter(c => c.count > 0).map(c =>
      c.nombre.length > 20 ? c.nombre.substring(0, 20) + '…' : c.nombre
    );
    const data = Object.values(conteo).filter(c => c.count > 0).map(c => c.count);

    this.charts['cursos'] = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Niños registrados',
          data,
          backgroundColor: this.coloresUNAM(data.length),
          borderRadius: 8,
          borderSkipped: false
        }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: false },
          title: { display: false }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { stepSize: 1, color: '#6B7280' },
            grid: { color: 'rgba(0,38,114,0.08)' }
          },
          x: {
            ticks: { color: '#374151', font: { family: 'Inter', size: 11 } },
            grid: { display: false }
          }
        }
      }
    });
  },

  renderGraficaEstado(registros) {
    this.destroyChart('estado');
    const ctx = document.getElementById('chartEstado')?.getContext('2d');
    if (!ctx) return;

    const entregados = registros.filter(r => r.estado === 'entregado').length;
    const pendientes = registros.length - entregados;

    this.charts['estado'] = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Entregados', 'En Curso'],
        datasets: [{
          data: [entregados, pendientes],
          backgroundColor: ['#C8952C', '#002672'],
          borderWidth: 3,
          borderColor: '#fff'
        }]
      },
      options: {
        responsive: true,
        cutout: '65%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: '#374151', padding: 16, font: { family: 'Inter', size: 12 } }
          }
        }
      }
    });
  },

  renderGraficaSexo(registros) {
    this.destroyChart('sexo');
    const ctx = document.getElementById('chartSexo')?.getContext('2d');
    if (!ctx) return;

    const ninos = registros.filter(r => r.sexo === 'M').length;
    const ninas = registros.filter(r => r.sexo === 'F').length;

    this.charts['sexo'] = new Chart(ctx, {
      type: 'pie',
      data: {
        labels: ['Niños (M)', 'Niñas (F)'],
        datasets: [{
          data: [ninos, ninas],
          backgroundColor: ['#002672', '#C8952C'],
          borderWidth: 3,
          borderColor: '#fff'
        }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: '#374151', padding: 16, font: { family: 'Inter', size: 12 } }
          }
        }
      }
    });
  },

  renderGraficaDocumentacion(registros, cursos) {
    this.destroyChart('doc');
    const ctx = document.getElementById('chartDocumentacion')?.getContext('2d');
    if (!ctx) return;

    const cursosConRegistros = cursos.filter(c =>
      registros.some(r => r.cursoId === c.id)
    );

    const labels = cursosConRegistros.map(c =>
      c.nombre.length > 18 ? c.nombre.substring(0, 18) + '…' : c.nombre
    );
    const conDoc = cursosConRegistros.map(c =>
      registros.filter(r => r.cursoId === c.id && r.documentacion === 'si').length
    );
    const sinDoc = cursosConRegistros.map(c =>
      registros.filter(r => r.cursoId === c.id && r.documentacion === 'no').length
    );

    this.charts['doc'] = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Con documentación',
            data: conDoc,
            backgroundColor: '#002672',
            borderRadius: 6,
            borderSkipped: false
          },
          {
            label: 'Sin documentación',
            data: sinDoc,
            backgroundColor: '#C8952C',
            borderRadius: 6,
            borderSkipped: false
          }
        ]
      },
      options: {
        responsive: true,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: '#374151', padding: 16, font: { family: 'Inter', size: 12 } }
          }
        },
        scales: {
          x: {
            stacked: false,
            ticks: { color: '#6B7280', font: { family: 'Inter', size: 10 } },
            grid: { display: false }
          },
          y: {
            beginAtZero: true,
            ticks: { stepSize: 1, color: '#6B7280' },
            grid: { color: 'rgba(0,38,114,0.08)' }
          }
        }
      }
    });
  }
};

window.Graficas = Graficas;
