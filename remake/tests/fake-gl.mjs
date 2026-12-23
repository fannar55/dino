// A WebGL2 context that draws nothing, so three's own WebGLRenderer runs in Node: `built` counts the shader programs it links.
//
//   const { context, canvas, built } = fakeGl();
//   const renderer = new THREE.WebGLRenderer({ canvas, context });
//
//   fakeGl({ sideBySide: true })   as a driver that builds many at a time (KHR_parallel_shader_compile): a program is done once the
//                                  test adds it to `done`
export function fakeGl({ sideBySide = false } = {}) {
  const built = [], done = new Set();
  const numbers = new Map(); // a constant's name -> its number, each its own
  const named = new Map();
  const constant = name => {
    if (!numbers.has(name)) { numbers.set(name, 40000 + numbers.size); named.set(numbers.get(name), name); }
    return numbers.get(name);
  };
  const own = {
    getContextAttributes: () => ({ alpha: false, antialias: false, depth: true, stencil: false }),
    getExtension: name => (sideBySide && name === 'KHR_parallel_shader_compile' ? {} : null),
    getSupportedExtensions: () => [],
    getShaderPrecisionFormat: () => ({ rangeMin: 127, rangeMax: 127, precision: 23 }),
    getParameter(what) {
      const name = named.get(what) ?? '';
      if (name === 'VERSION') return 'WebGL 2.0 (none)';
      if (name === 'SHADING_LANGUAGE_VERSION') return 'WebGL GLSL ES 3.00 (none)';
      if (name === 'SCISSOR_BOX' || name === 'VIEWPORT') return [0, 0, 300, 150];
      return name.startsWith('MAX_') ? 4096 : null;
    },
    getProgramParameter: (program, what) => (what === 0x91b1 ? done.has(program) : /ACTIVE_/.test(named.get(what) ?? '') ? 0 : true), // (COMPLETION_STATUS_KHR)
    getShaderParameter: () => true,
    getProgramInfoLog: () => '',
    getShaderInfoLog: () => '',
    checkFramebufferStatus: () => constant('FRAMEBUFFER_COMPLETE'),
    linkProgram(program) { built.push(program); },
    isContextLost: () => false,
  };
  const context = new Proxy(own, {
    get: (target, name) => target[name] ?? (/^[A-Z][A-Z0-9_]*$/.test(String(name)) ? constant(name) : () => ({})),
    has: () => true,
  });
  const canvas = { width: 300, height: 150, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => context };
  return { context, canvas, built, done };
}
