import type { Look } from './habits';

export const LOOK_KEY = 'habit-look';

/** Shows the page in day or night colours, and remembers it for the next visit. Auto follows the phone. */
export function applyLook(look: Look) {
  document.documentElement.dataset.look = look;
  try { localStorage.setItem(LOOK_KEY, look); } catch {}
}
export const savedLook = (): Look => {
  try {
    const v = localStorage.getItem(LOOK_KEY);
    return v === 'day' || v === 'night' ? v : 'auto';
  } catch { return 'auto'; }
};
/** Runs before the first paint on every page, so a night page never flashes up in day colours. */
export const LOOK_SCRIPT = `try{var l=localStorage.getItem('${LOOK_KEY}');if(l)document.documentElement.dataset.look=l}catch(e){}`;
