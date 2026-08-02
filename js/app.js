/**
 * app.js — Controlador principal
 * ControlBloque - Sistema de Control de Acceso
 */

const App = {
  currentTab: 'registro',

  async init() {
    try {
      await DB.init();
      Sync.init();          // Real-time sync entre ventanas
      this.setupNavigation();
      this.setupMobileMenu();
      this.updateCurrentDate();
      // Año en sidebar footer
      const sbYear = document.getElementById('sbYear');
      if (sbYear) sbYear.textContent = new Date().getFullYear();
      await Registro.init();
      this.navigateTo('registro');
      if (window.lucide) lucide.createIcons();
      console.log('Sistema de Control de Acceso · UNAM');
    } catch (err) {
      console.error('Error al inicializar:', err);
      App.showToast('Error al inicializar la base de datos', 'error');
    }
  },

  setupNavigation() {
    document.querySelectorAll('.sidebar-item').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        this.navigateTo(tab);
        // Cerrar sidebar en móvil
        document.getElementById('sidebar').classList.remove('open');
        document.getElementById('sidebarOverlay').classList.remove('active');
      });
    });
  },

  async navigateTo(tab) {
    // Apagar cámara del escáner al salir del tab
    if (this.currentTab === 'scanner' && tab !== 'scanner') {
      try { await Scanner.detener(); } catch { /* ignorar */ }
    }
    // Pausar asistencia dinámica al salir de ese tab
    if (this.currentTab === 'asistencia' && tab !== 'asistencia') {
      // No destruir — solo dejar correr en background (las burbujas se acumulan)
    }

    document.querySelectorAll('.sidebar-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    document.querySelectorAll('.tab-content').forEach(section => {
      section.classList.toggle('active', section.id === `tab-${tab}`);
    });

    this.currentTab = tab;

    try {
      if (tab === 'ninos')      await Lista.init();
      if (tab === 'graficas')   await Graficas.init();
      if (tab === 'config')     await Config.init();
      if (tab === 'scanner')    Scanner.init();
      if (tab === 'asistencia') AsistenciaDinamica.init();
    } catch (err) {
      console.error(`Error al cargar tab ${tab}:`, err);
    }

    if (window.lucide) lucide.createIcons();
  },

  setupMobileMenu() {
    const toggle = document.getElementById('menuToggle');
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (!toggle || !sidebar) return;

    toggle.addEventListener('click', () => {
      sidebar.classList.toggle('open');
      overlay.classList.toggle('active');
    });

    overlay.addEventListener('click', () => {
      sidebar.classList.remove('open');
      overlay.classList.remove('active');
    });
  },

  updateCurrentDate() {
    const el = document.getElementById('currentDate');
    if (!el) return;
    el.textContent = new Date().toLocaleDateString('es-MX', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
  },

  showToast(message, type = 'success') {
    const icons = { success: 'check-circle', error: 'x-circle', info: 'info' };
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <span class="toast-icon"><i data-lucide="${icons[type] || 'info'}"></i></span>
      <span>${message}</span>
    `;
    document.getElementById('toastContainer').appendChild(toast);
    if (window.lucide) lucide.createIcons();
    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  },

  showModal(html, onClose) {
    const overlay = document.getElementById('modalOverlay');
    const content = document.getElementById('modalContent');
    content.innerHTML = html;
    overlay.classList.add('active');
    if (window.lucide) lucide.createIcons();

    const close = () => {
      overlay.classList.remove('active');
      if (onClose) onClose();
    };

    content.querySelectorAll('.modal-close').forEach(btn => {
      btn.addEventListener('click', close);
    });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    }, { once: true });

    return { close };
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
window.App = App;
