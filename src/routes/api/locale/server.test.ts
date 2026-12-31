import { describe, expect, it, vi } from 'vitest';
import { POST } from './+server';
import { LOCALE_COOKIE_NAME, LOCALE_COOKIE_OPTIONS } from '$lib/i18n';

function invoke(opts: {
	body?: BodyInit | null;
	origin?: string | null;
	fetchSite?: string | null;
	contentType?: string | null;
	contentLength?: string | null;
	url?: string;
}) {
	const set = vi.fn();
	const headers = new Headers();
	if (opts.contentType !== null) {
		headers.set('content-type', opts.contentType ?? 'application/json');
	}
	if (opts.contentLength !== undefined && opts.contentLength !== null) {
		headers.set('content-length', opts.contentLength);
	}
	if (opts.origin !== undefined && opts.origin !== null) headers.set('origin', opts.origin);
	if (opts.fetchSite !== undefined && opts.fetchSite !== null) {
		headers.set('sec-fetch-site', opts.fetchSite);
	}
	const targetUrl = opts.url ?? 'https://memenow.xyz/api/locale';
	const request = new Request(targetUrl, {
		method: 'POST',
		headers,
		body: opts.body === undefined ? null : opts.body,
		...(opts.body instanceof ReadableStream ? { duplex: 'half' } : {})
	} as RequestInit);

	return {
		set,
		promise: POST({
			request,
			url: new URL(targetUrl),
			cookies: { set }
		} as unknown as Parameters<typeof POST>[0])
	};
}

describe('POST /api/locale', () => {
	it('sets server-owned HttpOnly locale cookie on same-origin allowlisted locale', async () => {
		const { set, promise } = invoke({
			body: JSON.stringify({ locale: 'fr' }),
			origin: 'https://memenow.xyz',
			fetchSite: 'same-origin'
		});
		const res = await promise;
		expect(res.status).toBe(204);
		expect(res.headers.get('cache-control')).toBe('no-store');
		expect(set).toHaveBeenCalledWith(LOCALE_COOKIE_NAME, 'fr', LOCALE_COOKIE_OPTIONS);
	});

	it('accepts single same-origin signal (Origin-only or Sec-Fetch-Site-only) and charset param', async () => {
		const originOnly = invoke({
			body: JSON.stringify({ locale: 'ja' }),
			origin: 'https://memenow.xyz',
			contentType: 'application/json; charset=utf-8'
		});
		expect((await originOnly.promise).status).toBe(204);
		expect(originOnly.set).toHaveBeenCalledWith(LOCALE_COOKIE_NAME, 'ja', LOCALE_COOKIE_OPTIONS);

		const fetchSiteOnly = invoke({
			body: JSON.stringify({ locale: 'zh-TW' }),
			fetchSite: 'same-origin'
		});
		expect((await fetchSiteOnly.promise).status).toBe(204);
		expect(fetchSiteOnly.set).toHaveBeenCalledWith(
			LOCALE_COOKIE_NAME,
			'zh-TW',
			LOCALE_COOKIE_OPTIONS
		);
	});

	it('rejects cross-origin, cross-site, conflicting, same-site, null-origin, or missing headers with 403', async () => {
		const cases = [
			{ origin: 'https://evil.example', fetchSite: 'cross-site' },
			{ origin: 'https://memenow.xyz', fetchSite: 'cross-site' },
			{ origin: 'https://evil.example', fetchSite: 'same-origin' },
			{ origin: 'https://sub.memenow.xyz', fetchSite: 'same-site' },
			{ origin: 'null', fetchSite: null },
			{}
		];
		for (const headers of cases) {
			const call = invoke({ body: JSON.stringify({ locale: 'fr' }), ...headers });
			const res = await call.promise;
			expect(res.status).toBe(403);
			expect(res.headers.get('cache-control')).toBe('no-store');
			expect(call.set).not.toHaveBeenCalled();
		}
	});

	it('rejects non-JSON Content-Type with 415', async () => {
		for (const contentType of ['text/plain', 'application/x-www-form-urlencoded', null]) {
			const call = invoke({
				body: JSON.stringify({ locale: 'fr' }),
				origin: 'https://memenow.xyz',
				fetchSite: 'same-origin',
				contentType
			});
			const res = await call.promise;
			expect(res.status).toBe(415);
			expect(call.set).not.toHaveBeenCalled();
		}
	});

	it('rejects oversized Content-Length and chunked streaming bodies above 256 bytes with 413', async () => {
		const declaredLarge = invoke({
			body: JSON.stringify({ locale: 'fr' }),
			origin: 'https://memenow.xyz',
			fetchSite: 'same-origin',
			contentLength: '1024'
		});
		expect((await declaredLarge.promise).status).toBe(413);
		expect(declaredLarge.set).not.toHaveBeenCalled();

		const invalidLength = invoke({
			body: JSON.stringify({ locale: 'fr' }),
			origin: 'https://memenow.xyz',
			fetchSite: 'same-origin',
			contentLength: 'not-a-number'
		});
		expect((await invalidLength.promise).status).toBe(413);

		const bigStream = new ReadableStream({
			start(controller) {
				controller.enqueue(new TextEncoder().encode('{"locale":"en","pad":"' + 'x'.repeat(300)));
				controller.close();
			}
		});
		const streamedLarge = invoke({
			body: bigStream,
			origin: 'https://memenow.xyz',
			fetchSite: 'same-origin'
		});
		expect((await streamedLarge.promise).status).toBe(413);
		expect(streamedLarge.set).not.toHaveBeenCalled();
	});

	it('rejects unknown, case-variant, non-object, or malformed payloads with 400', async () => {
		for (const badBody of [
			JSON.stringify({ locale: 'de' }),
			JSON.stringify({ locale: 'ZH' }),
			JSON.stringify({ locale: 'zh-tw' }),
			JSON.stringify({}),
			'null',
			'[]',
			'"en"',
			'not-json',
			''
		]) {
			const call = invoke({
				body: badBody,
				origin: 'https://memenow.xyz',
				fetchSite: 'same-origin'
			});
			expect((await call.promise).status).toBe(400);
			expect(call.set).not.toHaveBeenCalled();
		}
	});
});
