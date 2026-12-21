import React, {useEffect, useRef} from 'react';
import {prefersReducedMotion} from './motion';
import {stage, subscribe, tell} from './stage-state';
import {getContext} from './stage/gl';

// One canvas behind the text of the whole page. Posters stay in place until its first frame is drawn,
// and come back whenever the 3D phone cannot run.
export default function Stage() {
  const canvas = useRef(null);
  useEffect(() => {
    const root = document.documentElement, node = canvas.current;
    let destroy = null, cancelled = false, restarts = 0;
    const still = () => { destroy?.(); destroy = null; root.dataset.stage = 'poster'; };
    const start = async () => {
      const context = getContext(node);
      if (!context) return still();
      try {
        const [{mount}] = await Promise.all([import('./stage/stage.js'), ...['Zanes Sans', 'Zanes Sans Wide'].map(name => document.fonts.load(`800 80px "${name}"`, 'ığşİ'))]);
        if (cancelled || destroy || context.isContextLost()) return;
        destroy = mount(node, stage, subscribe, {context, reduced:prefersReducedMotion(), arrived:restarts > 0, onReady:() => { root.dataset.stage = 'live'; }});
      } catch {
        still();
      }
    };
    // Phones may take the GPU away from a page in the background and hand it back later.
    const lost = event => { event.preventDefault(); still(); };
    const restored = () => { if (restarts++ < 3) start(); };
    const calm = matchMedia('(prefers-reduced-motion: reduce)'), follow = () => tell({reduced:calm.matches});
    node.addEventListener('webglcontextlost', lost); node.addEventListener('webglcontextrestored', restored);
    calm.addEventListener('change', follow);
    start();
    return () => {
      cancelled = true; destroy?.();
      node.removeEventListener('webglcontextlost', lost); node.removeEventListener('webglcontextrestored', restored);
      calm.removeEventListener('change', follow);
    };
  }, []);
  return <canvas ref={canvas} className="stage" aria-hidden="true" />;
}

export const Slot = ({id, children, ...rest}) => <div className={`slot slot-${id}`} data-slot={id} aria-hidden="true" {...rest}>
  <img className="poster" src={`/poster/${id}.webp`} alt="" width={id === 'layers' ? 1350 : 1080} height="1116" loading={id === 'hero' ? 'eager' : 'lazy'} fetchPriority={id === 'hero' ? 'high' : 'auto'} draggable="false" />
  {children}
</div>;
