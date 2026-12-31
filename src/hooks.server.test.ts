import { describe, expect, it, vi } from 'vitest';
import { handle } from './hooks.server';
import { LOCALE_COOKIE_NAME, LOCALE_COOKIE_OPTIONS } from '$lib/i18n';

function createEvent(opts: {
	url: string;
	cookieLocale?: string;
	acceptLanguage?: string;
	isDataRequest?: boolean;
}) {
	const set = vi.fn();
	const cookies = {
		get: (name: string) => (name === LOCALE_COOKIE_NAME ? opts.cookieLocale : undefined),
		set
	};
	const headers = new Headers();
	if (opts.acceptLanguage) headers.set('accept-language', opts.acceptLanguage);
	return {
		event: {
			url: new URL(opts.url),
			cookies,
			request: new Request(opts.url, { headers }),
			isDataRequest: opts.isDataRequest ?? false,
			locals: {} as App.Locals
		},
		set
	};
}

describe('hooks.server handle', () => {
	it('adds private, no-store and Vary headers on visitor-negotiated 302 redirects', async () => {
		const { event } = createEvent({
			url: 'https://memenow.xyz/',
			acceptLanguage: 'ja-JP,ja;q=0.9'
		});
		const resolve = vi.fn();

		const response = await handle({
			event: event as unknown as Parameters<typeof handle>[0]['event'],
			resolve
		});

		expect(resolve).not.toHaveBeenCalled();
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe('/ja');
		expect(response.headers.get('cache-control')).toBe('private, no-store');
		expect(response.headers.get('vary')).toBe('Accept-Language, Cookie');
	});

	it('redirects unprefixed retired paths deterministically via 301 without baking visitor locale', async () => {
		const { event } = createEvent({
			url: 'https://memenow.xyz/products/quant',
			cookieLocale: 'fr',
			acceptLanguage: 'ja-JP'
		});
		const resolve = vi.fn();

		await expect(
			handle({
				event: event as unknown as Parameters<typeof handle>[0]['event'],
				resolve
			})
		).rejects.toMatchObject({ status: 301, location: '/products' });
		expect(resolve).not.toHaveBeenCalled();
	});

	it('persists HttpOnly locale cookie on full document requests but skips hover data requests', async () => {
		const doc = createEvent({ url: 'https://memenow.xyz/fr/products', isDataRequest: false });
		const resolve = vi.fn(async (_e, opts) => {
			const html = opts?.transformPageChunk
				? opts.transformPageChunk({
						html: '<html lang="en" data-route-family="pending"></html>',
						done: true
					})
				: '';
			return new Response(html);
		});

		const res = await handle({
			event: doc.event as unknown as Parameters<typeof handle>[0]['event'],
			resolve
		});
		expect(doc.set).toHaveBeenCalledWith(LOCALE_COOKIE_NAME, 'fr', LOCALE_COOKIE_OPTIONS);
		expect(await res.text()).toBe('<html lang="fr" data-route-family="threshold"></html>');

		const hover = createEvent({ url: 'https://memenow.xyz/ja/products', isDataRequest: true });
		await handle({
			event: hover.event as unknown as Parameters<typeof handle>[0]['event'],
			resolve
		});
		expect(hover.set).not.toHaveBeenCalled();
	});
});
