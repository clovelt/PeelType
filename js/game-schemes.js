// Colour schemes for the game scenes (group: 'game'): two colours, ink and paper, for everything on the
// page. A button in the top bar goes through them; the choice is kept and shared by all the game scenes.
// The first one is the scene's own colours (its Page section).
//
// Canvas games get the ink through their hooks (ink, paper) and change it live with setInk(ink, paper);
// a game without setInk is mounted again. Paragraph scenes: letters by CSS (html.game-scheme), lines and
// particles through state.schemeInk (js/effects.js). Nothing is written into the scene's config.
export const GAME_SCHEMES = [
  { id: '', name: 'Original', es: 'Original' },
  { id: 'blue', name: 'Blue', es: 'Azul', ink: '#ffffff', paper: '#144fff' },
  { id: 'biro', name: 'Biro', es: 'Boli', ink: '#1a3fd6', paper: '#ffffff' },
  { id: 'red', name: 'Red', es: 'Rojo', ink: '#ffffff', paper: '#d8201f' },
  { id: 'yellow', name: 'Yellow', es: 'Amarillo', ink: '#000000', paper: '#ffd90f' },
  { id: 'pink', name: 'Pink', es: 'Rosa', ink: '#a3003f', paper: '#ffc2d9' },
  { id: 'green', name: 'Green', es: 'Verde', ink: '#c9f7d2', paper: '#0b5a35' },
  { id: 'lilac', name: 'Lilac', es: 'Lila', ink: '#3a1590', paper: '#d9ccff' },
  { id: 'terminal', name: 'Terminal', es: 'Terminal', ink: '#3dff74', paper: '#06140b' },
  { id: 'night', name: 'Night', es: 'Noche', ink: '#ffffff', paper: '#000000' }
];
const KEY = 'tirita.gameScheme';

// opts: isGame(), style() → the scene's { color, backgroundColor }, games() → [[game, remount], …], lang
export function createGameSchemes({ state, isGame, style, games, lang }) {
  const root = document.documentElement;
  let id = ''; try { id = localStorage.getItem(KEY) || ''; } catch {}
  const current = () => (isGame() && !document.body.classList.contains('thumb-mode') && GAME_SCHEMES.find(s => s.id === id)) || GAME_SCHEMES[0];
  const ink = () => current().ink || style().color || '#4a4a4a';
  const paper = () => current().paper || null; // null: the scene's own colours

  const btn = document.createElement('button');
  btn.id = 'gameSchemeBtn'; btn.type = 'button';
  btn.dataset.help = lang === 'en' ? 'Change the colours of the game scenes: each click, the next pair.' : 'Cambia los colores de las escenas del juego: cada clic, el siguiente par.';
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="paper" cx="12" cy="12" r="9"/><path class="ink" d="M12 3a9 9 0 0 1 0 18z"/><circle class="rim" cx="12" cy="12" r="9"/></svg>';
  btn.addEventListener('click', () => set(GAME_SCHEMES[(GAME_SCHEMES.indexOf(current()) + 1) % GAME_SCHEMES.length].id));
  document.body.appendChild(btn);

  // the page's own part: background, letters, button (the canvas games take theirs when they mount)
  function page() {
    const s = current(), on = Boolean(s.paper);
    state.schemeInk = on ? s.ink : null;
    root.classList.toggle('game-scheme', on);
    root.style.setProperty('--scheme-ink', ink());
    root.style.setProperty('--scheme-paper', s.paper || style().backgroundColor || '#f5f0e8');
    state.letterCanvas?.recolor();
    btn.hidden = !isGame();
    btn.title = `${lang === 'en' ? 'Colours' : 'Colores'}: ${lang === 'en' ? s.name : s.es}`;
    btn.setAttribute('aria-label', btn.title);
  }
  function set(next) {
    id = GAME_SCHEMES.some(s => s.id === next) ? next : '';
    try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch {}
    page();
    for (const [game, remount] of games()) {
      if (!game) continue;
      if (game.setInk) game.setInk(ink(), paper()); else remount?.();
    }
  }
  return { set, page, ink, paper, get id() { return current().id; } };
}
