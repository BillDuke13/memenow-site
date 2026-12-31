<script lang="ts">
	import { onMount } from 'svelte';
	import { prefersReducedMotion, startLenis, stopLenis } from '$lib/utils/motion';
	import { useMessages } from '$lib/i18n';

	const messages = useMessages();
	const labels = $derived(messages().common.motion);

	// `data-motion` on <html> represents an explicit site override ('full' or
	// 'reduced'). When absent, the page follows the OS `prefers-reduced-motion`
	// media query live across CSS (`:root:not([data-motion])`), `prefersReducedMotion()`,
	// WorldScene, and Lenis. Clicking this control writes an explicit override so
	// deliberate user intent stays sticky across OS changes.
	let reduced = $state(false);

	onMount(() => {
		reduced = prefersReducedMotion();

		const media = window.matchMedia('(prefers-reduced-motion: reduce)');
		const onMediaChange = (event: MediaQueryListEvent) => {
			if (document.documentElement.hasAttribute('data-motion')) return;
			reduced = event.matches;
			if (reduced) {
				stopLenis();
			} else {
				void startLenis();
			}
		};
		media.addEventListener('change', onMediaChange);
		return () => media.removeEventListener('change', onMediaChange);
	});

	function toggle(): void {
		reduced = !reduced;
		const value = reduced ? 'reduced' : 'full';
		document.documentElement.setAttribute('data-motion', value);
		try {
			localStorage.setItem('memenow.motion', value);
		} catch {
			// Ignore storage failures (private mode, blocked storage).
		}
		// Lenis is the one motion that lives outside CSS, so drive it directly.
		// startLenis re-checks the gate (now 'full') before booting; both are
		// idempotent on the shared singleton.
		if (reduced) {
			stopLenis();
		} else {
			void startLenis();
		}
	}
</script>

<button
	type="button"
	class="c-icon-switch"
	aria-label={reduced ? labels.allow : labels.reduce}
	onclick={toggle}
>
	{#if reduced}
		<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path d="M1 8h14" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" />
		</svg>
	{:else}
		<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path
				d="M1 8h4l2-4 2 8 2-4h4"
				stroke="currentColor"
				stroke-width="1.25"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
	{/if}
</button>
