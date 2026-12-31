import { building } from '$app/environment';
import { redirect, type Handle } from '@sveltejs/kit';
import { resolveRouteFamily } from '$lib/utils/route-family';
import {
	decideLocaleRedirect,
	LOCALE_COOKIE_NAME,
	LOCALE_COOKIE_OPTIONS,
	LOCALE_META,
	stripLocalePrefix
} from '$lib/i18n';

// app.html ships `data-route-family="pending"` as an explicit placeholder so a
// missed substitution is observable (no scene fog) instead of silently locked
// to one family. The client-side `$effect` in `+layout.svelte` is the SPA
// navigation fallback — hooks only run on full document loads.
const ROUTE_FAMILY_PLACEHOLDER = 'data-route-family="pending"';

export const handle: Handle = async ({ event, resolve }) => {
	// One pure decision for every request: retired URLs leave permanently (301),
	// legacy unprefixed page URLs get negotiated (302 — never 301, the target
	// varies per visitor and must not be cached), everything else renders with
	// a resolved locale. See lib/i18n/locale-path.ts and its tests.
	const decision = decideLocaleRedirect({
		pathname: event.url.pathname,
		search: building ? '' : event.url.search,
		cookieLocale: building ? undefined : event.cookies.get(LOCALE_COOKIE_NAME),
		acceptLanguage: building ? null : event.request.headers.get('accept-language')
	});
	if (decision.kind === 'redirect') {
		if (decision.status === 302) {
			return new Response(null, {
				status: 302,
				headers: {
					location: decision.location,
					'cache-control': 'private, no-store',
					vary: 'Accept-Language, Cookie'
				}
			});
		}
		redirect(decision.status, decision.location);
	}
	event.locals.locale = decision.locale;

	// Persist the URL locale as the preference for the next `/` negotiation —
	// but never on data requests: hover-prefetching the other language's link
	// (data-sveltekit-preload-data="hover") must not rewrite the preference.
	// Committed SPA locale changes write the same HttpOnly cookie via
	// POST /api/locale from +layout.svelte's afterNavigate hook.
	const { locale: urlLocale } = stripLocalePrefix(event.url.pathname);
	if (urlLocale && !event.isDataRequest && !building) {
		event.cookies.set(LOCALE_COOKIE_NAME, urlLocale, LOCALE_COOKIE_OPTIONS);
	}

	const family = resolveRouteFamily(event.url.pathname);
	const htmlLang = LOCALE_META[decision.locale].htmlLang;
	return resolve(event, {
		transformPageChunk: ({ html }) =>
			html
				.replace(ROUTE_FAMILY_PLACEHOLDER, `data-route-family="${family}"`)
				.replace(/lang="[a-zA-Z-]*"/, `lang="${htmlLang}"`)
	});
};
