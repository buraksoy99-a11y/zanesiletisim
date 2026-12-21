import React, {useEffect, useRef} from 'react';
import {prefersReducedMotion} from './motion';
import {stage, subscribe} from './stage-state';

// One canvas behind the text of the whole page. Posters stay in place until its first frame is drawn.
export default function Stage() {
  const canvas = useRef(null);
  useEffect(() => {
    let destroy, cancelled = false;
    const root = document.documentElement;
    const start = async () => {
      try {
        const [{mount}] = await Promise.all([import('./stage/stage.js'), ...['Mona Sans', 'Mona Sans Wide'].map(name => document.fonts.load(`800 80px "${name}"`, 'ığşİ'))]);
        if (cancelled) return;
        destroy = mount(canvas.current, stage, subscribe, {reduced:prefersReducedMotion(), onReady:() => { root.dataset.stage = 'live'; }});
      } catch {
        root.dataset.stage = 'poster';
      }
    };
    start();
    return () => { cancelled = true; destroy?.(); };
  }, []);
  return <canvas ref={canvas} className="stage" aria-hidden="true" />;
}

export const Slot = ({id, children, ...rest}) => <div className={`slot slot-${id}`} data-slot={id} aria-hidden="true" {...rest}>
  <img className="poster" src={`/poster/${id}.webp`} alt="" width={id === 'layers' ? 1350 : 1080} height="1116" loading={id === 'hero' ? 'eager' : 'lazy'} fetchPriority={id === 'hero' ? 'high' : 'auto'} draggable="false" />
  {children}
</div>;
