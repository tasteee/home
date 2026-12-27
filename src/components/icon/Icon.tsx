import './icon.css'
import arrowLeftIcon from '@phosphor-icons/core/bold/arrow-left-bold.svg?raw'
import cameraIcon from '@phosphor-icons/core/bold/camera-bold.svg?raw'
import checkIcon from '@phosphor-icons/core/bold/check-bold.svg?raw'
import filmStripIcon from '@phosphor-icons/core/bold/film-strip-bold.svg?raw'
import caretDownIcon from '@phosphor-icons/core/bold/caret-down-bold.svg?raw'
import exportIcon from '@phosphor-icons/core/bold/export-bold.svg?raw'
import zoomOutIcon from '@phosphor-icons/core/bold/magnifying-glass-minus-bold.svg?raw'
import zoomInIcon from '@phosphor-icons/core/bold/magnifying-glass-plus-bold.svg?raw'
import xIcon from '@phosphor-icons/core/bold/x-bold.svg?raw'
import magnifyingGlassIcon from '@phosphor-icons/core/bold/magnifying-glass-bold.svg?raw'
import scissorsIcon from '@phosphor-icons/core/bold/scissors-bold.svg?raw'
import warningIcon from '@phosphor-icons/core/bold/warning-circle-bold.svg?raw'
import skipBackIcon from '@phosphor-icons/core/bold/skip-back-bold.svg?raw'
import pauseIcon from '@phosphor-icons/core/fill/pause-fill.svg?raw'
import caretLeftFillIcon from '@phosphor-icons/core/fill/caret-left-fill.svg?raw'
import caretRightFillIcon from '@phosphor-icons/core/fill/caret-right-fill.svg?raw'
import playIcon from '@phosphor-icons/core/fill/play-fill.svg?raw'

const iconMarkupByName = {
	'arrow-left': arrowLeftIcon,
	camera: cameraIcon,
	'caret-down': caretDownIcon,
	'caret-left-fill': caretLeftFillIcon,
	'caret-right-fill': caretRightFillIcon,
	check: checkIcon,
	export: exportIcon,
	'film-strip': filmStripIcon,
	'magnifying-glass': magnifyingGlassIcon,
	pause: pauseIcon,
	play: playIcon,
	scissors: scissorsIcon,
	'skip-back': skipBackIcon,
	warning: warningIcon,
	x: xIcon,
	'zoom-in': zoomInIcon,
	'zoom-out': zoomOutIcon,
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
