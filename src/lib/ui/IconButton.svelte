<script lang="ts">
	// Boton de solo icono. `label` es obligatorio: es lo que lee el lector de
	// pantalla y el texto de ayuda al pasar el mouse.
	type Props = {
		label: string;
		icon: any;
		tono?: 'normal' | 'peligro';
		disabled?: boolean;
		onclick?: (e: MouseEvent) => void;
	};
	let { label, icon: Icono, tono = 'normal', disabled = false, onclick }: Props = $props();
</script>

<button type="button" class="ib {tono}" aria-label={label} title={label} {disabled} {onclick}>
	<Icono size={16} aria-hidden="true" />
</button>

<style>
	.ib {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 40px;
		height: 40px;
		margin: 0;
		padding: 0;
		border: 1px solid #E5E7EB;
		border-radius: 10px;
		background: #fff;
		box-shadow: none;
		color: #374151;
		cursor: pointer;
		transition: background-color var(--t-medio) var(--ease), border-color var(--t-medio) var(--ease),
			color var(--t-medio) var(--ease), transform var(--t-rapido) var(--ease), opacity var(--t-medio);
	}
	.ib:hover:not(:disabled) { background: #F9FAFB; border-color: #9CA3AF; color: #111827; }
	.ib:active:not(:disabled) { transform: scale(.94); }
	.ib:disabled { opacity: .5; cursor: default; }
	.ib:focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; }
	.peligro:hover:not(:disabled) { background: #FEF2F2; border-color: #FCA5A5; color: #B91C1C; }
</style>
