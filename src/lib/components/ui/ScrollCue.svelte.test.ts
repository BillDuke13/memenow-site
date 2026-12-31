import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';

const nav = vi.hoisted(() => ({
	replaceState: vi.fn(),
	pageUrl: new URL('https://memenow.xyz/en'),
	pageState: { marker: 'keep-me' } as Record<string, unknown>
}));

vi.mock('$app/navigation', () => ({
	replaceState: nav.replaceState
}));

vi.mock('$app/state', () => ({
	page: {
		get url() {
			return nav.pageUrl;
		},
		get state() {
			return nav.pageState;
		}
	}
}));

import ScrollCue from './ScrollCue.svelte';

describe('ScrollCue', () => {
	beforeEach(() => {
		nav.pageState = { marker: 'keep-me' };
		nav.replaceState.mockClear();
		nav.replaceState.mockImplementation((url: string, state: unknown) => {
			window.history.replaceState(state, '', url);
		});
	});

	afterEach(() => {
		document.getElementById('approach')?.remove();
		document.documentElement.removeAttribute('data-motion');
		window.history.replaceState(null, '', window.location.pathname);
	});

	it('renders a silent visual anchor with accessible label and zero visible text', async () => {
		const screen = await render(ScrollCue, {
			href: '#approach',
			label: 'Scroll to content'
		});

		const link = screen.getByRole('link', { name: 'Scroll to content' });
		await expect.element(link).toBeInTheDocument();
		await expect.element(link).toHaveAttribute('href', '#approach');
		expect(link.element().textContent?.trim()).toBe('');
		expect(link.element().querySelector('svg')).not.toBeNull();
	});

	it('scrolls, transfers keyboard focus, and records scrollHash in SvelteKit page state on click', async () => {
		const target = document.createElement('section');
		target.id = 'approach';
		const scrollIntoView = vi.fn();
		target.scrollIntoView = scrollIntoView;
		document.body.appendChild(target);
		document.documentElement.setAttribute('data-motion', 'reduced');

		const screen = await render(ScrollCue, {
			href: '#approach',
			label: 'Scroll to content'
		});

		await screen.getByRole('link', { name: 'Scroll to content' }).click();

		expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
		expect(target.getAttribute('tabindex')).toBe('-1');
		expect(document.activeElement).toBe(target);
		expect(nav.replaceState).toHaveBeenCalledWith('#approach', {
			marker: 'keep-me',
			scrollHash: '#approach',
			scrollHashFromUrl: 'https://memenow.xyz/en'
		});
		expect(window.location.hash).toBe('#approach');
		expect(window.history.state).toEqual({
			marker: 'keep-me',
			scrollHash: '#approach',
			scrollHashFromUrl: 'https://memenow.xyz/en'
		});
	});

	it('preserves history.state when replaceState throws outside an initialized router', async () => {
		const target = document.createElement('section');
		target.id = 'approach';
		target.scrollIntoView = vi.fn();
		document.body.appendChild(target);
		window.history.replaceState({ existing: 42 }, '', window.location.pathname);
		nav.replaceState.mockImplementation(() => {
			throw new Error('router not initialized');
		});

		const screen = await render(ScrollCue, {
			href: '#approach',
			label: 'Scroll to content'
		});

		await screen.getByRole('link', { name: 'Scroll to content' }).click();

		expect(window.location.hash).toBe('#approach');
		expect(window.history.state).toEqual({
			existing: 42,
			scrollHash: '#approach',
			scrollHashFromUrl: 'https://memenow.xyz/en'
		});
	});

	it('does not hijack modified, non-primary, or already-prevented clicks', async () => {
		const target = document.createElement('section');
		target.id = 'approach';
		const scrollIntoView = vi.fn();
		target.scrollIntoView = scrollIntoView;
		document.body.appendChild(target);

		const screen = await render(ScrollCue, {
			href: '#approach',
			label: 'Scroll to content'
		});

		const link = screen.getByRole('link', { name: 'Scroll to content' }).element();
		const variants: MouseEventInit[] = [
			{ ctrlKey: true },
			{ metaKey: true },
			{ shiftKey: true },
			{ altKey: true },
			{ button: 1 }
		];
		for (const init of variants) {
			const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
			window.addEventListener('click', (e) => e.preventDefault(), { once: true });
			link.dispatchEvent(event);
		}

		const prevented = new MouseEvent('click', { bubbles: true, cancelable: true });
		prevented.preventDefault();
		link.dispatchEvent(prevented);

		expect(scrollIntoView).not.toHaveBeenCalled();
		expect(nav.replaceState).not.toHaveBeenCalled();
		expect(document.activeElement).not.toBe(target);
	});

	it('ignores non-fragment hrefs and missing targets without mutating history', async () => {
		const screen = await render(ScrollCue, {
			href: '/en/products',
			label: 'Go to products'
		});
		const nonHash = screen.getByRole('link', { name: 'Go to products' }).element();
		window.addEventListener('click', (e) => e.preventDefault(), { once: true });
		nonHash.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
		expect(nav.replaceState).not.toHaveBeenCalled();

		const screenMissing = await render(ScrollCue, {
			href: '#missing',
			label: 'Scroll to missing'
		});
		const missingLink = screenMissing.getByRole('link', { name: 'Scroll to missing' }).element();
		window.addEventListener('click', (e) => e.preventDefault(), { once: true });
		missingLink.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
		expect(nav.replaceState).not.toHaveBeenCalled();
	});
});
