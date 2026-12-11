import React, {useRef} from 'react';
import Icon from './Icon';

// Safari doesn't focus buttons on pointer activation. Establish the native return target first.
export function openDialog(event, dialog) {
  event.currentTarget.focus({preventScroll:true});
  dialog.showModal();
}

export default function GlassDialog({dialogRef, children, ...props}) {
  const pressedOutside = useRef(false);
  // Older Safari versions don't implement closedby. Preserve text-selection drags.
  function outside(event) {
    const dialog = event.currentTarget;
    if ('closedBy' in dialog || event.target !== dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom;
  }
  return <dialog {...props} ref={dialogRef} closedby="any"
    onPointerDown={event => { pressedOutside.current = outside(event); }}
    onClick={event => { if (pressedOutside.current && outside(event)) event.currentTarget.close(); }}>
    <form method="dialog"><button className="round glass" aria-label="Kapat"><Icon name="close" /></button></form>
    {children}
  </dialog>;
}
