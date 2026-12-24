import './transport-controls.css'
import { Icon } from '../../../../components/icon/Icon'
import type { TrimSessionT } from '../../state/createTrimSession'
import { HintTooltip } from '../HintTooltip/HintTooltip'
import { PlayButton } from '../PlayButton/PlayButton'

type TransportControlsPropsT = {
	session: TrimSessionT
}

// One frame back, play, one frame forward. The frame
// buttons are the finest way to land a mark exactly.
export const TransportControls = (props: TransportControlsPropsT) => {
	const stepBack = () => props.session.stepFrames(-1)
	const stepForward = () => props.session.stepFrames(1)

	return (
		<div class='transport-controls'>
			<HintTooltip content='Back one frame (←)'>
				<z-button kind='ghost' tone='neutral' size='md' is-icon aria-label='Back one frame' onClick={stepBack}>
					<Icon name='caret-left' />
				</z-button>
			</HintTooltip>

			<HintTooltip content='Play or pause (Space)'>
				<PlayButton isPlaying={props.session.isPlaying()} onToggle={props.session.togglePlay} />
			</HintTooltip>

			<HintTooltip content='Forward one frame (→)'>
				<z-button kind='ghost' tone='neutral' size='md' is-icon aria-label='Forward one frame' onClick={stepForward}>
					<Icon name='caret-right' />
				</z-button>
			</HintTooltip>
		</div>
	)
}
