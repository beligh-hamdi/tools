const grid = document.getElementById('grid'), empty = document.getElementById('empty');

function el(tag, cls, txt) {
  const e = document.createElement(tag);
  e.className = cls;
  if (txt) e.textContent = txt;
  return e;
}

function render(list) {
  grid.replaceChildren(...list.map(t => {
    const a = el('a', 'group grid grid-cols-[1fr_auto] gap-x-4 px-1 py-3.5 border-b border-line hover:bg-hover');
    a.href = `${t.id}/`;
    const tags = el('div', 'hidden sm:flex row-span-2 col-start-2 row-start-1 items-center gap-2.5');
    t.tags.forEach(x => tags.append(el('span', 'font-mono text-xs text-muted', x)));
    const arrow = el('i', 'size-4 ml-1 text-muted group-hover:text-rust');
    setIcon(arrow, 'arrow-right');
    tags.append(arrow);
    const name = el('div', 'flex items-center gap-2 font-semibold group-hover:text-rust');
    const ic = el('i', 'size-5 shrink-0 text-sage-ink');
    setIcon(ic, t.icon);
    name.append(ic, t.name);
    a.append(name, el('div', 'text-sm text-muted pl-7', t.description), tags);
    return a;
  }));
  empty.classList.toggle('hidden', list.length > 0);
}

document.getElementById('search').addEventListener('input', e => {
  const q = e.target.value.trim().toLowerCase();
  render(TOOLS.filter(t => [t.name, t.description, ...t.tags].join(' ').toLowerCase().includes(q)));
});

render(TOOLS);
