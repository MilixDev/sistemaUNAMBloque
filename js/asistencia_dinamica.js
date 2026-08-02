/**
 * asistencia_dinamica.js — Módulo Asistencia Dinámica
 * ControlBloque · UNAM
 */

const AsistenciaDinamica = (() => {
  const MAX_BURBUJAS = 6;
  const RADIO_BASE   = 82;
  const VELOCIDAD    = 0.55;
  const REPULSION    = 6.5;
  const AMORT        = 0.88;

  const PALETA = [
    { bg: '#002672', text: '#F5C842', ring: '#F5C842' },
    { bg: '#0D3580', text: '#FFFFFF', ring: '#4A90E2' },
    { bg: '#1A5F3C', text: '#A8F5C5', ring: '#2ECC71' },
    { bg: '#7B2D8B', text: '#F3C9FF', ring: '#C678DD' },
    { bg: '#8B1A1A', text: '#FFB8B8', ring: '#E74C3C' },
    { bg: '#B45309', text: '#FFF8EC', ring: '#F5A623' },
  ];

  let canvas = null, ctx = null;
  let burbujas   = [];
  let rafId      = null;
  let colorIndex = 0;
  let activo     = false;
  // IMPORTANTE: valores por defecto NO-CERO para que las burbujas
  // siempre tengan posición válida aunque el tab no esté abierto
  let W = 1200, H = 700;
  let lastTime = 0;

  /* ── Burbuja ── */
  class Burbuja {
    constructor(nombre, hora) {
      this.nombre = nombre;
      this.hora   = hora;
      this.sexo   = 'M';
      this.foto   = null;
      this.img    = null;
      this.color  = PALETA[colorIndex % PALETA.length];
      colorIndex++;

      this.r  = RADIO_BASE;
      this.x  = randBetween(this.r + 20, W - this.r - 20);
      this.y  = randBetween(this.r + 20, H - this.r - 20);
      this.vx = (Math.random() - 0.5) * VELOCIDAD * 2;
      this.vy = (Math.random() - 0.5) * VELOCIDAD * 2;

      this.scale       = 0;
      this.opacity     = 0;
      this.entrando    = true;
      this.saliendo    = false;
      this.scaleSalida = 1;
    }

    setFoto(foto) {
      if (!foto) return;
      this.foto = foto;
      const im  = new Image();
      im.src    = foto;
      im.onload = () => { this.img = im; };
    }

    update(dt) {
      if (this.entrando) {
        this.scale   = Math.min(1, this.scale + dt * 3.5);
        this.opacity = Math.min(1, this.opacity + dt * 3.5);
        if (this.scale >= 1) { this.scale = 1; this.opacity = 1; this.entrando = false; }
        return;
      }
      if (this.saliendo) {
        this.scaleSalida = Math.max(0, this.scaleSalida - dt * 3.2);
        this.opacity     = Math.max(0, this.opacity - dt * 3.2);
        return;
      }
      this.x += this.vx; this.y += this.vy;
      const r = this.r;
      if (this.x - r < 0)  { this.x = r;     this.vx =  Math.abs(this.vx); }
      if (this.x + r > W)  { this.x = W - r; this.vx = -Math.abs(this.vx); }
      if (this.y - r < 0)  { this.y = r;     this.vy =  Math.abs(this.vy); }
      if (this.y + r > H)  { this.y = H - r; this.vy = -Math.abs(this.vy); }
      this.vx *= AMORT; this.vy *= AMORT;
      const spd = Math.sqrt(this.vx**2 + this.vy**2);
      if (spd < VELOCIDAD * 0.3) {
        const a = Math.random() * Math.PI * 2;
        this.vx += Math.cos(a) * VELOCIDAD * 0.5;
        this.vy += Math.sin(a) * VELOCIDAD * 0.5;
      }
    }

    draw(ctx) {
      const sc = this.saliendo ? this.scaleSalida : this.scale;
      const r  = this.r * sc;
      const op = this.opacity;
      if (r <= 0 || op <= 0) return;

      ctx.save();
      ctx.globalAlpha = op;
      ctx.translate(this.x, this.y);

      // Sombra
      ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 28*sc; ctx.shadowOffsetY = 8*sc;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI*2);
      ctx.fillStyle = this.color.bg; ctx.fill();
      ctx.strokeStyle = this.color.ring; ctx.lineWidth = 4*sc; ctx.stroke();
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;

      // Brillo
      const g = ctx.createRadialGradient(-r*.3,-r*.4, Math.max(0.1, r*.1), 0, 0, Math.max(0.1, r));
      g.addColorStop(0,'rgba(255,255,255,.22)'); g.addColorStop(1,'rgba(0,0,0,0)');
      ctx.beginPath(); ctx.arc(0,0,r,0,Math.PI*2); ctx.fillStyle=g; ctx.fill();

      // Clip interior
      ctx.beginPath(); ctx.arc(0, 0, Math.max(0.1, r-4), 0, Math.PI*2); ctx.clip();

      if (this.img) {
        const fr = Math.max(0.1, r*.42), fy = -r*.28;
        ctx.save(); ctx.beginPath(); ctx.arc(0, fy, fr, 0, Math.PI*2); ctx.clip();
        ctx.drawImage(this.img,-fr,fy-fr,fr*2,fr*2); ctx.restore();
      } else {
        const ini = this.nombre.split(' ').filter(Boolean).slice(0,2).map(w=>w[0].toUpperCase()).join('');
        ctx.font=`700 ${r*.32}px Inter,sans-serif`;
        ctx.fillStyle=this.color.text; ctx.textAlign='center'; ctx.textBaseline='middle';
        ctx.fillText(ini, 0, -r*.20);
      }
      ctx.restore();

      // Texto encima
      ctx.save(); ctx.globalAlpha=op; ctx.translate(this.x,this.y);
      const short = this.nombre.trim().split(/\s+/).slice(0,2).join(' ');
      const fs = Math.max(11, r*.185);
      ctx.font=`600 ${fs}px Inter,sans-serif`;
      ctx.fillStyle=this.color.text; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.shadowColor='rgba(0,0,0,.7)'; ctx.shadowBlur=4;

      // Wrap texto
      const words = short.split(' '); let line='', y0=r*.26;
      for (const w of words) {
        const t = line ? line+' '+w : w;
        if (ctx.measureText(t).width > r*1.75 && line) { ctx.fillText(line,0,y0); line=w; y0+=fs*1.3; }
        else { line=t; }
      }
      if (line) ctx.fillText(line,0,y0);

      ctx.font=`400 ${Math.max(9,r*.14)}px Inter,sans-serif`;
      ctx.fillStyle=this.color.ring; ctx.shadowColor='rgba(0,0,0,.5)'; ctx.shadowBlur=3;
      ctx.fillText(this.hora, 0, r*.60);
      ctx.restore();
    }

    get terminado() { return this.saliendo && this.scaleSalida <= 0.01; }
  }

  function randBetween(a, b) { return a + Math.random()*(b-a); }

  function resolverColisiones() {
    for (let i=0; i<burbujas.length; i++) {
      const a=burbujas[i]; if (a.entrando||a.saliendo) continue;
      for (let j=i+1; j<burbujas.length; j++) {
        const b=burbujas[j]; if (b.entrando||b.saliendo) continue;
        const dx=b.x-a.x, dy=b.y-a.y, dist=Math.sqrt(dx*dx+dy*dy), minD=a.r+b.r+8;
        if (dist<minD && dist>0) {
          const nx=dx/dist, ny=dy/dist, f=((minD-dist)/minD)*REPULSION*.12;
          a.vx-=nx*f; a.vy-=ny*f; b.vx+=nx*f; b.vy+=ny*f;
        }
      }
    }
  }

  const particles = Array.from({length:40}, ()=>({ x:Math.random(), y:Math.random(), r:Math.random()*1.5+.5, a:Math.random()*.4+.1 }));

  function loop(ts) {
    if (!activo || !ctx) return;
    const dt = Math.min((ts-lastTime)/1000, .05);
    lastTime = ts;

    ctx.clearRect(0,0,W,H);
    const gr = ctx.createRadialGradient(W/2,H/2,0,W/2,H/2,Math.max(W,H)*.75);
    gr.addColorStop(0,'#0D1B3E'); gr.addColorStop(1,'#050D1F');
    ctx.fillStyle=gr; ctx.fillRect(0,0,W,H);

    particles.forEach(p=>{ ctx.beginPath(); ctx.arc(p.x*W,p.y*H,p.r,0,Math.PI*2); ctx.fillStyle=`rgba(200,149,44,${p.a})`; ctx.fill(); });

    resolverColisiones();
    burbujas.forEach(b=>b.update(dt));
    burbujas = burbujas.filter(b=>!b.terminado);
    burbujas.forEach(b=>b.draw(ctx));

    const activas = burbujas.filter(b=>!b.saliendo).length;
    ctx.save(); ctx.font='500 12px Inter,sans-serif'; ctx.fillStyle='rgba(255,255,255,.35)';
    ctx.textAlign='right'; ctx.textBaseline='top';
    ctx.fillText(`Mostrando ${activas} / ${MAX_BURBUJAS}`, W-16, 14);
    ctx.restore();

    rafId = requestAnimationFrame(loop);
  }

  /* ── PÚBLICA: agregarPersona ─────────────────────────────────────────────
     Se llama desde scanner.js directamente. Funciona aunque el tab
     de Asistencia no haya sido visitado nunca.
  ── */
  function agregarPersona(data) {
    const nombre = (data && data.nombre) ? data.nombre : 'Sin nombre';
    const hora   = (data && data.hora)   ? data.hora   : new Date().toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit',hour12:false});

    console.log('[AD] agregarPersona() llamado:', nombre, hora);

    // Limitar a MAX_BURBUJAS
    const activas = burbujas.filter(b=>!b.saliendo);
    if (activas.length >= MAX_BURBUJAS) {
      const vieja = activas[0];
      if (vieja) vieja.saliendo = true;
    }

    const burbuja = new Burbuja(nombre, hora);
    if (data && data.foto) burbuja.setFoto(data.foto);
    burbujas.push(burbuja);

    console.log('[AD] Burbujas totales:', burbujas.length);

    // Inicializar canvas si no se ha hecho
    if (!canvas) {
      canvas = document.getElementById('adCanvas');
      if (canvas) {
        ctx = canvas.getContext('2d');
        _actualizarDimensiones();
      }
    }

    // Arrancar el loop si no está corriendo
    if (!activo && canvas && ctx) {
      activo   = true;
      lastTime = performance.now();
      rafId    = requestAnimationFrame(loop);
      console.log('[AD] Loop iniciado');
    }

    _syncPlaceholder();
  }

  /* Actualiza foto/curso de la última burbuja agregada (llamado después de obtener el registro de BD) */
  function actualizarUltima(data) {
    const ultima = burbujas.length > 0 ? burbujas[burbujas.length - 1] : null;
    if (!ultima) return;
    if (data.foto) ultima.setFoto(data.foto);
  }

  /* ── PÚBLICA: init ───────────────────────────────────────────────────────
     Llamado por app.js cuando el usuario navega al tab Asistencia.
  ── */
  function init() {
    canvas = document.getElementById('adCanvas');
    if (!canvas) { console.warn('[AD] No se encontró #adCanvas'); return; }
    ctx = canvas.getContext('2d');

    // Actualizar dimensiones con las reales del contenedor visible
    _actualizarDimensiones();

    // Reparar posiciones de burbujas que se crearon sin canvas
    burbujas.forEach(b => {
      if (b.x > W || b.y > H || b.x < 0 || b.y < 0) {
        b.x = randBetween(b.r+20, W-b.r-20);
        b.y = randBetween(b.r+20, H-b.r-20);
      }
    });

    if (!window._adResizeReg) {
      window._adResizeReg = true;
      window.addEventListener('resize', _actualizarDimensiones);
    }

    const btnFs = document.getElementById('adBtnFullscreen');
    if (btnFs && !btnFs._adInit) {
      btnFs._adInit = true;
      btnFs.addEventListener('click', _toggleFullscreen);
      document.addEventListener('fullscreenchange', _onFullscreenChange);
      document.addEventListener('webkitfullscreenchange', _onFullscreenChange);
    }

    if (!activo) {
      activo   = true;
      lastTime = performance.now();
      rafId    = requestAnimationFrame(loop);
      console.log('[AD] Loop iniciado desde init()');
    }

    _syncPlaceholder();
  }

  function destroy() {
    activo = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  }

  function _actualizarDimensiones() {
    if (!canvas) return;
    const parent = canvas.parentElement;
    const pw = parent ? parent.clientWidth  : 0;
    const ph = parent ? parent.clientHeight : 0;
    // Solo actualizar si el contenedor tiene dimensiones reales
    if (pw > 10) { W = canvas.width  = pw; }
    if (ph > 10) { H = canvas.height = ph; }
    // Si sigue sin dimensiones (tab oculto), usar la ventana
    if (W < 10) W = window.innerWidth  || 1200;
    if (H < 10) H = window.innerHeight || 700;
    console.log('[AD] Dimensiones:', W, 'x', H);
  }

  function _toggleFullscreen() {
    const section = document.getElementById('tab-asistencia');
    if (!section) return;
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      const req = section.requestFullscreen || section.webkitRequestFullscreen;
      if (req) req.call(section);
    } else {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) exit.call(document);
    }
  }

  function _onFullscreenChange() {
    const icon = document.getElementById('adFsIcon');
    if (!icon) return;
    const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    icon.setAttribute('data-lucide', isFs ? 'minimize-2' : 'maximize-2');
    if (window.lucide) lucide.createIcons();
    setTimeout(_actualizarDimensiones, 80);
  }

  function _syncPlaceholder() {
    const el = document.getElementById('adPlaceholder');
    if (!el) return;
    el.style.display = burbujas.filter(b=>!b.saliendo).length === 0 ? 'flex' : 'none';
  }

  return { init, destroy, agregarPersona, actualizarUltima };
})();

window.AsistenciaDinamica = AsistenciaDinamica;
