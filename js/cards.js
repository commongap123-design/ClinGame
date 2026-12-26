// Карточки: list — массив {item, deck}
function startCards(list, title) {
  const queue = [...list], total = queue.length; let known = 0, open = false;
  const seen = new Set();
  const flip = () => { open = true; show(); };
  const grade = ok => { const c = queue.shift(); Store.mark(c.item, ok); if (ok) known++; else if (!seen.has(c.item.key)) queue.push(c); seen.add(c.item.key); open = false; show(); };
  function show() {
    if (!queue.length) {
      app.innerHTML = `<section class="play"><h1>Карточки пройдены</h1><p>Вспомнили ${known} из ${total}. Закрепите в игре: там препарат нужно узнать быстро.</p><div class="row"><button id="out">Готово</button></div></section>`;
      $('#out').onclick = () => route(); return;
    }
    const { item, deck } = queue[0], c = deck.g[item.c];
    app.innerHTML = `<section class="play"><div class="hud"><div>${esc(title)}<b>Осталось ${queue.length}</b></div><button class="ghost" id="quit">Выйти</button></div>
      ${open ? `<div class="flash"><strong>${esc(item.name)}</strong><b>${esc(c.n)}</b><span>${esc(item.note)}</span>${c.m ? `<span><b>Механизм.</b> ${esc(c.m)}</span>` : ''}${c.e ? `<span><b>Важно.</b> ${esc(c.e)}</span>` : ''}</div>
        <div class="two"><button class="ghost" id="no">Не помню</button><button id="yes">Помню</button></div>`
        : `<button class="flash" id="flip"><strong>${esc(item.name)}</strong><span class="soft">Вспомните группу и механизм, затем нажмите на карточку.</span></button>`}</section>`;
    $('#quit').onclick = () => route();
    if (open) { $('#no').onclick = () => grade(false); $('#yes').onclick = () => grade(true); $('#yes').focus({ preventScroll: true }); }
    else { $('#flip').onclick = flip; $('#flip').focus({ preventScroll: true }); }
  }
  show(); scrollTo(0, 0);
}
