import './mark-button.css'
import { Icon } from '../../../../components/icon/Icon'
import { formatTime } from '../../lib/formatTime'
import { HintTooltip } from '../HintTooltip/HintTooltip'

type MarkButtonPropsT = {
	side: 'start' | 'end'
	markTime: number | null
	onMark: () => void
}

const LABEL_BY_SIDE = { start: 'Set start', end: 'Set end' }
const SHORTCUT_BY_SIDE = { start: 'I', end: 'O' }

// Tapping always marks the current playhead position. The
// second line shows what's marked so far. Start sits on the
// left edge and End on the right, like the clip itself.
export const MarkButton = (props: MarkButtonPropsT) => {
	const isSet = () => props.markTime !== null
	const label = () => LABEL_BY_SIDE[props.side]
	const iconName = () => (props.side === 'start' ? 'mark-start' : 'mark-end')
	const hint = () => `${label()} at the playhead (${SHORTCUT_BY_SIDE[props.side]})`

	const valueLabel = () => {
		const markTime = props.markTime
		const hasMarkTime = markTime !== null
		if (!hasMarkTime) return 'Not set'
		return formatTime(markTime)
	}

	const buttonClass = () => {
		const classNames = ['mark-button', props.side === 'start' ? 'isStart' : 'isEnd']
		if (isSet()) classNames.push('isSet')
		return classNames.join(' ')
	}

	return (
		<HintTooltip content={hint()} placement={props.side === 'start' ? 'top-start' : 'top-end'}>
			<button class={buttonClass()} type='button' onClick={props.onMark}>
				<span class='mark-button-icon'>
					<Icon name={iconName()} />
				</span>
				<span class='mark-button-text'>
					<span class='mark-button-label'>{label()}</span>
					<span class='mark-button-value'>{valueLabel()}</span>
				</span>
			</button>
		</HintTooltip>
	)
}
