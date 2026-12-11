import React, {useEffect, useRef} from 'react';
import {getContext, loadScenes} from './scene';

const posters = {city:'/art/city-loop.webp', mood:'/art/mood-loop.webp', call:'/art/call-loop.webp'};

// The same coordinates drive the glass, its still replacement and the foreground.
// Scroll is never captured. There is no animation loop between user inputs.
export default function Sculpture({scene, children}) {
  const host = useRef(null);
  useEffect(() => {
    const stage = host.current;
    if (!window.IntersectionObserver || !window.ResizeObserver) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const canvas = stage.querySelector('canvas.ribbon');
    const section = stage.closest('section');
    let raf = 0, visible = false, dead = false, started = false, renderer, gl;
    let dx = 0, dy = 0;

    function fallback() {
      renderer?.dispose();
      renderer = null;
      if (gl && !gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
      gl = null;
      stage.dataset.render = 'poster';
    }
    function requestFrame() {
      if (!raf && !dead && visible && !document.hidden && !motion.matches) raf = requestAnimationFrame(draw);
    }
    function start() {
      started = true;
      if (!window.WebGL2RenderingContext || !(gl = getContext(canvas))) return;
      stage.dataset.render = 'loading';
      loadScenes().then(({createRibbon}) => {
        if (dead || !gl) return;
        renderer = createRibbon(canvas, gl, scene);
        requestFrame();
      }).catch(fallback);
    }
    function draw() {
      raf = 0;
      if (!visible || motion.matches || document.hidden) return;
      const box = stage.getBoundingClientRect();
      // Continue turning during the sticky part of the directory.
      const chapter = section.getBoundingClientRect();
      const inChapter = (innerHeight - 2 * chapter.top - chapter.height) / (innerHeight + chapter.height);
      const travel = Math.max(-1, Math.min(1, (innerHeight - box.top * 2 - box.height) / (innerHeight + box.height) * .72 + inChapter * .28));
      stage.style.setProperty('--travel', travel.toFixed(4));
      if (!started) start();
      if (!renderer) return;
      try {
        renderer.draw(travel, dx, dy);
        stage.dataset.render = 'webgl';
      } catch { fallback(); }
    }
    function changeMotion() {
      if (!motion.matches) { requestFrame(); return; }
      stage.style.removeProperty('--travel');
      stage.dataset.render = 'poster';
    }
    function move(event) {
      if (motion.matches || event.pointerType !== 'mouse') return;
      dx = event.clientX / innerWidth - .5;
      dy = event.clientY / innerHeight - .5;
      requestFrame();
    }
    function leave() { dx = dy = 0; requestFrame(); }
    const resize = new ResizeObserver(requestFrame);
    resize.observe(stage);
    const observer = new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      requestFrame();
    }, {rootMargin:'130px 0px'});
    observer.observe(stage);
    motion.addEventListener('change', changeMotion);
    canvas.addEventListener('webglcontextlost', fallback);
    section.addEventListener('pointermove', move, {passive:true});
    section.addEventListener('pointerleave', leave);
    document.addEventListener('visibilitychange', requestFrame);
    addEventListener('scroll', requestFrame, {passive:true});
    addEventListener('resize', requestFrame);
    return () => {
      dead = true;
      observer.disconnect();
      resize.disconnect();
      motion.removeEventListener('change', changeMotion);
      canvas.removeEventListener('webglcontextlost', fallback);
      section.removeEventListener('pointermove', move);
      section.removeEventListener('pointerleave', leave);
      document.removeEventListener('visibilitychange', requestFrame);
      removeEventListener('scroll', requestFrame);
      removeEventListener('resize', requestFrame);
      cancelAnimationFrame(raf);
      fallback();
    };
  }, [scene]);

  return <div ref={host} className={`sculpture sculpture-${scene}`} data-render="poster">
    <div className="orbit" aria-hidden="true">
      <img src={posters[scene]} loading="lazy" width="1440" height="900" alt="" />
      <canvas className="ribbon" />
    </div>
    {children}
  </div>;
}
