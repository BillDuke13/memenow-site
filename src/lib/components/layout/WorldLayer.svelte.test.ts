import type { Component } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import WorldLayer from './WorldLayer.svelte';

describe('WorldLayer progressive enhancement and failure isolation', () => {
	it('stays on static paint and never invokes lazy loader when WebGL2 is unavailable', async () => {
		const loader = vi.fn();
		const screen = await render(WorldLayer, {
			props: {
				probeWebGL: () => false,
				loader
			}
		});

		const root = (screen.container as HTMLElement).querySelector('.world-layer');
		expect(root?.getAttribute('data-world-state')).toBe('static');
		expect(loader).not.toHaveBeenCalled();
		expect(root?.querySelector('.world-layer__canvas')).toBeNull();
	});

	it('transitions to enhanced and mounts the lazy canvas when WebGL2 succeeds', async () => {
		const OkCanvas = (() => {}) as unknown as Component;
		const loader = vi.fn().mockResolvedValue({ default: OkCanvas });
		const screen = await render(WorldLayer, {
			props: {
				probeWebGL: () => true,
				loader
			}
		});

		await vi.waitFor(() => {
			const root = (screen.container as HTMLElement).querySelector('.world-layer');
			expect(root?.getAttribute('data-world-state')).toBe('enhanced');
		});
		expect((screen.container as HTMLElement).querySelector('.world-layer__canvas')).not.toBeNull();
		expect((screen.container as HTMLElement).querySelector('.world-layer__static')).not.toBeNull();
	});

	it('isolates rejected lazy module imports cleanly without unhandled rejections', async () => {
		const unhandled: unknown[] = [];
		const onUnhandled = (event: PromiseRejectionEvent) => unhandled.push(event.reason);
		window.addEventListener('unhandledrejection', onUnhandled);
		try {
			const loader = vi.fn().mockRejectedValue(new Error('ChunkLoadError: stale asset'));
			const screen = await render(WorldLayer, {
				props: {
					probeWebGL: () => true,
					loader
				}
			});
			await vi.waitFor(() => {
				const root = (screen.container as HTMLElement).querySelector('.world-layer');
				expect(root?.getAttribute('data-world-state')).toBe('failed');
			});
			expect(unhandled).toEqual([]);
			expect(
				(screen.container as HTMLElement).querySelector('.world-layer__static')
			).not.toBeNull();
			expect((screen.container as HTMLElement).querySelector('.world-layer__canvas')).toBeNull();
		} finally {
			window.removeEventListener('unhandledrejection', onUnhandled);
		}
	});

	it('isolates renderer initialization throws inside the Svelte error boundary', async () => {
		const ThrowingCanvas = (() => {
			throw new Error('WebGL2 context creation failed');
		}) as unknown as Component;
		const loader = vi.fn().mockResolvedValue({ default: ThrowingCanvas });
		const screen = await render(WorldLayer, {
			props: {
				probeWebGL: () => true,
				loader
			}
		});

		await vi.waitFor(() => {
			const root = (screen.container as HTMLElement).querySelector('.world-layer');
			expect(root?.getAttribute('data-world-state')).toBe('failed');
		});
		expect((screen.container as HTMLElement).querySelector('.world-layer__static')).not.toBeNull();
		expect((screen.container as HTMLElement).querySelector('.world-layer__canvas')).toBeNull();
	});

	it('fences late lazy import resolution after component unmount', async () => {
		let resolveImport!: (mod: { default: Component }) => void;
		const loader = vi.fn(
			() =>
				new Promise<{ default: Component }>((resolve) => {
					resolveImport = resolve;
				})
		);
		const screen = await render(WorldLayer, {
			props: {
				probeWebGL: () => true,
				loader
			}
		});
		expect(loader).toHaveBeenCalledTimes(1);
		screen.unmount();
		resolveImport({ default: (() => {}) as unknown as Component });
		await Promise.resolve();
		expect(document.querySelector('.world-layer__canvas')).toBeNull();
	});
});
