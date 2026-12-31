import { afterEach, describe, expect, it, vi } from 'vitest';
import { focusHashTarget, magnetic, reveal, scrollToTarget } from './motion';

describe('reveal action — splitWords', () => {
	let host: HTMLElement | null = null;

	afterEach(() => {
		host?.remove();
		host = null;
	});

	function mount(initialText: string): HTMLElement {
		const node = document.createElement('h1');
		node.textContent = initialText;
		document.body.appendChild(node);
		host = node;
		return node;
	}

	it('treats raw HTML in the title as text, not markup (XSS regression)', () => {
		const node = mount('<img src=x onerror=alert(1)>');
		reveal(node, { splitWords: true });

		// No <img>, no script execution surface — the angle brackets are inert text.
		expect(node.querySelector('img')).toBeNull();
		expect(node.querySelector('script')).toBeNull();
		// Word spans carry the raw characters as text content.
		const innerSpans = node.querySelectorAll<HTMLElement>('.reveal-word-inner');
		expect(innerSpans.length).toBeGreaterThan(0);
		const rejoined = Array.from(innerSpans, (s) => s.textContent ?? '')
			.join('')
			.replace(/\s+/g, ' ')
			.trim();
		expect(rejoined).toBe('<img src=x onerror=alert(1)>');
	});

	it('wraps each word in nested .reveal-word / .reveal-word-inner spans', () => {
		const node = mount('Hello brave new world');
		reveal(node, { splitWords: true });

		const outers = node.querySelectorAll('.reveal-word');
		const inners = node.querySelectorAll('.reveal-word-inner');
		expect(outers.length).toBe(4);
		expect(inners.length).toBe(4);
		// Each outer span contains exactly one inner span.
		outers.forEach((outer) => {
			expect(outer.querySelectorAll('.reveal-word-inner').length).toBe(1);
		});
	});

	it('assigns staggered --i values via inline style', () => {
		const node = mount('one two three');
		reveal(node, { splitWords: true });

		const inners = node.querySelectorAll<HTMLElement>('.reveal-word-inner');
		expect(inners[0]?.style.getPropertyValue('--i')).toBe('0');
		expect(inners[1]?.style.getPropertyValue('--i')).toBe('1');
		expect(inners[2]?.style.getPropertyValue('--i')).toBe('2');
	});

	it('marks the node as un-revealed pending intersection and reveals immediately on focusin', () => {
		const node = mount('Hello world');
		const link = document.createElement('a');
		link.href = '#test';
		link.textContent = 'Focus me';
		node.appendChild(link);
		const action = reveal(node);
		expect(node.dataset.revealed).toBe('false');

		link.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
		expect(node.dataset.revealed).toBe('true');
		action.destroy();
	});

	it('stays revealed immediately if a descendant already holds focus before hydration', () => {
		const node = mount('Already focused');
		const link = document.createElement('a');
		link.href = '#focused';
		link.textContent = 'Pre-focused link';
		node.appendChild(link);
		link.focus();
		expect(document.activeElement).toBe(link);

		const action = reveal(node);
		expect(node.dataset.revealed).toBe('true');
		action.destroy();
	});

	it('fails open to revealed when IntersectionObserver is unavailable', () => {
		const originalIO = globalThis.IntersectionObserver;
		// @ts-expect-error simulating environment without IntersectionObserver
		globalThis.IntersectionObserver = undefined;
		try {
			const node = mount('Visible fallback');
			reveal(node);
			expect(node.dataset.revealed).toBe('true');
		} finally {
			globalThis.IntersectionObserver = originalIO;
		}
	});
});

describe('reveal action — CJK titles', () => {
	let host: HTMLElement | null = null;

	afterEach(() => {
		host?.remove();
		host = null;
	});

	it('fades CJK titles instead of word-splitting them', () => {
		const node = document.createElement('h1');
		node.textContent = '让 AI 成为你的合伙人。';
		document.body.appendChild(node);
		host = node;

		reveal(node, { splitWords: true });

		// DESIGN.md: word-by-word reveals must not be copied onto unspaced
		// scripts — CJK text keeps its DOM and gets the block fade instead.
		expect(node.querySelectorAll('.reveal-word').length).toBe(0);
		expect(node.classList.contains('reveal-fade')).toBe(true);
		expect(node.textContent).toBe('让 AI 成为你的合伙人。');
		expect(node.dataset.revealed).toBe('false');
	});
});

describe('reveal action — non-splitting path', () => {
	let host: HTMLElement | null = null;

	afterEach(() => {
		host?.remove();
		host = null;
	});

	it('leaves existing children intact when splitWords is false', () => {
		const node = document.createElement('h1');
		const em = document.createElement('em');
		em.textContent = 'Hello';
		const strong = document.createElement('strong');
		strong.textContent = 'world';
		node.appendChild(em);
		node.appendChild(document.createTextNode(' '));
		node.appendChild(strong);
		document.body.appendChild(node);
		host = node;

		reveal(node);

		// No word-splitting occurred and the original element subtree is preserved.
		expect(node.querySelectorAll('.reveal-word').length).toBe(0);
		expect(node.querySelector('em')?.textContent).toBe('Hello');
		expect(node.querySelector('strong')?.textContent).toBe('world');
		expect(node.dataset.revealed).toBe('false');
	});
});

