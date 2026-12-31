import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { createI18nContext } from '$lib/i18n';
import { zh } from '$lib/i18n/dictionaries/zh';
import ArtifactCta from './ArtifactCta.svelte';

const zhContext = createI18nContext({ locale: () => 'zh', messages: () => zh });

const labelSnippet = (text: string) =>
	createRawSnippet(() => ({
		render: () => `<span>${text}</span>`
	}));

describe('ArtifactCta external new-tab cue', () => {
	it('renders localized new-tab disclosure and aria-hidden arrow for target="_blank" with i18n context', async () => {
		const screen = await render(ArtifactCta, {
			context: zhContext,
			props: {
				href: 'https://yinyang.memenow.xyz',
				target: '_blank',
				rel: 'noopener noreferrer',
				children: labelSnippet('打开 YinYang')
			}
		});

		const link = screen.getByRole('link', {
			name: `打开 YinYang (${zh.common.opensInNewTab})`
		});
		await expect.element(link).toHaveAttribute('target', '_blank');
		await expect.element(link).toHaveAttribute('rel', 'noopener noreferrer');
		const arrow = link.element().querySelector('.c-external-hint');
		expect(arrow?.textContent).toBe('↗');
		expect(arrow?.getAttribute('aria-hidden')).toBe('true');
	});

	it('respects explicit newTabLabel and falls back safely without i18n context', async () => {
		const customScreen = await render(ArtifactCta, {
			props: {
				href: 'https://yinyang.memenow.xyz',
				target: '_blank',
				rel: 'noopener noreferrer',
				newTabLabel: 'opens externally',
				children: labelSnippet('Launch')
			}
		});
		await expect
			.element(customScreen.getByRole('link', { name: 'Launch (opens externally)' }))
			.toBeInTheDocument();
		customScreen.unmount();

		const fallbackScreen = await render(ArtifactCta, {
			props: {
				href: 'https://yinyang.memenow.xyz',
				target: '_blank',
				rel: 'noopener noreferrer',
				children: labelSnippet('Launch')
			}
		});
		await expect
			.element(fallbackScreen.getByRole('link', { name: 'Launch (opens in a new tab)' }))
			.toBeInTheDocument();
	});

	it('omits ExternalLinkHint for internal links without target="_blank"', async () => {
		const screen = await render(ArtifactCta, {
			context: zhContext,
			props: {
				href: '/zh/products',
				children: labelSnippet('了解产品')
			}
		});

		const link = screen.getByRole('link', { name: '了解产品' }).element();
		expect(link.querySelector('.c-external-hint')).toBeNull();
		expect(link.querySelector('.l-sr-only')).toBeNull();
	});
});
