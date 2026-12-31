/**
 * WebGL2 availability probe.
 *
 * Gates the Threlte ink-wash world: pinned Three.js (r184+) requires WebGL2 and
 * throws on WebGL1-only devices. When WebGL2 is unavailable, three.js is never
 * imported and the static painted atmosphere remains active. The probe releases
 * its temporary context immediately via `WEBGL_lose_context` so it does not
 * consume a live context slot.
 */
export function detectWebGL(): boolean {
	if (typeof window === 'undefined' || typeof document === 'undefined') return false;
	if (!window.WebGL2RenderingContext) return false;
	try {
		const canvas = document.createElement('canvas');
		const gl = canvas.getContext('webgl2');
		if (!gl) return false;
		gl.getExtension('WEBGL_lose_context')?.loseContext();
		return true;
	} catch {
		return false;
	}
}
