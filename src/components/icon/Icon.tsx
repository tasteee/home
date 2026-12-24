import './icon.css'
import arrowLeftIcon from '@phosphor-icons/core/bold/arrow-left-bold.svg?raw'
import caretLeftIcon from '@phosphor-icons/core/bold/caret-left-bold.svg?raw'
import caretRightIcon from '@phosphor-icons/core/bold/caret-right-bold.svg?raw'
import checkIcon from '@phosphor-icons/core/bold/check-bold.svg?raw'
import exportIcon from '@phosphor-icons/core/bold/export-bold.svg?raw'
import filmStripIcon from '@phosphor-icons/core/bold/film-strip-bold.svg?raw'
import magnifyingGlassIcon from '@phosphor-icons/core/bold/magnifying-glass-bold.svg?raw'
import magnifyingGlassMinusIcon from '@phosphor-icons/core/bold/magnifying-glass-minus-bold.svg?raw'
import magnifyingGlassPlusIcon from '@phosphor-icons/core/bold/magnifying-glass-plus-bold.svg?raw'
import scissorsIcon from '@phosphor-icons/core/bold/scissors-bold.svg?raw'
import warningIcon from '@phosphor-icons/core/bold/warning-circle-bold.svg?raw'
import pauseIcon from '@phosphor-icons/core/fill/pause-fill.svg?raw'
import playIcon from '@phosphor-icons/core/fill/play-fill.svg?raw'

// Phosphor has no single-bracket glyphs, so the two mark
// icons are drawn here on Phosphor's 256 grid and stroke.
const markStartIcon =
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"><path d="M104 40H64v176h40"/><path d="M144 96l40 32-40 32z" fill="currentColor"/></svg>'
const markEndIcon =
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"><path d="M152 40h40v176h-40"/><path d="M112 96l-40 32 40 32z" fill="currentColor"/></svg>'

const iconMarkupByName = {
	'arrow-left': arrowLeftIcon,
	'caret-left': caretLeftIcon,
	'caret-right': caretRightIcon,
	check: checkIcon,
	export: exportIcon,
	'film-strip': filmStripIcon,
	'magnifying-glass': magnifyingGlassIcon,
	'mark-end': markEndIcon,
	'mark-start': markStartIcon,
	pause: pauseIcon,
	play: playIcon,
	scissors: scissorsIcon,
	warning: warningIcon,
	'zoom-in': magnifyingGlassPlusIcon,
	'zoom-out': magnifyingGlassMinusIcon,
}

export type IconNameT = keyof typeof iconMarkupByName

type IconPropsT = {
	name: IconNameT
	slot?: string
	isLarge?: boolean
}

// Icons inherit color and size from their parent's text.
export const Icon = (props: IconPropsT) => {
	const iconMarkup = () => iconMarkupByName[props.name]
	const iconClass = () => (props.isLarge ? 'icon isLarge' : 'icon')

	return <span class={iconClass()} slot={props.slot} aria-hidden='true' innerHTML={iconMarkup()} />
}
