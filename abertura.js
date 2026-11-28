// Abertura do OCM Filmes (28/11/2026): "OCM" branco no preto em ~1,2 s, sem som. Toque, clique ou tecla pula.
// Com { capa: { mp4, jpg } } o vídeo aparece dentro das letras (~1,5 s). Se o navegador não misturar
// as camadas, fica o "OCM" branco de sempre. A abertura anterior (3D com trilha) está em guardado/abertura-3d-ultima/.

const CSS = `
.abx{position:fixed;inset:0;z-index:100;background:#000;overflow:hidden;cursor:pointer;contain:strict;
  -webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}
.abx-video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#fff}
.abx-palco{position:absolute;inset:0;display:grid;place-items:center;background:#000}
.abx.capa .abx-palco{mix-blend-mode:multiply}
.abx-logo{color:#fff;white-space:nowrap;line-height:1;padding-bottom:.05em;letter-spacing:-.03em;
  font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Helvetica Neue",Helvetica,Arial,sans-serif;
  font-weight:800;font-size:clamp(88px,29vw,300px);will-change:transform,opacity,filter}
`;

const ENTRA = 'cubic-bezier(.2,.8,.2,1)';    // chega rápido e assenta
const MERGULHA = 'cubic-bezier(.6,0,.9,.4)'; // acelera para dentro da tela

export function abertura(opts = {}) {
  const capa = opts.capa && (opts.capa.mp4 || opts.capa.jpg) ? opts.capa : null;
  // entra até 350 ms, avança devagar e mergulha a partir de `mergulha`
  const T = capa ? { entra: 350, mergulha: 1100, total: 1500 } : { entra: 350, mergulha: 800, total: 1150 };

  if (!document.getElementById('abx-css')) {
    const s = document.createElement('style');
    s.id = 'abx-css'; s.textContent = CSS; document.head.append(s);
  }
  const el = document.createElement('div');
  el.className = capa ? 'abx capa' : 'abx';
  el.setAttribute('aria-hidden', 'true');
  let video = null;
  if (capa) {
    video = document.createElement('video');
    video.className = 'abx-video';
    video.muted = true; video.defaultMuted = true; video.playsInline = true; video.preload = 'auto';
    video.setAttribute('muted', ''); video.setAttribute('playsinline', '');
    if (capa.jpg) video.poster = capa.jpg;
    if (capa.mp4) video.src = capa.mp4;
    el.append(video);
  }
  const palco = document.createElement('div');
  palco.className = 'abx-palco';
  const logo = document.createElement('div');
  logo.className = 'abx-logo';
  logo.textContent = 'OCM';
  palco.append(logo);
  el.append(palco);
  document.body.append(el);
  if (video) { const p = video.play(); if (p && p.catch) p.catch(() => {}); } // modo economia: fica o pôster

  return new Promise((pronto) => {
    let saiu = false, saindo = false;
    const fim = () => {
      if (saiu) return;
      saiu = true;
      removeEventListener('keydown', pular, true);
      el.remove();
      pronto();
    };
    // some em `ms` a partir de onde estiver (pulo, movimento reduzido ou navegador sem Web Animations)
    const sumir = (ms) => {
      if (saiu || saindo) return;
      saindo = true;
      if (el.animate) {
        el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }], { duration: ms, easing: 'ease', fill: 'forwards' }).onfinish = fim;
      } else {
        el.style.transition = `opacity ${ms}ms ease`;
        el.style.opacity = '0';
      }
      setTimeout(fim, ms + 80);
    };
    function pular(e) {
      if (e.type === 'keydown' && (e.metaKey || e.ctrlKey || e.altKey)) return;
      sumir(180);
    }
    el.addEventListener('click', pular);
    addEventListener('keydown', pular, true);

    if (!el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTimeout(() => sumir(200), 400); // parado 400 ms e some
      return;
    }
    const a = T.entra / T.total, b = T.mergulha / T.total;
    // zoom, desfoque e opacidade numa animação só (roda fora da thread principal, lisa mesmo com o app carregando por baixo)
    logo.animate([
      { offset: 0, opacity: 0, transform: 'scale(.92)', filter: 'blur(6px)', easing: ENTRA },
      { offset: a, opacity: 1, transform: 'scale(1)', filter: 'blur(0px)', easing: 'linear' },
      { offset: b, opacity: 1, transform: `scale(${capa ? 1.05 : 1.04})`, filter: 'blur(0px)', easing: MERGULHA },
      { offset: 1, opacity: 0, transform: 'scale(1.6)', filter: 'blur(14px)' },
    ], { duration: T.total, fill: 'forwards' });
    // as letras se juntam só na entrada, em separado
    logo.animate([{ letterSpacing: '.06em' }, { letterSpacing: '-.03em' }], { duration: T.entra, easing: ENTRA, fill: 'forwards' });
    el.animate([
      { offset: 0, opacity: 1 },
      { offset: b + 0.06, opacity: 1, easing: 'ease-in' },
      { offset: 1, opacity: 0 },
    ], { duration: T.total, fill: 'forwards' }).onfinish = fim;
    setTimeout(fim, T.total + 1200); // garantia se a aba estiver em segundo plano
  });
}
