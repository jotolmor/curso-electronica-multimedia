// Etiqueta emergente que sigue al puntero. Todas las placas comparten el elemento #tip de la página.
function tipElement() {
  let t = document.getElementById('tip');
  if (!t) {
    t = document.createElement('div');
    t.id = 'tip';
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
  }
  return t;
}

export function tipShow(e, title, sub) {
  const t = tipElement();
  const b = document.createElement('b');
  b.textContent = title;
  t.replaceChildren(b);
  if (sub) t.appendChild(document.createTextNode(sub));
  t.style.display = 'block';
  t.style.left = Math.max(4, Math.min(e.clientX + 14, window.innerWidth - 290)) + 'px';
  t.style.top = e.clientY + 18 + 'px';
}

export function tipHide() {
  tipElement().style.display = 'none';
}
