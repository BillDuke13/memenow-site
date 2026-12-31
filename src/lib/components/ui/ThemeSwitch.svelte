<script lang="ts">
	import { onMount } from 'svelte';
	import { useMessages } from '$lib/i18n';
	import {
		applyEffectiveTheme,
		THEME_STORAGE_KEY,
		type Theme,
		type ThemeSource
	} from '$lib/utils/theme';

	const messages = useMessages();
	const labels = $derived(messages().common.theme);
	let theme = $state<Theme>('light');

	// app.html boot script seeds `data-theme`, `data-theme-source`, and
	// `<meta name="theme-color">` before first paint. Sync once on mount, track
	// OS `prefers-color-scheme` changes while following system (`source !== 'user'`),
	// and keep explicit manual toggles sticky across OS theme flips.
	onMount(() => {
		const root = document.documentElement;
		const current = root.getAttribute('data-theme');
		const sourceAttr = root.getAttribute('data-theme-source');
		let stored: string | null = null;
		try {
			stored = localStorage.getItem(THEME_STORAGE_KEY);
		} catch {
			// Ignore storage read failures (private mode, blocked storage).
		}
		const media = window.matchMedia('(prefers-color-scheme: dark)');
		const explicitStored = stored === 'light' || stored === 'dark' ? stored : null;
		const source: ThemeSource = sourceAttr === 'user' || explicitStored ? 'user' : 'system';
		if (explicitStored) {
			theme = explicitStored;
		} else if (source === 'system' && sourceAttr !== 'system') {
			theme = media.matches ? 'dark' : 'light';
		} else {
			theme = current === 'dark' ? 'dark' : 'light';
		}
		applyEffectiveTheme(theme, source);

		const onMediaChange = (event: MediaQueryListEvent) => {
			if (document.documentElement.getAttribute('data-theme-source') === 'user') return;
			theme = event.matches ? 'dark' : 'light';
			applyEffectiveTheme(theme, 'system');
		};
		media.addEventListener('change', onMediaChange);
		return () => media.removeEventListener('change', onMediaChange);
	});

	function toggle(): void {
		theme = theme === 'light' ? 'dark' : 'light';
		applyEffectiveTheme(theme, 'user');
		try {
			localStorage.setItem(THEME_STORAGE_KEY, theme);
		} catch {
			// Ignore storage failures (private mode, blocked storage) — session choice stays active.
		}
	}
</script>

<button
	type="button"
	class="c-icon-switch"
	aria-label={theme === 'dark' ? labels.switchToLight : labels.switchToDark}
	onclick={toggle}
>
	{#if theme === 'dark'}
		<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<circle cx="8" cy="8" r="3.4" stroke="currentColor" stroke-width="1.25" />
			<path
				d="M8 1.5v1.6M8 12.9v1.6M14.5 8h-1.6M3.1 8H1.5M12.6 3.4l-1.13 1.13M4.53 11.47L3.4 12.6M12.6 12.6l-1.13-1.13M4.53 4.53L3.4 3.4"
				stroke="currentColor"
				stroke-width="1.25"
				stroke-linecap="round"
			/>
		</svg>
	{:else}
		<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path
				d="M13 9a5 5 0 1 1-6-6 4 4 0 0 0 6 6Z"
				stroke="currentColor"
				stroke-width="1.25"
				stroke-linejoin="round"
			/>
		</svg>
	{/if}
</button>
