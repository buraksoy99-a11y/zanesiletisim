import {TRAP_FIELD} from './feedback-fields';

// The feedback form works before React has loaded. Whatever was already entered is read here, while the module
// loads and before hydration resets the fields, so a slow connection never costs a visitor their answers.
function read() {
  const form = typeof document === 'undefined' ? null : document.querySelector('.fb-form');
  if (!form) return null;
  const data = new FormData(form), rating = Number(data.get('puan')) || null;
  const draft = {rating, storeId:data.get('magaza') || null, picked:data.getAll('konu'), comment:data.get('yorum') || '', trap:data.get(TRAP_FIELD) || ''};
  return rating || draft.storeId || draft.picked.length || draft.comment ? draft : null;
}
export const draft = read();
