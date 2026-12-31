import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { createI18nContext } from '$lib/i18n';
import { en } from '$lib/i18n/dictionaries/en';

const mockPage = vi.hoisted(() => ({
	url: new URL('https://memenow.xyz/en')
}));

vi.mock('$app/state', () => ({
	page: mockPage
}));

import FloatingDock from './FloatingDock.svelte';

const context = createI18nContext({ locale: () => 'en', messages: () => en });

describe('FloatingDock section highlight vs aria-current="page"', () => {
	beforeEach(() => {
		mockPage.url = new URL('https://memenow.xyz/en');
	});

	it('sets aria-current="page" and data-active="true" only on exact page matches', async () => {
		mockPage.url = new URL('https://memenow.xyz/en/terms');
		const screen = await render(FloatingDock, { context });

		const legal = screen.getByRole('link', { name: 'Legal' }).element();
		expect(legal.getAttribute('aria-current')).toBe('page');
		expect(legal.getAttribute('data-active')).toBe('true');

		const currentItems = (screen.container as HTMLElement).querySelectorAll(
			'[aria-current="page"]'
		);
		expect(currentItems).toHaveLength(1);
	});

	it('highlights the active section without a false aria-current="page" on sub-routes (/privacy, /products/yinyang)', async () => {
		mockPage.url = new URL('https://memenow.xyz/en/privacy');
		const privacyScreen = await render(FloatingDock, { context });
		const legal = privacyScreen.getByRole('link', { name: 'Legal' }).element();
		expect(legal.getAttribute('data-active')).toBe('true');
		expect(legal.getAttribute('aria-current')).toBeNull();
		privacyScreen.unmount();

		mockPage.url = new URL('https://memenow.xyz/en/products/yinyang');
		const yinyangScreen = await render(FloatingDock, { context });
		const products = yinyangScreen.getByRole('link', { name: 'Products' }).element();
		expect(products.getAttribute('data-active')).toBe('true');
		expect(products.getAttribute('aria-current')).toBeNull();
	});

	it('marks no dock item active or current on an unknown route', async () => {
		mockPage.url = new URL('https://memenow.xyz/en/nonexistent');
		const screen = await render(FloatingDock, { context });
		const container = screen.container as HTMLElement;
		expect(container.querySelectorAll('.c-dock__item[aria-current="page"]')).toHaveLength(0);
		expect(container.querySelectorAll('.c-dock__item[data-active="true"]')).toHaveLength(0);
	});
});
