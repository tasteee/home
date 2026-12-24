import './transport-controls.css'
import { Icon } from '../../../../components/icon/Icon'
import type { TrimSessionT } from '../../state/createTrimSession'
import { MarkerControl } from '../MarkerControl/MarkerControl'

type TransportControlsPropsT = {
	session: TrimSessionT
}

export const TransportControls = (props: TransportControlsPropsT) => {
	const playIconName = () => (props.session.isPlaying() ? 'pause' : 'play')
	const playLabel = () => (props.session.isPlaying() ? 'Pause' : 'Play')
	const stepBack = () => props.session.stepFrames(-1)
	const stepForward = () => props.session.stepFrames(1)

	return (
		<div class='transport-controls'>
			<MarkerControl
				name='start'
				markTime={props.session.startTime()}
				onSet={props.session.markStart}
				onClear={props.session.clearStart}
				onJump={props.session.jumpTo}
			/>

			<div class='transport-controls-playback'>
				<z-button kind='ghost' size='sm' is-icon aria-label='Back one frame' onClick={stepBack}>
					<Icon name='step-back' />
				</z-button>

				<z-button
					class='transport-controls-play'
					kind='solid'
					tone='primary'
					size='lg'
					is-icon
					aria-label={playLabel()}
					onClick={props.session.togglePlay}
				>
					<Icon name={playIconName()} />
				</z-button>

				<z-button kind='ghost' size='sm' is-icon aria-label='Forward one frame' onClick={stepForward}>
					<Icon name='step-forward' />
				</z-button>
			</div>

			<MarkerControl
				name='end'
				markTime={props.session.endTime()}
				onSet={props.session.markEnd}
				onClear={props.session.clearEnd}
				onJump={props.session.jumpTo}
			/>
		</div>
	)
}
