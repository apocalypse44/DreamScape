// Graphics quality (the Settings panel's Graphics choice). Low drops the sun's shadow pass and lets the resolution
// fall below the screen's own; it is what integrated GPUs need (playtests: Intel UHD ran at 11-28 FPS).
// 'auto' starts Low on a GPU known to be weak, and otherwise steps down once if play stays under 30 FPS.
const WEAK = /\bU?HD Graphics\b/i;
const SOFTWARE = /basic render|swiftshader|llvmpipe|software/i;

export const isSoftware = gpu => SOFTWARE.test(gpu);
export const startsLow = (setting, gpu) => setting === 'low' || (setting !== 'high' && (WEAK.test(gpu) || SOFTWARE.test(gpu)));

export function gpuName(gl) {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
}

export function createQuality({ renderer, sun, resolution, settings, dpr = devicePixelRatio, onStepDown }) {
  const gpu = gpuName(renderer.getContext());
  let low = null, setting = settings.get('graphics');
  function apply(next) {
    if (next === low) return;
    low = next;
    sun.castShadow = !low; // the lights' state changes, so three.js recompiles lit materials without the shadow lookup
    resolution.limits(low ? { max: Math.min(dpr, 1), min: 0.6 } : { max: Math.min(dpr, 1.75), min: Math.min(dpr, 1) });
  }
  apply(startsLow(setting, gpu));
  settings.onChange(v => {
    if (v.graphics === setting) return;
    setting = v.graphics; apply(startsLow(setting, gpu));
  });
  return {
    gpu,
    get low() { return low; },
    /** Each frame in play: auto steps down once, after 6 s too slow to play well. */
    update() {
      if (low || setting !== 'auto' || resolution.struggling < 6) return;
      apply(true); onStepDown?.();
    },
  };
}
