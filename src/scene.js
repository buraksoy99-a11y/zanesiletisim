// The 3D artwork needs a real GPU. A software renderer (SwiftShader, llvmpipe, WARP…) freezes the page for a moment when
// the art first shows and stutters afterwards, so it counts as "no WebGL": the browser is asked not to hand one out,
// and the renderer's name is checked as well. Those visitors keep the still artwork.
const OPTIONS = {alpha:true, antialias:true, depth:true, stencil:false, premultipliedAlpha:true, failIfMajorPerformanceCaveat:true};
const SOFTWARE_GL = /swiftshader|llvmpipe|softpipe|software|basic render/i;
function softwareGL(gl) {
  let name = String(gl.getParameter(gl.RENDERER));
  // Chromium and WebKit mask the name; the real one is behind an extension (Firefox answers directly).
  if (name === 'WebKit WebGL') {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    if (info) name = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  }
  return SOFTWARE_GL.test(name);
}

export function getContext(canvas) {
  let gl;
  try { gl = canvas.getContext('webgl2', OPTIONS); } catch { return null; }
  if (!gl || gl.isContextLost()) return null;
  if (!softwareGL(gl)) return gl;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return null;
}

// The renderer is shared by all chapters, but stays out of the initial bundle.
export const loadScenes = () => import('./scenes.js');
