import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { createI18nContext } from '$lib/i18n';
import { zh } from '$lib/i18n/dictionaries/zh';
import { THEME_COLORS, THEME_STORAGE_KEY } from '$lib/utils/theme';
import ThemeSwitch from './ThemeSwitch.svelte';

const context = createI18nContext({ locale: () => 'zh', messages: () => zh });

describe('ThemeSwitch', () => {
	let originalMatchMedia: typeof window.matchMedia;
	let lightMeta: HTMLMetaElement;
	let darkMeta: HTMLMetaElement;

	beforeEach(() => {
		originalMatchMedia = window.matchMedia;
		document.documentElement.setAttribute('data-theme', 'light');
		document.documentElement.setAttribute('data-theme-source', 'system');
		localStorage.removeItem(THEME_STORAGE_KEY);
		document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
		lightMeta = document.createElement('meta');
		lightMeta.name = 'theme-color';
		lightMeta.media = '(prefers-color-scheme: light)';
		lightMeta.content = THEME_COLORS.light;
		darkMeta = document.createElement('meta');
		darkMeta.name = 'theme-color';
		darkMeta.media = '(prefers-color-scheme: dark)';
		darkMeta.content = THEME_COLORS.dark;
		document.head.appendChild(lightMeta);
		document.head.appendChild(darkMeta);
	});

	afterEach(() => {
		window.matchMedia = originalMatchMedia;
		document.documentElement.setAttribute('data-theme', 'light');
		document.documentElement.removeAttribute('data-theme-source');
		localStorage.removeItem(THEME_STORAGE_KEY);
		lightMeta.remove();
		darkMeta.remove();
	});

	it('mirrors the document theme on mount and syncs theme-color metadata', async () => {
		document.documentElement.setAttribute('data-theme', 'dark');
		const screen = await render(ThemeSwitch, { context });
		await expect.element(screen.getByLabelText('切换至明亮主题')).toBeInTheDocument();
		expect(lightMeta.getAttribute('content')).toBe(THEME_COLORS.dark);
		expect(darkMeta.getAttribute('content')).toBe(THEME_COLORS.dark);
	});

	it('toggles to dark on click, marks user source, updates theme-color, and persists', async () => {
		const screen = await render(ThemeSwitch, { context });
		const button = screen.getByLabelText('切换至暗色主题');
		await button.click();
		expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
		expect(document.documentElement.getAttribute('data-theme-source')).toBe('user');
		expect(lightMeta.getAttribute('content')).toBe(THEME_COLORS.dark);
		expect(darkMeta.getAttribute('content')).toBe(THEME_COLORS.dark);
		expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
		await expect.element(screen.getByLabelText('切换至明亮主题')).toBeInTheDocument();
	});

	it('toggles back to light on a second click and restores light theme-color', async () => {
		const screen = await render(ThemeSwitch, { context });
		await screen.getByLabelText('切换至暗色主题').click();
		await screen.getByLabelText('切换至明亮主题').click();
		expect(document.documentElement.getAttribute('data-theme')).toBe('light');
		expect(lightMeta.getAttribute('content')).toBe(THEME_COLORS.light);
		expect(darkMeta.getAttribute('content')).toBe(THEME_COLORS.light);
		expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
	});

	it('follows live OS color-scheme changes while unoverridden, then stays sticky after click', async () => {
		const listeners = new Set<(event: MediaQueryListEvent) => void>();
		window.matchMedia = vi.fn(
			(query: string) =>
				({
					matches: false,
					media: query,
					onchange: null,
					addListener: () => {},
					removeListener: () => {},
					addEventListener: (_type: string, cb: EventListenerOrEventListenerObject) => {
						if (typeof cb === 'function') listeners.add(cb as (e: MediaQueryListEvent) => void);
					},
					removeEventListener: (_type: string, cb: EventListenerOrEventListenerObject) => {
						if (typeof cb === 'function') listeners.delete(cb as (e: MediaQueryListEvent) => void);
					},
					dispatchEvent: () => false
				}) as MediaQueryList
		) as typeof window.matchMedia;

		const screen = await render(ThemeSwitch, { context });
		for (const cb of listeners) cb({ matches: true } as MediaQueryListEvent);

		expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
		expect(document.documentElement.getAttribute('data-theme-source')).toBe('system');
		expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
		expect(lightMeta.getAttribute('content')).toBe(THEME_COLORS.dark);
		await expect.element(screen.getByLabelText('切换至明亮主题')).toBeInTheDocument();

		// Explicit user click locks source='user' so subsequent OS flips do not override.
		await screen.getByLabelText('切换至明亮主题').click();
		for (const cb of listeners) cb({ matches: true } as MediaQueryListEvent);
		expect(document.documentElement.getAttribute('data-theme')).toBe('light');
		expect(document.documentElement.getAttribute('data-theme-source')).toBe('user');
	});

	it('resolves dark OS theme and theme-color when localStorage.getItem throws and boot source is absent', async () => {
		document.documentElement.setAttribute('data-theme', 'light');
		document.documentElement.removeAttribute('data-theme-source');
		const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new DOMException('Storage disabled', 'SecurityError');
		});
		window.matchMedia = vi.fn(
			(query: string) =>
				({
					matches: query === '(prefers-color-scheme: dark)',
					media: query,
					onchange: null,
					addListener: () => {},
					removeListener: () => {},
					addEventListener: () => {},
					removeEventListener: () => {},
					dispatchEvent: () => false
				}) as MediaQueryList
		) as typeof window.matchMedia;

		try {
			const screen = await render(ThemeSwitch, { context });
			expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
			expect(document.documentElement.getAttribute('data-theme-source')).toBe('system');
			expect(lightMeta.getAttribute('content')).toBe(THEME_COLORS.dark);
			expect(darkMeta.getAttribute('content')).toBe(THEME_COLORS.dark);
			await expect.element(screen.getByLabelText('切换至明亮主题')).toBeInTheDocument();
		} finally {
			getItem.mockRestore();
		}
	});

	it('still flips the document theme and meta hint when localStorage.setItem throws', async () => {
		const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new DOMException('Quota exceeded', 'QuotaExceededError');
		});
		try {
			const screen = await render(ThemeSwitch, { context });
			await screen.getByLabelText('切换至暗色主题').click();
			expect(setItem).toHaveBeenCalledWith(THEME_STORAGE_KEY, 'dark');
			expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
			expect(document.documentElement.getAttribute('data-theme-source')).toBe('user');
			expect(lightMeta.getAttribute('content')).toBe(THEME_COLORS.dark);
			await expect.element(screen.getByLabelText('切换至明亮主题')).toBeInTheDocument();
		} finally {
			setItem.mockRestore();
		}
	});
});
