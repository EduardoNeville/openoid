// Command+K palette UI: owns the <dialog>, lazy-loads the index on first open, and
// renders search() results from palette.mjs. Spec: docs/design/research/19-command-palette.md.
import { search } from './palette.mjs';

const RECENT_KEY = 'openoid.palette.recent';
const RECENT_MAX = 5;
const STATUS_DELAY_MS = 250;

// The status line is read aloud, so it has to be grammatical: "1 categories" is the
// kind of thing a screen-reader user notices immediately.
const plural = (n, one, many) => (n === 1 ? one : many);

const MARKUP = `
<dialog class="palette" aria-label="Search the catalog">
  <form class="palette-field">
    <input id="palette-input" type="text" role="combobox" aria-expanded="true" aria-controls="palette-list"
      aria-autocomplete="list" aria-activedescendant="" aria-label="Search endpoints, providers and tags"
      autocomplete="off" spellcheck="false" enterkeyhint="go">
  </form>
  <ul id="palette-list" class="palette-list" role="listbox" aria-label="Results" tabindex="-1"></ul>
  <div class="palette-empty" role="presentation" hidden></div>
  <p class="palette-status sr-only" role="status"></p>
</dialog>`;

export function initPalette({ indexUrl = '/palette-index.json' } = {}) {
  if (document.querySelector('dialog.palette')) return;

  const template = document.createElement('template');
  template.innerHTML = MARKUP;
  const dialog = template.content.firstElementChild;
  (document.body || document.documentElement).append(dialog);

  const form = dialog.querySelector('.palette-field');
  const input = dialog.querySelector('#palette-input');
  const list = dialog.querySelector('#palette-list');
  const empty = dialog.querySelector('.palette-empty');
  const status = dialog.querySelector('.palette-status');

  let indexPromise = null;
  let rows = null;
  let rowById = null;
  let loadFailed = false;
  let options = [];
  let active = -1;
  let statusTimer = 0;

  function setActive(index) {
    if (active >= 0 && options[active]) options[active].el.setAttribute('aria-selected', 'false');
    active = index;
    const option = active >= 0 ? options[active] : null;
    if (option) {
      option.el.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', option.el.id);
      option.el.scrollIntoView({ block: 'nearest' });
    } else {
      input.setAttribute('aria-activedescendant', '');
    }
  }

  function announce(text) {
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      status.textContent = text;
    }, STATUS_DELAY_MS);
  }

  function showEmpty(message) {
    empty.hidden = false;
    empty.textContent = message;
  }

  function optionRow(row) {
    const li = document.createElement('li');
    li.className = 'palette-opt';
    li.id = `palette-opt-${options.length}`;
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', 'false');
    li.textContent = row.name;
    const provider = document.createElement('span');
    provider.textContent = row.provider;
    li.append(' ', provider);
    options.push({ el: li, kind: 'endpoint', id: row.id });
    return li;
  }

  function allRow(group, query) {
    const li = document.createElement('li');
    li.className = 'palette-opt palette-all';
    li.id = `palette-opt-${options.length}`;
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', 'false');
    li.textContent = `Show all ${group.total} in ${group.name}`;
    options.push({ el: li, kind: 'all', category: group.id, query });
    return li;
  }

  function groupNode(name, total, items, { showAll = false, query = '', category = '' } = {}) {
    const group = document.createElement('li');
    group.className = 'palette-group';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', name);
    const head = document.createElement('div');
    head.className = 'palette-group-head';
    head.textContent = name;
    const count = document.createElement('span');
    count.textContent = String(total);
    head.append(' ', count);
    group.append(head);
    for (const row of items) group.append(optionRow(row));
    if (showAll) group.append(allRow({ id: category, name, total }, query));
    return group;
  }

  function render() {
    options = [];
    active = -1;
    list.replaceChildren();
    empty.hidden = true;
    input.setAttribute('aria-activedescendant', '');

    if (!rows) {
      showEmpty(loadFailed ? "Couldn't load the catalog index. Try again." : 'Loading the catalog…');
      if (loadFailed) announce('No results');
      return;
    }

    const query = input.value.trim();
    if (!query) {
      const recent = readRecent()
        .map((id) => rowById.get(id))
        .filter(Boolean)
        .slice(0, RECENT_MAX);
      if (recent.length) list.append(groupNode('Recent', recent.length, recent));
      const all = search(rows, '', { limit: 3 });
      for (const group of all.groups) list.append(groupNode(group.name, group.total, []));
      if (!all.groups.length) showEmpty('The catalog index is empty.');
      announce(`${all.total} results in ${all.groups.length} ${plural(all.groups.length, 'category', 'categories')}`);
    } else {
      const result = search(rows, query, { limit: 3 });
      for (const group of result.groups) {
        list.append(
          groupNode(group.name, group.total, group.items, {
            showAll: group.total > 3,
            query,
            category: group.id,
          })
        );
      }
      if (!result.groups.length) showEmpty(`Nothing matches "${query}". Try a shorter word.`);
      announce(result.total
        ? `${result.total} results in ${result.groups.length} ${plural(result.groups.length, 'category', 'categories')}`
        : 'No results');
    }

    setActive(options.length ? 0 : -1);
  }

  function openPalette() {
    if (dialog.open) return;
    dialog.showModal();
    render();
    input.focus();
    input.select();
    loadIndex()
      .then(() => {
        if (dialog.open) render();
      })
      .catch(() => {
        if (dialog.open) render();
      });
  }

  function activate(index) {
    const option = options[index];
    if (!option) return;
    const target =
      option.kind === 'all'
        ? `/c/${encodeURIComponent(option.category)}?q=${encodeURIComponent(option.query)}`
        : `/e/${encodeURIComponent(option.id)}`;
    if (option.kind !== 'all') remember(option.id);
    dialog.close();
    location.assign(target);
  }

  function remember(id) {
    try {
      const ids = [id, ...readRecent().filter((value) => value !== id)].slice(0, RECENT_MAX);
      localStorage.setItem(RECENT_KEY, JSON.stringify(ids));
    } catch {
      // Recents are optional; storage can be blocked or full.
    }
  }

  function readRecent() {
    try {
      const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string').slice(0, RECENT_MAX) : [];
    } catch {
      return [];
    }
  }

  form.addEventListener('submit', (event) => event.preventDefault());

  input.addEventListener('input', render);

  input.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (options.length) setActive(Math.min(active + 1, options.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (options.length) setActive(Math.max(active - 1, 0));
    } else if (event.key === 'Home') {
      event.preventDefault();
      if (options.length) setActive(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      if (options.length) setActive(options.length - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (active >= 0) activate(active);
    }
  });

  list.addEventListener('mouseover', (event) => {
    const el = event.target.closest?.('.palette-opt');
    if (!el) return;
    const index = options.findIndex((option) => option.el === el);
    if (index >= 0 && index !== active) setActive(index);
  });

  list.addEventListener('click', (event) => {
    const el = event.target.closest?.('.palette-opt');
    if (!el) return;
    const index = options.findIndex((option) => option.el === el);
    if (index >= 0) activate(index);
  });

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  document.addEventListener('click', (event) => {
    if (!event.target.closest?.('[data-palette-open]')) return;
    event.preventDefault();
    openPalette();
  });

  document.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
    if (String(event.key).toLowerCase() !== 'k') return;
    const target = event.target;
    const typing =
      target &&
      target !== input &&
      (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName || ''));
    if (typing) return;
    event.preventDefault();
    if (dialog.open) dialog.close();
    else openPalette();
  });

  function loadIndex() {
    if (!indexPromise) {
      indexPromise = fetch(indexUrl)
        .then((response) => {
          if (!response.ok) throw new Error(`palette index HTTP ${response.status}`);
          return response.json();
        })
        .then((data) => {
          rows = Array.isArray(data) ? data : data.rows ?? [];
          rowById = new Map(rows.map((row) => [row.id, row]));
          return rows;
        })
        .catch((error) => {
          loadFailed = true;
          throw error;
        });
    }
    return indexPromise;
  }
}
