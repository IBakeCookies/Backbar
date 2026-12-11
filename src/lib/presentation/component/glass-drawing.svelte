<script lang="ts">
	import type { GlassShape } from '#lib/business/model/glass-shape.ts';
	import type { LiquidColor } from '#lib/business/model/liquid-color.ts';

	interface Props {
		shape: GlassShape;
		liquidColor: LiquidColor | null;
		class?: string;
	}

	let { shape, liquidColor, class: className }: Props = $props();

	const LIQUID_CLASS: Record<LiquidColor, string> = {
		brown: 'fill-liquid-brown-tint',
		blue: 'fill-liquid-blue-tint',
		green: 'fill-liquid-green-tint',
		purple: 'fill-liquid-purple-tint',
		red: 'fill-liquid-red-tint',
		orange: 'fill-liquid-orange-tint',
		yellow: 'fill-liquid-yellow-tint',
		cream: 'fill-liquid-cream-tint',
	};

	// [body, liquid], every shape in the same 48×64 box, so a shot glass draws small and a hurricane tall.
	const PATHS: Record<GlassShape, [string, string?]> = {
		lowball: [
			'M10 28H38L36 60H12Z M12.4 54H35.6 M17 39L23.5 37.2L25.3 43.7L18.8 45.5Z',
			'M10.75 40H37.25L36.4 54H11.6Z',
		],
		highball: ['M15 8H33L32 60H16Z M16.1 55H31.9 M30.5 2L26.5 40', 'M15.2 18H32.8L32.1 55H15.9Z'],
		coupe: [
			'M6 14H42C42 24 34 30 24 30C14 30 6 24 6 14Z M24 30V59 M15 59H33',
			'M6.4 18H41.6C40.6 24.6 33.4 29 24 29C14.6 29 7.4 24.6 6.4 18Z',
		],
		cocktail: ['M5 10H43L24 32Z M24 32V59 M15 59H33', 'M9.3 15H38.7L24 32Z'],
		'nick-and-nora': [
			'M13 10H35C35 22 31 30 24 30C17 30 13 22 13 10Z M24 30V59 M16 59H32',
			'M13.1 15H34.9C34.4 23.5 30.4 29 24 29C17.6 29 13.6 23.5 13.1 15Z',
		],
		wine: [
			'M14 6H34C37 14 38 22 35 28C33 32 29 34 24 34C19 34 15 32 13 28C10 22 11 14 14 6Z M24 34V59 M14 59H34',
			'M11.1 20H36.9C37.3 23.3 36.7 25.9 35 28C33 32 29 33.5 24 33.5C19 33.5 15 32 13 28C11.3 25.9 10.7 23.3 11.1 20Z',
		],
		hurricane: [
			'M15 4H33C33 12 29 16 29 22C29 28 35 32 35 42C35 50 30 53 24 53C18 53 13 50 13 42C13 32 19 28 19 22C19 16 15 12 15 4Z M24 53V59 M15 59H33',
			'M17 30H31C33.5 33 35 37 35 42C35 50 30 53 24 53C18 53 13 50 13 42C13 37 14.5 33 17 30Z',
		],
		mug: [
			'M10 16H32V60H10Z M32 24H37C39 24 40 25 40 27V45C40 47 39 48 37 48H32',
			'M10 26H32V60H10Z',
		],
		tiki: [
			'M13 10H35L34 60H14Z M18 22H22 M26 22H30 M24 25V32 M18 40H30V45H18Z M22 40V45 M26 40V45 M33 10C34 4 39 2 42 3C41 7 37 10 33 10Z',
		],
		flute: [
			'M18 4H30C30 18 29 30 24 34C19 30 18 18 18 4Z M24 34V59 M16 59H32',
			'M18.1 10H29.9C29.7 21 28.6 29.6 24 33.2C19.4 29.6 18.3 21 18.1 10Z',
		],
		shot: ['M17 38H31L30 60H18Z M18.3 55H29.7', 'M17.3 43H30.7L30.2 55H17.8Z'],
	};

	const [body, liquid] = $derived(PATHS[shape]);
</script>

<svg viewBox="0 0 48 64" data-glass={shape} class={className}>
	{#if liquid}
		<path
			d={liquid}
			data-liquid={liquidColor}
			class={liquidColor === null ? 'fill-brand-tint' : LIQUID_CLASS[liquidColor]}
		/>
	{/if}
	<path
		d={body}
		fill="none"
		stroke="currentColor"
		stroke-linecap="round"
		stroke-linejoin="round"
		vector-effect="non-scaling-stroke"
	/>
</svg>
