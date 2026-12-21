import {stores, contact} from './stores';

// What the phone shows. React writes, the 3D stage reads; neither imports the other.
export const stage = {
  stores, phone:contact.phone, time:null, date:'', summary:'', finish:'gumus', flipped:false, onFlip:() => {},
  layer:0, storeId:null, nearestId:null, distance:null, status:null, level:0, label:'Puanınız?', sent:false,
};
const listeners = new Set();
export const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };
export function tell(patch) { Object.assign(stage, patch); listeners.forEach(fn => fn(patch)); }
