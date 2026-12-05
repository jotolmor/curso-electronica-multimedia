// Recorrido de la corriente, paso a paso: lista de componentes que se pueden pulsar
export function stepList(ol, items, onPick) {
  for (const u of items) {
    const li = document.createElement('li');
    const b = document.createElement('b');
    li.setAttribute('data-s', u.key);
    li.tabIndex = 0;
    b.textContent = u.ref + ' · ' + u.name + '. ';
    li.appendChild(b);
    li.appendChild(document.createTextNode(u.info));
    li.onclick = () => onPick(u);
    li.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onPick(u);
      }
    };
    ol.appendChild(li);
  }
}
