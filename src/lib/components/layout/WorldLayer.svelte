<script lang="ts">
	// The Threlte canvas (and all of three.js) is imported lazily and client-only,
	// so three never enters the SSR / Workers bundle. SSR, WebGL1-only or
	// no-WebGL browsers, stale/failed lazy imports, renderer init failures, and
	// the first paint before the chunk loads all stay on the static painted layer
	// below without surfacing unhandled rejections or breaking page navigation.
	import { browser } from '$app/environment';
	import type { Component } from 'svelte';
	import { onMount } from 'svelte';
	import { detectWebGL } from '$lib/utils/webgl';

	type WorldCanvasComponent = Component<{ onError?: () => void }>;
	type WorldState = 'static' | 'loading' | 'enhanced' | 'failed';

	let {
		loader,
		probeWebGL = detectWebGL
	}: {
		loader?: () => Promise<{ default: WorldCanvasComponent }>;
		probeWebGL?: () => boolean;
	} = $props();

	let WorldCanvas = $state<WorldCanvasComponent | null>(null);
	let worldState = $state<WorldState>('static');

	function handleCanvasError(): void {
		WorldCanvas = null;
		worldState = 'failed';
	}

	onMount(() => {
		if (!browser) return;
		let cancelled = false;
		if (!probeWebGL()) {
			worldState = 'static';
			return;
		}
		worldState = 'loading';
		const loadCanvas = loader ?? (() => import('./WorldCanvas.svelte'));
		void loadCanvas()
			.then((mod) => {
				if (cancelled) return;
				WorldCanvas = mod.default;
				worldState = 'enhanced';
			})
			.catch(() => {
				if (cancelled) return;
				WorldCanvas = null;
				worldState = 'failed';
			});

		return () => {
			cancelled = true;
		};
	});
</script>

<!--
	Persistent ink-wash world behind every route: a static painted fallback, an
	optional WebGL2 parallax canvas (client-only), and a static film grain that
	gives flat surfaces a printed tooth. Decorative and non-interactive — hidden
	from assistive tech. Mounted once in AppShell so the whole site reads as one
	continuous world; the root layout drives the canvas parallax through the
	--world-scroll custom property (reduced motion pins it at rest). The grain is
	static and sits below all text.
-->
<div class="world-layer" data-world-state={worldState} aria-hidden="true">
	<div class="world-layer__static"></div>
	{#if browser && worldState === 'enhanced' && WorldCanvas}
		<div class="world-layer__canvas">
			<svelte:boundary onerror={handleCanvasError}>
				<WorldCanvas onError={handleCanvasError} />
				{#snippet failed()}
					<!-- Stay on the static painted atmosphere when WebGL initialization fails. -->
				{/snippet}
			</svelte:boundary>
		</div>
	{/if}
	<div class="world-layer__grain"></div>
</div>
