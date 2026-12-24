import type { JSX } from 'solid-js'

type HintTooltipPropsT = {
	content: string
	placement?: string
	children: JSX.Element
}

// Shortcut hints only help with a mouse. On touch screens a
// tap focuses the button, and a tooltip there would just
// cover the controls.
const canHover = typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches

export const HintTooltip = (props: HintTooltipPropsT) => {
	return (
		<z-tooltip
			class='hint-tooltip'
			content={props.content}
			placement={props.placement ?? 'top'}
			open-delay={500}
			is-disabled={!canHover}
		>
			{props.children}
		</z-tooltip>
	)
}
