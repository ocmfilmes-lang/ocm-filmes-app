// Abertura do OCM Filmes (30/11/2026): a moeda do OCM em 3D (Blender) num gesto só: a câmera sai rente à serrilha
// do O e recua sem parar até a marca inteira, vista de cima; 4 s a 60 quadros por segundo, sem som.
// Vídeo em pé ou deitado conforme a tela, baixado inteiro antes do play (nunca engasga no meio).
// 02/12: começa pelo index.html (capa preta antes da 1ª pintura) e o vídeo fica guardado no cache do app.
// Toque, clique ou tecla pula. Sem vídeo a tempo (modo economia, erro, rede lenta ou movimento
// reduzido) mostra a marca final parada e some.
// A abertura anterior ("OCM" branco, com a capa dentro das letras) está em guardado/abertura-ocm-branco/.

const CSS = `
.abx{position:fixed;inset:0;z-index:100;background:#000;overflow:hidden;cursor:pointer;contain:strict;
  -webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}
.abx video,.abx img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000;pointer-events:none}
.abx img{opacity:0;transition:opacity .25s ease}
`;

const ARQ = {
  em_pe: { mp4: 'abertura/ocm-em-pe.mp4', fim: 'abertura/ocm-fim-em-pe.jpg' },
  deitado: { mp4: 'abertura/ocm-deitado.mp4', fim: 'abertura/ocm-fim-deitado.jpg' },
};
const SAI_EM = 3.58;  // s do vídeo em que começa a sumir: o sumiço (SOME) acaba junto com o vídeo, em 4,0 s
const SOME = 420;     // ms do sumiço, avançando de leve para dentro do app
const ESPERA = 2500;  // ms para o vídeo começar (vem do cache do app); depois disso vai a marca parada

export function abertura() {
  if (!document.getElementById('abx-css')) {
    const s = document.createElement('style');
    s.id = 'abx-css'; s.textContent = CSS; document.head.append(s);
  }
  const f = innerWidth > innerHeight ? ARQ.deitado : ARQ.em_pe;
  const el = document.createElement('div');
  el.className = 'abx';
  el.setAttribute('aria-hidden', 'true');
  const video = document.createElement('video');
  video.muted = true; video.defaultMuted = true; video.playsInline = true; video.preload = 'auto';
  video.setAttribute('muted', ''); video.setAttribute('playsinline', '');
  el.append(video);
  document.body.append(el);

  return (window.ocmAbertura = new Promise((pronto) => {
    let saiu = false, saindo = false, comecou = false, parou = false, url = '';
    const timers = [];
    const depois = (ms, fn) => timers.push(setTimeout(fn, ms));
    const baixa = window.AbortController ? new AbortController() : null;
    const acabou = () => {
      if (saiu) return;
      saiu = true;
      document.documentElement.classList.remove('abx-cedo');
      timers.forEach(clearTimeout);
      removeEventListener('keydown', pular, true);
      baixa?.abort();
      video.pause(); video.removeAttribute('src'); video.load(); // solta o vídeo da memória
      if (url) URL.revokeObjectURL(url);
      el.remove();
      window.ocmAbertura = null;
      dispatchEvent(new Event('abx-fim'));
      pronto();
    };
    // some em `ms` a partir de onde estiver; `avanca` dá o leve mergulho para dentro do app
    const sumir = (ms, avanca = false) => {
      if (saiu || saindo) return;
      saindo = true;
      document.documentElement.classList.remove('abx-cedo'); // o app aparece por baixo enquanto a abertura some
      el.style.transition = `opacity ${ms}ms ease-in`;
      if (avanca) video.style.transition = `transform ${ms}ms cubic-bezier(.6,0,.9,.4)`;
      requestAnimationFrame(() => {
        el.style.opacity = '0';
        if (avanca) video.style.transform = 'scale(1.08)';
      });
      depois(ms + 80, acabou);
    };
    // sem vídeo: a marca final parada aparece, fica um instante e some
    const parada = () => {
      if (saiu || saindo || comecou || parou) return;
      parou = true;
      baixa?.abort();
      video.pause(); video.remove();
      const img = new Image();
      img.alt = '';
      img.onload = () => {
        requestAnimationFrame(() => { img.style.opacity = '1'; });
        depois(250 + 650, () => sumir(SOME));
      };
      img.onerror = () => sumir(200);
      img.src = f.fim;
      el.append(img);
      depois(2500, () => sumir(200)); // garantia se a imagem não vier
    };
    function pular(e) {
      if (e.type === 'keydown' && (e.metaKey || e.ctrlKey || e.altKey)) return;
      sumir(180);
    }
    el.addEventListener('click', pular);
    addEventListener('keydown', pular, true);

    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { parada(); return; }

    // começa a sumir perto do fim, pelo tempo do próprio vídeo
    const vigia = () => {
      if (saiu || saindo) return;
      if (video.currentTime >= SAI_EM) sumir(SOME, true); else requestAnimationFrame(vigia);
    };
    video.addEventListener('playing', () => { if (!comecou && !parou) { comecou = true; requestAnimationFrame(vigia); } });
    video.addEventListener('ended', () => sumir(SOME, true));
    video.addEventListener('error', parada);
    fetch(f.mp4, baixa ? { signal: baixa.signal } : {})
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); })
      .then((b) => {
        if (saiu || saindo || parou) return;
        url = URL.createObjectURL(new Blob([b], { type: 'video/mp4' }));
        video.src = url;
        const p = video.play();
        if (p && p.catch) p.catch(parada); // modo economia do iPhone recusa o play automático
      })
      .catch(parada);
    depois(ESPERA, () => { if (!comecou) parada(); });
    depois(ESPERA + 5000, () => sumir(200)); // garantia (aba em segundo plano, vídeo travado)
  }));
}
