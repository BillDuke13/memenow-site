import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ComparisonTable from './ComparisonTable.svelte';

describe('ComparisonTable keyboard scroll region and semantics', () => {
	it('exposes a focusable named scroll region linked to the table caption', async () => {
		const screen = await render(ComparisonTable, {
			props: {
				caption: 'YinYang vs. generic AI',
				columns: [
					{ key: 'generic', label: 'Generic AI chat' },
					{ key: 'yinyang', label: 'YinYang', highlight: true }
				],
				rows: [
					{
						feature: 'Charting & hour',
						generic: 'Misses solar cutoffs',
						yinyang: 'Solar terms & historical time zones'
					}
				]
			}
		});

		const region = screen.getByRole('region', { name: 'YinYang vs. generic AI' }).element();
		expect(region.getAttribute('tabindex')).toBe('0');
		expect(region.hasAttribute('data-lenis-prevent-horizontal')).toBe(true);
		const caption = region.querySelector('caption');
		expect(caption?.id).toBeTruthy();
		expect(region.getAttribute('aria-labelledby')).toBe(caption?.id);

		region.focus();
		expect(document.activeElement).toBe(region);

		expect(region.querySelectorAll('th[scope="col"]')).toHaveLength(3);
		expect(region.querySelectorAll('th[scope="row"]')).toHaveLength(1);
	});
});
