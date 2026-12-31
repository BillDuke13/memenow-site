import type { RequestHandler } from './$types';
import { isLocaleSegment, LOCALE_COOKIE_NAME, LOCALE_COOKIE_OPTIONS } from '$lib/i18n';

const MAX_BODY_BYTES = 256;

async function readBoundedText(request: Request, maxBytes: number): Promise<string | 'too_large'> {
	if (!request.body) return '';
	const reader = request.body.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;

	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			if (!value) continue;
			total += value.byteLength;
			if (total > maxBytes) {
				await reader.cancel();
				return 'too_large';
			}
			chunks.push(value);
		}
	} finally {
		reader.releaseLock();
	}

	const merged = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		merged.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return new TextDecoder().decode(merged);
}

/**
 * Same-origin endpoint for committed SPA locale switches. Full document loads
 * already persist `memenow.locale` inside `hooks.server.ts`, while client-side
 * language switches only fetch `__data.json` (where `isDataRequest` skips
 * cookie writes so hover-preloading cannot hijack the preference). Calling this
 * endpoint from `afterNavigate` keeps the cookie server-owned and `HttpOnly`
 * without breaking SPA transitions or scroll preservation.
 */
export const POST: RequestHandler = async ({ request, url, cookies }) => {
	const fetchSite = request.headers.get('sec-fetch-site');
	const origin = request.headers.get('origin');
	const hasSameOriginFetchSite = fetchSite === 'same-origin';
	const hasSameOriginHeader = origin !== null && origin === url.origin;

	if (
		(fetchSite !== null && !hasSameOriginFetchSite) ||
		(origin !== null && !hasSameOriginHeader)
	) {
		return new Response(null, { status: 403, headers: { 'cache-control': 'no-store' } });
	}
	if (!hasSameOriginFetchSite && !hasSameOriginHeader) {
		return new Response(null, { status: 403, headers: { 'cache-control': 'no-store' } });
	}

	const mediaType = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
	if (mediaType !== 'application/json') {
		return new Response(null, { status: 415, headers: { 'cache-control': 'no-store' } });
	}

	const contentLength = request.headers.get('content-length');
	if (contentLength !== null) {
		if (!/^\d+$/.test(contentLength.trim()) || Number(contentLength) > MAX_BODY_BYTES) {
			return new Response(null, { status: 413, headers: { 'cache-control': 'no-store' } });
		}
	}

	const raw = await readBoundedText(request, MAX_BODY_BYTES);
	if (raw === 'too_large') {
		return new Response(null, { status: 413, headers: { 'cache-control': 'no-store' } });
	}

	let body: unknown;
	try {
		body = JSON.parse(raw);
	} catch {
		return new Response(null, { status: 400, headers: { 'cache-control': 'no-store' } });
	}

	const locale =
		typeof body === 'object' && body !== null && !Array.isArray(body) && 'locale' in body
			? (body as { locale?: unknown }).locale
			: undefined;

	if (typeof locale !== 'string' || !isLocaleSegment(locale)) {
		return new Response(null, { status: 400, headers: { 'cache-control': 'no-store' } });
	}

	cookies.set(LOCALE_COOKIE_NAME, locale, LOCALE_COOKIE_OPTIONS);
	return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
};
