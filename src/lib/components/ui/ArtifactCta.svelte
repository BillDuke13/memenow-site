<!--
@component
ArtifactCta is the project's single narrative-pivot CTA primitive. It is an
anchor (`<a>`) with a warm accent diamond mark (`::after`), a magnetic hover
action, and two variants aligned with `DESIGN.md` — `outline` (`action-primary`,
hairline ink on paper) and `filled` (`action-secondary`, filled ink inverting on
hover). External links (`target="_blank"`) automatically render a consistent
visual and localized assistive new-tab cue.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes } from 'svelte/elements';
	import { cn } from '$lib/utils/cn';
	import { useMessages } from '$lib/i18n';
	import { magnetic } from '$lib/utils/motion';
	import ExternalLinkHint from './ExternalLinkHint.svelte';

	type Variant = 'outline' | 'filled';
	type Size = 'sm' | 'md' | 'lg';

	let {
		href,
		variant = 'outline',
		size = 'md',
		magnet = true,
		newTabLabel,
		class: className,
		children,
		...rest
	}: {
		href: string;
		variant?: Variant;
		size?: Size;
		magnet?: boolean;
		newTabLabel?: string;
		class?: string;
		children: Snippet;
	} & HTMLAnchorAttributes = $props();

	let messages: ReturnType<typeof useMessages> | null = null;
	try {
		messages = useMessages();
	} catch {
		// Allow isolated component renders without i18n context.
	}
	const isNewTab = $derived(rest.target === '_blank');
	const resolvedNewTabLabel = $derived(
		newTabLabel ?? messages?.().common.opensInNewTab ?? 'opens in a new tab'
	);
</script>

<a
	{href}
	use:magnetic={magnet ? 0.22 : 0}
	class={cn(
		'c-artifact-cta',
		variant === 'filled' && 'c-artifact-cta--filled',
		size !== 'md' && `c-artifact-cta--${size}`,
		className
	)}
	{...rest}
>
	{@render children()}
	{#if isNewTab}
		<ExternalLinkHint label={resolvedNewTabLabel} />
	{/if}
</a>
