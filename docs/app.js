/* 色界 Irokai — interacción del sitio (sin dependencias) */
(() => {
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const D = window.IROKAI || {}, EN = document.documentElement.lang === 'en';
  const raiz = document.documentElement;
  if (/[?&]qa/.test(location.search)) raiz.classList.add('qa');

  /* cabecera sólida + barra de progreso */
  const cab = $('#cab'), prog = $('#progreso');
  const alScroll = () => {
    const y = scrollY, max = document.body.scrollHeight - innerHeight;
    cab && cab.classList.toggle('solida', y > 20);
    prog && (prog.style.transform = `scaleX(${max > 0 ? y / max : 0})`);
  };
  addEventListener('scroll', alScroll, { passive: true }); alScroll();

  /* luz que sigue al cursor (suavizada) */
  const luz = $('#luz');
  if (luz && !quieto && matchMedia('(pointer:fine)').matches) {
    let x = innerWidth / 2, y = innerHeight * .3, tx = x, ty = y;
    let activo = false;                                   // solo anima mientras se mueve (luego descansa)
    const bucle = () => {
      x += (tx - x) * .08; y += (ty - y) * .08;
      luz.style.transform = `translate3d(${x - 310}px,${y - 310}px,0)`;
      if (Math.abs(tx - x) + Math.abs(ty - y) > .5) requestAnimationFrame(bucle); else activo = false;
    };
    addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; if (!activo) { activo = true; requestAnimationFrame(bucle); } }, { passive: true });
  }

  /* titular letra a letra */
  $$('[data-letras]').forEach(h => {
    let i = 0;
    const partir = n => {
      if (n.nodeType === 3) {
        const f = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(pal => {
          if (/^\s+$/.test(pal)) { f.append(pal); return; }
          const w = document.createElement('span'); w.style.whiteSpace = 'nowrap';
          [...pal].forEach(ch => { const s = document.createElement('span'); s.className = 'letra'; s.textContent = ch; s.style.animationDelay = (i++ * 0.028) + 's'; w.append(s); });
          f.append(w);
        });
        n.replaceWith(f);
      } else [...n.childNodes].forEach(partir);
    };
    [...h.childNodes].forEach(partir);
    // the gradient, letter by letter: cut out of the parent's background, Chrome doesn't paint letters that are animated on their own
    $$('.acento', h).forEach(p => $$('.letra', p).forEach((l, k, t) => l.style.webkitTextFillColor = `color-mix(in srgb, var(--acento2) ${Math.round(100 * k / Math.max(1, t.length - 1))}%, var(--acento))`));
  });

  /* aparición al hacer scroll */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -40px' });
  $$('.rv').forEach(el => io.observe(el));

  /* vídeos: se cargan y reproducen solo cuando se ven (rápido y ahorra datos) */
  const vio = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target;
    if (e.isIntersecting) {
      if (v.dataset.src && !v.src) { v.src = v.dataset.src; v.load(); }
      if (!quieto) v.play().catch(() => {});
    } else v.pause();
  }), { threshold: .25 });
  $$('video[data-src], .monitor video').forEach(v => vio.observe(v));

  /* inclinación suave de las tarjetas */
  if (!quieto && matchMedia('(pointer:fine)').matches) $$('.func').forEach(t => {
    t.addEventListener('pointermove', e => {
      const r = t.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
      t.style.transform = `translateY(-6px) perspective(900px) rotateX(${(-py * 4).toFixed(2)}deg) rotateY(${(px * 5).toFixed(2)}deg)`;
    });
    t.addEventListener('pointerleave', () => t.style.transform = '');
  });

  /* selector de estéticas: cambia el visor y los colores de TODA la página */
  const E = D.esteticas || [], visor = $('#visor');
  if (E.length && visor) {
    const botones = $$('.lista-est button'), nom = $('#est-nombre'), desc = $('#est-desc'), mu = $$('.muestras span', visor);
    let ei = 0, ii = 0, img = $('img', visor);
    try { localStorage.removeItem('irokai-est'); } catch (e) {}   // siempre empieza igual (sin saltos al cargar)
    /* precarga de verdad: primero la portada de cada estética, luego el resto; y la que vas a pulsar, al pasar el ratón */
    const precargar = src => { src && lista(src); };
    const enReposo = f => (window.requestIdleCallback || (g => setTimeout(g, 200)))(f);
    new IntersectionObserver((ents, obs) => {
      if (!ents.some(x => x.isIntersecting)) return; obs.disconnect();
      enReposo(() => { E.forEach(e => precargar(e.imagenes[0])); enReposo(() => E.forEach(e => e.imagenes.forEach(precargar))); });
    }, { rootMargin: '600px' }).observe(visor);
    /* cambio instantáneo: se espera a que la foto esté lista y foto + colores + textos cambian en el MISMO fotograma */
    const listas = new Map();                                       // src → promesa de imagen decodificada
    const lista = src => { if (!listas.has(src)) { const p = new Image(); p.src = src; listas.set(src, p.decode().catch(() => {})); } return listas.get(src); };
    let turno = 0;
    const pintar = async () => {
      const yo = ++turno, e = E[ei], i = ii, src = e.imagenes[i];
      await lista(src);
      if (yo !== turno) return;                                     // si has pulsado otra mientras cargaba, gana la última
      const [a1, a2] = e.colores[i] || [e.acento, '#E8B43A'];
      raiz.classList.add('sin-transicion');                         // nada se anima: todo cambia de golpe
      img.src = src; img.alt = `Fondo original de la estética ${e.nombre}`;
      raiz.style.setProperty('--acento', a1); raiz.style.setProperty('--acento2', a2);
      mu[0] && (mu[0].style.background = a1); mu[1] && (mu[1].style.background = a2);
      nom.textContent = `${e.simbolo} ${e.nombre}`; desc.textContent = e.desc;
      botones.forEach((b, k) => b.setAttribute('aria-pressed', String(k === ei)));
      requestAnimationFrame(() => requestAnimationFrame(() => raiz.classList.remove('sin-transicion')));
    };
    botones.forEach(b => {
      b.addEventListener('click', () => { ei = +b.dataset.i; ii = 0; pintar(); });
      b.addEventListener('pointerenter', () => precargar(E[+b.dataset.i].imagenes[0]), { passive: true });
    });
    /* la ruedecita del ratón desplaza la fila de estéticas en horizontal (cuando está en fila) */
    const fila = $('.lista-est');
    fila && fila.addEventListener('wheel', ev => {
      const horizontal = fila.scrollWidth > fila.clientWidth + 2 && getComputedStyle(fila).flexDirection === 'row';
      if (!horizontal || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) return;
      const fin = fila.scrollWidth - fila.clientWidth, d = ev.deltaY * (ev.deltaMode === 1 ? 40 : 1);
      if ((d < 0 && fila.scrollLeft <= 0) || (d > 0 && fila.scrollLeft >= fin - 1)) return;   // en los extremos sigue bajando la página
      ev.preventDefault(); fila.scrollLeft += d;
    }, { passive: false });
    $$('.flechas button', visor).forEach(b => b.addEventListener('click', () => {
      const n = E[ei].imagenes.length; ii = (ii + +b.dataset.paso + n) % n; pintar();
    }));
    /* aviso de la tecla T: se crea la primera vez que se usa */
    let aviso, tAviso;
    const avisar = (texto, ms) => {
      if (!aviso) { aviso = document.createElement('div'); aviso.id = 'aviso'; aviso.setAttribute('role', 'status'); document.body.append(aviso); aviso.offsetWidth; }
      aviso.innerHTML = texto; aviso.classList.add('ver'); clearTimeout(tAviso); tAviso = setTimeout(() => aviso.classList.remove('ver'), ms);
    };
    addEventListener('keydown', e => {
      if (e.target.closest('input,textarea')) return;
      if (e.key.toLowerCase() === 't' && !e.ctrlKey && !e.metaKey) { ei = (ei + 1) % E.length; ii = 0; pintar(); avisar(EN ? `Look: <b>${E[ei].simbolo} ${E[ei].nombre}</b> · press <b>T</b> for more` : `Estética: <b>${E[ei].simbolo} ${E[ei].nombre}</b> · pulsa <b>T</b> para seguir`, 1800); }
    });
    pintar();
  }

  /* galería de escritorios: la foto nueva se decodifica antes de cambiar, y la anterior se desvanece encima */
  const esc = $('#esc');
  if (esc) {
    const fig = $('.grande', esc), tit = $('figcaption b', esc), des = $('figcaption span', esc), tira = $('.tira', esc), bs = $$('.tira button', esc), gs = $$('.grupos button', esc);
    const base = $('img', fig).getAttribute('src').replace(/[^/]+$/, '');
    let turno = 0;
    const poner = async (b, mover) => {
      const yo = ++turno, n = new Image(); n.src = base + b.dataset.id + '.webp'; n.alt = (EN ? 'Irokai desktop: ' : 'Escritorio de Irokai: ') + $('span', b).textContent;
      bs.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      if (mover) tira.scrollTo({ left: b.offsetLeft - tira.offsetLeft - (tira.clientWidth - b.offsetWidth) / 2, behavior: quieto ? 'auto' : 'smooth' });
      try { await n.decode(); } catch (e) { return; }
      if (yo !== turno) return;
      const antes = $$('img', fig); fig.prepend(n);
      antes.forEach((v, i) => { if (quieto || i) v.remove(); else { v.classList.add('sale'); setTimeout(() => v.remove(), 500); } });
      tit.textContent = $('span', b).textContent; des.textContent = $('small', b).textContent;
    };
    const vistos = () => bs.filter(b => !b.hidden), puesto = () => bs.find(b => b.getAttribute('aria-pressed') === 'true');
    bs.forEach(b => {
      b.addEventListener('click', () => poner(b, true));
      b.addEventListener('pointerenter', () => { new Image().src = base + b.dataset.id + '.webp'; }, { passive: true, once: true });
    });
    gs.forEach(g => g.addEventListener('click', () => {
      gs.forEach(x => x.setAttribute('aria-pressed', String(x === g)));
      bs.forEach(b => { b.hidden = !!g.dataset.g && b.dataset.t !== g.dataset.g; });
      tira.scrollLeft = 0; if (puesto()?.hidden) poner(vistos()[0], false);
    }));
    tira.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
      e.preventDefault(); const v = vistos(), n = v[(v.indexOf(puesto()) + d + v.length) % v.length]; n.focus({ preventScroll: true }); poner(n, true);
    });
  }

  /* muro de fondos: filtro por tipo, y en grande con flechas y descarga */
  const muro = $('#muro'), ver = $('#ver-fondo');
  if (muro && ver) {
    const fs = $$('.mosaico button', muro), gs = $$('.grupos button', muro), img = $('img', ver), nom = $('b', ver), baja = $('a', ver);
    const base = $('.mosaico img', muro).getAttribute('src').replace(/[^/]+$/, '');
    // de entrada, uno de cada tipo, dos filas: bajar por la página no obliga a pasar por los 44
    const tipos = new Set(), cuantos = 2 * Math.max(3, getComputedStyle($('.mosaico', muro)).gridTemplateColumns.split(' ').length), todos = $('#ver-todos');
    fs.forEach(b => { if (tipos.size < cuantos && !tipos.has(b.dataset.t)) { tipos.add(b.dataset.t); b.dataset.muestra = ''; } });
    muro.classList.add('corto');
    todos.addEventListener('click', () => { muro.classList.remove('corto'); fs.find(b => !('muestra' in b.dataset)).focus({ preventScroll: true }); });
    let ahora = null, turno = 0;
    const poner = async b => {
      ahora = b; const yo = ++turno, src = base + b.dataset.f + '.webp';
      nom.textContent = img.alt = b.getAttribute('aria-label'); baja.href = src; baja.download = b.dataset.f + '.webp';
      img.src = $('img', b).src;                                    // la pequeña al momento, y la grande cuando está lista
      const n = new Image(); n.src = src;
      try { await n.decode(); } catch (e) { return; }
      if (yo === turno) img.src = src;
    };
    const mover = d => { const v = fs.filter(b => !b.hidden); poner(v[(v.indexOf(ahora) + d + v.length) % v.length]); };
    fs.forEach(b => b.addEventListener('click', () => { poner(b); ver.showModal(); }));
    gs.forEach(g => g.addEventListener('click', () => {
      gs.forEach(x => x.setAttribute('aria-pressed', String(x === g)));
      muro.classList.toggle('corto', !g.dataset.g);                 // «Todos» vuelve a la muestra
      fs.forEach(b => { b.hidden = !!g.dataset.g && b.dataset.t !== g.dataset.g; });
    }));
    $$('[data-paso]', ver).forEach(b => b.addEventListener('click', () => mover(+b.dataset.paso)));
    ver.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); mover(d); } });
    $('.cerrar', ver).addEventListener('click', () => ver.close());
    ver.addEventListener('click', e => { if (e.target === ver) ver.close(); });
    ver.addEventListener('close', () => ahora && ahora.focus({ preventScroll: true }));
  }

  /* tráiler en una ventana (solo se descarga si lo abres) */
  const dlg = $('#trailer');
  if (dlg) {
    const v = $('video', dlg);
    $$('[data-trailer]').forEach(a => a.addEventListener('click', e => {
      e.preventDefault(); if (!v.src) v.src = v.dataset.srcDialog; dlg.showModal(); v.play().catch(() => {});
    }));
    const cerrar = () => { v.pause(); dlg.close(); };
    $('.cerrar', dlg).addEventListener('click', cerrar);
    dlg.addEventListener('click', e => { if (e.target === dlg) cerrar(); });
    dlg.addEventListener('close', () => v.pause());
  }

  /* copiar comandos */
  $$('.copiar').forEach(b => b.addEventListener('click', () => {
    const t = b.parentElement.innerText.split('\n').filter(l => l.startsWith('$')).map(l => l.replace(/^\$\s*/, '')).join('\n');
    navigator.clipboard.writeText(t).then(() => { b.textContent = EN ? 'copied!' : '¡copiado!'; b.classList.add('ok'); setTimeout(() => { b.textContent = EN ? 'copy' : 'copiar'; b.classList.remove('ok'); }, 1500); });
  }));

  /* aviso del Discord: entra solo, no quita el foco ni tapa la página; se aparta donde ya hay otro botón de Discord y, si se cierra, no vuelve */
  const inv = $('#invita');
  if (inv) {
    let cerrado = false; try { cerrado = !!localStorage.getItem('irokai-invita'); } catch (e) {}
    if (!cerrado) {
      const tapan = new Set(); let listo = false;
      const mirar = () => inv.classList.toggle('ver', listo && !cerrado && !tapan.size);
      const o = new IntersectionObserver(es => { es.forEach(e => tapan[e.isIntersecting ? 'add' : 'delete'](e.target)); mirar(); });
      $$('.tarjeta-precio, .final, footer').forEach(el => o.observe(el));
      inv.hidden = false;
      setTimeout(() => { listo = true; mirar(); }, 1200);
      $('.cerrar', inv).addEventListener('click', () => { cerrado = true; mirar(); try { localStorage.setItem('irokai-invita', '1'); } catch (e) {} });
    }
  }

  /* menú móvil */
  const ham = $('.hamburguesa'), menu = $('#menu');
  ham && ham.addEventListener('click', () => { const ab = menu.classList.toggle('abierto'); ham.setAttribute('aria-expanded', String(ab)); });
  menu && menu.addEventListener('click', e => { if (e.target.tagName === 'A') { menu.classList.remove('abierto'); ham.setAttribute('aria-expanded', 'false'); } });
})();
