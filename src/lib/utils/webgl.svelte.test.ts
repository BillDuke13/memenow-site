import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectWebGL } from './webgl';

describe('detectWebGL (WebGL2 capability gate)', () => {
	const originalCreateElement = document.createElement.bind(document);

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('returns false when only WebGL1 is available and never probes webgl1', () => {
		const getContext = vi.fn((type: string) => (type === 'webgl' ? {} : null));
		vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
			if (tag === 'canvas') return { getContext } as unknown as HTMLCanvasElement;
			return originalCreateElement(tag);
		}) as typeof document.createElement);

		expect(detectWebGL()).toBe(false);
		expect(getContext).toHaveBeenCalledWith('webgl2');
		expect(getContext).not.toHaveBeenCalledWith('webgl');
	});

	it('returns true for WebGL2 and releases the probe context immediately', () => {
		const loseContext = vi.fn();
		const gl = {
			getExtension: vi.fn((name: string) =>
				name === 'WEBGL_lose_context' ? { loseContext } : null
			)
		};
		const getContext = vi.fn((type: string) => (type === 'webgl2' ? gl : null));
		vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
			if (tag === 'canvas') return { getContext } as unknown as HTMLCanvasElement;
			return originalCreateElement(tag);
		}) as typeof document.createElement);

		expect(detectWebGL()).toBe(true);
		expect(gl.getExtension).toHaveBeenCalledWith('WEBGL_lose_context');
		expect(loseContext).toHaveBeenCalledTimes(1);
	});

	it('returns false safely when context creation throws', () => {
		vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
			if (tag === 'canvas') {
				return {
					getContext: () => {
						throw new Error('GPU blocked');
					}
				} as unknown as HTMLCanvasElement;
			}
			return originalCreateElement(tag);
		}) as typeof document.createElement);

		expect(detectWebGL()).toBe(false);
	});
});
