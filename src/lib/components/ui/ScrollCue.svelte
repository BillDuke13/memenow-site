<script lang="ts">
	import { replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { focusHashTarget, scrollToTarget } from '$lib/utils/motion';

	let { href, label }: { href: string; label: string } = $props();

	function handleClick(event: MouseEvent) {
		// Preserve native browser behavior for canceled, non-primary, or modified
		// activations (Cmd/Ctrl/Shift/Alt click, middle-click).
		if (
			event.defaultPrevented ||
			event.button !== 0 ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey
		) {
			return;
		}
		if (!href.startsWith('#')) return;
		if (!scrollToTarget(href)) return;

		event.preventDefault();
		focusHashTarget(href);
		const nextState: App.PageState = {
			...(page.state ?? {}),
			scrollHash: href,
			scrollHashFromUrl: page.url?.href ?? window.location.href
		};
		try {
			// Use SvelteKit's shallow-routing helper so internal history metadata
			// (Back/Forward indices and page state) stays intact. Recording both
			// `scrollHash` and `scrollHashFromUrl` lets locale switchers react to
			// shallow updates and yield immediately to subsequent native `#toc`
			// hash navigations that mutate `page.url`.
			replaceState(href, nextState);
		} catch {
			// Standalone component tests mount outside a booted SvelteKit router;
			// preserve any existing history.state instead of overwriting with null.
			const fallbackState =
				window.history.state && typeof window.history.state === 'object'
					? {
							...window.history.state,
							scrollHash: href,
							scrollHashFromUrl: nextState.scrollHashFromUrl
						}
					: { scrollHash: href, scrollHashFromUrl: nextState.scrollHashFromUrl };
			window.history.replaceState(fallbackState, '', href);
		}
	}
</script>

<a class="c-scroll-cue" {href} aria-label={label} onclick={handleClick}>
	<svg
		class="c-scroll-cue__icon"
		viewBox="0 0 24 32"
		width="20"
		height="26"
		fill="none"
		aria-hidden="true"
	>
		<line
			class="c-scroll-cue__stem"
			x1="12"
			y1="2"
			x2="12"
			y2="24"
			stroke="currentColor"
			stroke-width="1.25"
			stroke-linecap="round"
		/>
		<path
			class="c-scroll-cue__chevron"
			d="M6.5 19.5 12 25l5.5-5.5"
			stroke="currentColor"
			stroke-width="1.25"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	</svg>
</a>