describe('reveal action — prefers-reduced-motion', () => {
	let host: HTMLElement | null = null;
	let originalMatchMedia: typeof window.matchMedia;

	afterEach(() => {
		host?.remove();
		host = null;
		if (originalMatchMedia) window.matchMedia = originalMatchMedia;
	});

	function stubReducedMotion(matches: boolean) {
		originalMatchMedia = window.matchMedia;
		window.matchMedia = vi.fn(
			(query: string) =>
				({
					matches: matches && /reduce/.test(query),
					media: query,
					onchange: null,
					addListener: () => {},
					removeListener: () => {},
					addEventListener: () => {},
					removeEventListener: () => {},
					dispatchEvent: () => false
				}) as MediaQueryList
		) as typeof window.matchMedia;
	}

	it('reveals immediately and skips the splitWords transform under reduced motion', () => {
		stubReducedMotion(true);

		const node = document.createElement('h1');
		node.textContent = 'Hello world';
		document.body.appendChild(node);
		host = node;

		reveal(node, { splitWords: true });

		// Immediate reveal, no intersection observer wiring, no DOM rewrite.
		expect(node.dataset.revealed).toBe('true');
		expect(node.querySelectorAll('.reveal-word').length).toBe(0);
		expect(node.textContent).toBe('Hello world');
	});
});

describe('magnetic action — runtime reduced motion', () => {
	afterEach(() => {
		document.documentElement.removeAttribute('data-motion');
	});

	function makeNode(): HTMLElement {
		const node = document.createElement('a');
		Object.assign(node.style, {
			position: 'fixed',
			left: '0',
			top: '0',
			width: '100px',
			height: '100px'
		});
		document.body.appendChild(node);
		return node;
	}

	const move = (node: HTMLElement, clientX: number, clientY: number) =>
		node.dispatchEvent(new PointerEvent('pointermove', { clientX, clientY, bubbles: true }));

	const settle = () =>
		new Promise<void>((resolve) =>
			requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
		);

	it('applies a transform on hover under full motion', async () => {
		document.documentElement.setAttribute('data-motion', 'full');
		const node = makeNode();
		const action = magnetic(node, 0.5);
		try {
			move(node, 90, 90);
			await settle();
			expect(node.style.transform).not.toBe('');
		} finally {
			action.destroy();
			node.remove();
		}
	});

	it('clears the transform when reduced motion is toggled on at runtime', async () => {
		document.documentElement.setAttribute('data-motion', 'full');
		const node = makeNode();
		const action = magnetic(node, 0.5);
		try {
			move(node, 90, 90);
			await settle();
			expect(node.style.transform).not.toBe('');

			// Flip to reduced without remounting — the next move must clear, not
			// re-apply, the inline transform.
			document.documentElement.setAttribute('data-motion', 'reduced');
			move(node, 10, 10);
			expect(node.style.transform).toBe('');
		} finally {
			action.destroy();
			node.remove();
		}
	});

	it('never transforms when reduced motion is active at mount', () => {
		document.documentElement.setAttribute('data-motion', 'reduced');
		const node = makeNode();
		const action = magnetic(node, 0.5);
		try {
			move(node, 90, 90);
			expect(node.style.transform).toBe('');
		} finally {
			action.destroy();
			node.remove();
		}
	});
});

describe('scrollToTarget and focusHashTarget', () => {
	afterEach(() => {
		document.getElementById('chapter-test')?.remove();
		document.documentElement.removeAttribute('data-motion');
	});

	it('resolves simple #id, compound selectors, and returns false safely on invalid selectors', () => {
		const section = document.createElement('section');
		section.id = 'chapter-test';
		const heading = document.createElement('h2');
		heading.textContent = 'Chapter';
		section.appendChild(heading);
		const scrollSection = vi.fn();
		const scrollHeading = vi.fn();
		section.scrollIntoView = scrollSection;
		heading.scrollIntoView = scrollHeading;
		document.body.appendChild(section);
		document.documentElement.setAttribute('data-motion', 'reduced');

		expect(scrollToTarget('#chapter-test')).toBe(true);
		expect(scrollSection).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });

		expect(scrollToTarget('#chapter-test h2')).toBe(true);
		expect(scrollHeading).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });

		expect(scrollToTarget('[invalid')).toBe(false);
		expect(scrollToTarget('#does-not-exist')).toBe(false);
	});

	it('focuses target with preventScroll without overwriting an existing tabindex', () => {
		const section = document.createElement('section');
		section.id = 'chapter-test';
		const focusSpy = vi.spyOn(section, 'focus');
		document.body.appendChild(section);

		expect(focusHashTarget('#chapter-test')).toBe(true);
		expect(section.getAttribute('tabindex')).toBe('-1');
		expect(section.dataset.scrollTarget).toBe('true');
		expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });

		section.setAttribute('tabindex', '0');
		delete section.dataset.scrollTarget;
		expect(focusHashTarget('#chapter-test')).toBe(true);
		expect(section.getAttribute('tabindex')).toBe('0');
		expect(section.dataset.scrollTarget).toBeUndefined();
		expect(focusHashTarget('[invalid')).toBe(false);
	});
});
