export type Theme = 'light' | 'dark';
export type ThemeSource = 'user' | 'system';

export const THEME_STORAGE_KEY = 'memenow.theme';

export const THEME_COLORS: Readonly<Record<Theme, string>> = {
	light: '#f2f5f9',
	dark: '#0e1523'
};

/**
 * Keep `<meta name="theme-color">` aligned with the effective site theme so
 * browser chrome matches explicit user selections even when they differ from
 * the OS color scheme. Updates all existing theme-color meta tags in place (or
 * creates one if absent, e.g. in isolated test harnesses).
 */
export function syncThemeColorMeta(theme: Theme): void {
	if (typeof document === 'undefined') return;
	const color = THEME_COLORS[theme];
	const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
	if (metas.length === 0) {
		const meta = document.createElement('meta');
		meta.name = 'theme-color';
		meta.content = color;
		document.head.appendChild(meta);
		return;
	}
	for (const meta of metas) {
		meta.setAttribute('content', color);
	}
}

/**
 * Apply one effective appearance across the document theme attribute, source
 * provenance, CSS `color-scheme` (driven via `:root[data-theme]`), and
 * browser `theme-color` hint.
 */
export function applyEffectiveTheme(theme: Theme, source: ThemeSource): void {
	if (typeof document === 'undefined') return;
	document.documentElement.setAttribute('data-theme', theme);
	document.documentElement.setAttribute('data-theme-source', source);
	syncThemeColorMeta(theme);
}
