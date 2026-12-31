<script lang="ts">
	import { page } from '$app/state';
	import { getHomeLink, getPrimaryNav, type NavLink } from '$lib/data/navigation';
	import {
		LOCALE_META,
		resolveActiveHash,
		SUPPORTED_LOCALES,
		switchLocalePath,
		useLocale,
		useMessages
	} from '$lib/i18n';
	import ThemeSwitch from '$lib/components/ui/ThemeSwitch.svelte';
	import MotionSwitch from '$lib/components/ui/MotionSwitch.svelte';
	import LocaleSwitch from '$lib/components/ui/LocaleSwitch.svelte';

	const locale = useLocale();
	const messages = useMessages();
	const current = $derived(locale());
	const common = $derived(messages().common);
	const home = $derived(getHomeLink(current, common));
	const nav = $derived(getPrimaryNav(current, common));

	const activeHash = $derived(resolveActiveHash(page.url, page.state));
	const localeOptions = $derived(
		SUPPORTED_LOCALES.map((target) => ({
			locale: target,
			href: switchLocalePath(page.url.pathname, page.url.search, target, activeHash),
			name: LOCALE_META[target].nativeName,
			hreflang: LOCALE_META[target].hreflang,
			lang: LOCALE_META[target].htmlLang
		}))
	);

	const normalizedPathname = $derived(page.url.pathname.replace(/\/+$/, '') || '/');

	function matches(path: string, pathname: string): boolean {
		// The locale root is the home link — exact match only, or it would be
		// "current" on every page of that locale.
		if (path === home.href) return pathname === path;
		return pathname === path || pathname.startsWith(`${path}/`);
	}

	function isExactPage(link: NavLink): boolean {
		return normalizedPathname === link.href;
	}

	function isActiveSection(link: NavLink): boolean {
		const candidates = link.match ?? [link.href];
		return candidates.some((p) => matches(p, normalizedPathname));
	}
</script>

<nav class="c-dock" aria-label={common.navAriaLabel}>
	<a class="c-dock__brand" href={home.href} aria-label={common.brandHomeAriaLabel}>
		<picture>
			<source type="image/avif" srcset="/brand/mark.avif 1x, /brand/mark@2x.avif 2x" />
			<source type="image/webp" srcset="/brand/mark.webp 1x, /brand/mark@2x.webp 2x" />
			<img
				src="/brand/mark.png"
				srcset="/brand/mark@2x.png 2x"
				alt=""
				width="24"
				height="24"
				loading="eager"
				decoding="async"
			/>
		</picture>
	</a>

	<span class="c-dock__divider" aria-hidden="true"></span>

	<a
		class="c-dock__item"
		href={home.href}
		aria-current={isExactPage(home) ? 'page' : undefined}
		data-active={isActiveSection(home) ? 'true' : undefined}
	>
		{home.label}
	</a>
	{#each nav as link (link.href)}
		<a
			class="c-dock__item"
			href={link.href}
			aria-current={isExactPage(link) ? 'page' : undefined}
			data-active={isActiveSection(link) ? 'true' : undefined}
		>
			{link.label}
		</a>
	{/each}

	<span class="c-dock__divider" aria-hidden="true"></span>

	<LocaleSwitch
		{current}
		currentLabel={LOCALE_META[current].shortLabel}
		label={common.language.menuLabel}
		options={localeOptions}
	/>
	<ThemeSwitch />
	<MotionSwitch />
</nav>
