// =====================================================================
//  INSTALAR COMO APP (Android / iPhone)
//  Android (Chrome): muestra el cartel oficial de "Instalar".
//  iPhone/iPad: Apple no deja mostrarlo desde la web, así que se explican los pasos.
// =====================================================================

const Install = {
  prompt: null,
  get standalone() { return matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true; },
  get ios() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); },
  get mobile() { return this.ios || /android/i.test(navigator.userAgent); },

  init() {
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); this.prompt = e; this.refresh(); });
    addEventListener('appinstalled', () => { this.prompt = null; this.refresh(); UI.status('¡Listo! Ya tenés Empujón en tu pantalla de inicio 🎉'); });
    $('btnInstall').onclick = () => this.install();
    $('installClose').onclick = () => { $('installHelp').hidden = true; };
    $('installHelp').onclick = e => { if (e.target.id === 'installHelp') $('installHelp').hidden = true; };
    this.refresh();
  },
  refresh() {
    // Se muestra si todavía no está instalado y estamos en un celu (o el navegador ofrece instalar)
    $('btnInstall').hidden = this.standalone || !(this.prompt || this.mobile);
  },
  async install() {
    if (this.prompt) {
      this.prompt.prompt();
      const { outcome } = await this.prompt.userChoice;
      if (outcome === 'accepted') this.prompt = null;
      this.refresh();
      return;
    }
    $('installSteps').innerHTML = this.ios
      ? `<li>Tocá el botón <b>Compartir</b> <span class="ibox">⬆️</span> (abajo en Safari, o arriba a la derecha en Chrome).</li>
         <li>Bajá y tocá <b>Agregar a inicio</b> <span class="ibox">➕</span>.</li>
         <li>Tocá <b>Agregar</b>. ¡Listo! Aparece el ícono de Empujón en tu pantalla.</li>`
      : `<li>Tocá el menú del navegador <span class="ibox">⋮</span> (arriba a la derecha).</li>
         <li>Tocá <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>.</li>
         <li>Confirmá. ¡Listo! Aparece el ícono de Empujón en tu pantalla.</li>`;
    $('installHelp').hidden = false;
  },
};
