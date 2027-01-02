import { el } from './dom.js';
import { cafeApp } from './cafeApp.js';

/** Methods of UI (see the end of ui.js): panels used while playing. Talks, minigames, choices, coding, the real timer. */
export const playPanels = {
  /** A conversation: numbered choices plus a box to say anything. Returns setters for the director. */
  talk(name, onSay, onLeave) {
    const log = el('div', { className: 'lines' }),
      opts = el('div', { className: 'opts' }),
      status = el('p', { className: 'status' }),
      box = el('input', { placeholder: this.word('Ya da kendin yaz… (Enter)'), maxLength: 90, lang: 'tr' });
    log.setAttribute('aria-live', 'polite');
    box.setAttribute('aria-label', 'Bir şey söyle');
    const say = (t) => {
      t = t.trim();
      if (t) {
        box.value = '';
        onSay(t);
      }
    };
    box.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        say(box.value);
      } else if (e.key === 'Escape') onLeave();
    };
    const card = el(
      'div',
      { className: 'talk', lang: 'tr' },
      el('h1', { textContent: name }),
      log,
      status,
      opts,
      el(
        'div',
        { className: 'say' },
        box,
        el('button', { textContent: 'Söyle', onclick: () => say(box.value) }),
        el('button', { className: 'alt', textContent: this.word('Ayrıl (Esc)'), onclick: onLeave }),
      ),
    );
    card.tabIndex = -1;
    this.show('talk', card, 'quiet talking');
    card.focus({ preventScroll: true });
    let phone = null; // the café's app, over the talk
    const shut = () => {
      if (!phone) return false;
      const { root, onShut } = phone;
      phone = null;
      root.remove();
      onShut();
      card.focus({ preventScroll: true });
      return true;
    };
    this.pick = (code) => {
      if (phone) return void (/^(Enter|(Digit|Numpad)1)$/.test(code) && phone.press());
      if (code === 'Enter') return void box.focus();
      const n = Number(code.replace(/^(Digit|Numpad)/, ''));
      if (n) opts.children[n - 1]?.click();
    };
    return {
      line: (who, t, me) => {
        log.append(el('p', { className: me ? 'me' : '' }, el('b', { textContent: who }), t));
        while (log.children.length > 3) log.firstChild.remove();
      },
      options: (list) => {
        opts.replaceChildren(
          ...list.map((t, i) => el('button', { onclick: () => say(t) }, el('kbd', { textContent: String(i + 1) }), t)),
        );
      },
      status: (t) => {
        if (status.textContent !== t) status.textContent = t;
      },
      /** Opens the app, see cafeApp.js; onShut runs when it is gone. */
      app: (o) => {
        shut();
        phone = { ...cafeApp({ ...o, key: !this.touch, onClose: shut }), onShut: o.onShut };
        this.o.append(phone.root);
        phone.focus();
      },
      shut,
      tick: (dt) => phone?.tick(dt),
    };
  },
  game(title, hint) {
    const c = el('canvas', { width: 680, height: 680 }),
      p = el('p', { textContent: this.word(hint) });
    this.show('game', el('div', { className: 'game' }, el('h1', { textContent: title }), c, p), 'quiet');
    return {
      g: c.getContext('2d'),
      hint: (t) => {
        t = this.word(t);
        if (p.textContent !== t) p.textContent = t;
      },
    };
  },
  choose(title, text, options, cancel) {
    this.show(
      'choose',
      el(
        'div',
        { className: 'card' },
        el('h1', { textContent: title }),
        el('p', { textContent: this.word(text) }),
        el(
          'div',
          { className: 'acts' },
          ...options.map(([t, f]) => el('button', { textContent: t, onclick: f })),
          el('button', { className: 'alt', textContent: 'Şimdi değil', onclick: cancel }),
        ),
      ),
    );
    this.pick = (code) => options[Number(code.at(-1)) - 1]?.[1]();
  },
  /** Fill the gap in a piece of code. Returns setters: ask a question, show the time left, mark the answer. */
  code(onPick, onLeave) {
    const n = el('small'),
      pre = el('pre'),
      task = el('p', { className: 'status' }),
      opts = el('div', { className: 'opts' }),
      bar = el('s'),
      why = el('p', { className: 'why' });
    why.setAttribute('aria-live', 'polite');
    const card = el(
      'div',
      { className: 'card code' },
      el('h1', { textContent: 'Boşluğu doldur' }),
      n,
      pre,
      task,
      opts,
      el('div', { className: 'bar' }, bar),
      why,
      el(
        'div',
        { className: 'acts' },
        el('button', { className: 'alt', textContent: this.word('Bırak (Esc)'), onclick: onLeave }),
      ),
    );
    card.tabIndex = -1;
    this.show('code', card, 'quiet coding');
    card.focus({ preventScroll: true });
    this.pick = (code) => onPick(Number(code.at(-1)) - 1);
    const fill = (code, text, cls) => {
      const [a, b] = code.split('___');
      pre.replaceChildren(a, el('mark', { textContent: text, className: cls }), b);
    };
    return {
      ask: (q, i, of) => {
        n.textContent = `${i} / ${of}`;
        fill(q.code, '    ', '');
        task.textContent = q.ask ?? 'Boşluğa ne gelmeli?';
        why.textContent = '';
        opts.replaceChildren(
          ...q.options.map((t, j) => el('button', { onclick: () => onPick(j) }, el('kbd', { textContent: String(j + 1) }), t)),
        );
      },
      time: (k) => {
        if (k !== null) bar.style.width = `${k * 100}%`;
      },
      mark: (q, i, ok) => {
        fill(q.code, q.options[q.answer], ok ? 'ok' : 'no');
        [...opts.children].forEach((b, j) => {
          b.disabled = true;
          if (j === q.answer) b.classList.add('ok');
          else if (j === i) b.classList.add('no');
        });
        why.textContent = `${ok ? 'Doğru.' : i < 0 ? 'Süre bitti.' : 'Olmadı.'} ${q.why}`;
      },
    };
  },
  timer(cancel) {
    const c = el('div', { className: 'count' });
    this.show(
      'timer',
      el(
        'div',
        { className: 'game' },
        el('h1', { textContent: 'Şimdi gerçeğini yap' }),
        c,
        el('p', { textContent: 'Mahalle seni bekler. Başka pencereye geçebilirsin, sayaç işlemeye devam eder.' }),
        el(
          'div',
          { className: 'acts', style: 'justify-content:center' },
          el('button', { className: 'alt', textContent: 'Erken bitir (ödül yok)', onclick: cancel }),
        ),
      ),
      'quiet',
    );
    return (t) => {
      if (c.textContent !== t) c.textContent = t;
    };
  },
};
