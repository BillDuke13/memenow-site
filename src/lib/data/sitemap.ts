// Single source of truth for the public sitemap. Paths are the LOGICAL indexable
// routes (no locale prefix); `sitemap.xml/+server.ts` expands each one across
// the supported locales with mutual hreflang alternates. Legal routes
// (`/privacy`, `/terms`) emit `<meta name="robots" content="noindex" />`, so
// they remain linked from navigation/footer but are intentionally excluded here.
//
// `lastmod` is frozen per route (a hand-bumped ISO date) — search crawlers
// discount the "every URL changed today" pattern, so updating these stamps is a
// deliberate editorial action, not derived from build time.
//
// Lives under `$lib/data` (rather than next to `+server.ts`) because SvelteKit
// only allows a fixed set of named exports from `+server.ts`. Sharing the array
// with the route handler's tests keeps the URL list authoritative in one place.
export const SITEMAP_ROUTES: ReadonlyArray<readonly [path: string, lastmod: string]> = [
	['/', '2026-12-16'],
	['/products', '2026-12-16'],
	['/products/yinyang', '2026-12-16'],
	['/company', '2026-12-16']
];

// Known section IDs per logical route, used to preserve deliberate in-page
// reading intent across committed locale switches without forwarding arbitrary
// or unknown fragments.
export const KNOWN_ROUTE_SECTIONS: Readonly<Record<string, ReadonlySet<string>>> = {
	'/': new Set(['approach', 'flagship', 'access']),
	'/products': new Set(['yinyang', 'plans']),
	'/products/yinyang': new Set(['reading', 'method', 'boundaries', 'platforms']),
	'/company': new Set(['studio', 'principles', 'timeline']),
	'/privacy': new Set(['overview', 'scope', 'data', 'email']),
	'/terms': new Set(['overview', 'scope', 'disclaimer', 'warranty', 'offer', 'ip', 'law'])
};
