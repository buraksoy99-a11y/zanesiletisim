// The 3D phone needs a real GPU. A software renderer (SwiftShader, llvmpipe, WARP…) freezes the page while the scene
// is built and stutters afterwards, so it counts as "no WebGL" and the visitor keeps the still images.
// Checked before Three.js is downloaded.
const OPTIONS = {alpha:true, antialias:true, depth:true, stencil:false, premultipliedAlpha:true, powerPreference:'high-performance', failIfMajorPerformanceCaveat:true};
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

function isSoftware(gl) {
  let name = String(gl.getParameter(gl.RENDERER));
  // Chromium and WebKit mask the name; the real one is behind an extension (Firefox answers directly).
  if (name === 'WebKit WebGL') {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    if (info) name = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  }
  return SOFTWARE.test(name);
}

export function getContext(canvas) {
  let gl;
  try { gl = canvas.getContext('webgl2', OPTIONS); } catch { return null; }
  return gl && !gl.isContextLost() && !isSoftware(gl) ? gl : null;
}
