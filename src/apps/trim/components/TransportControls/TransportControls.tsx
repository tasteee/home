import './transport-controls.css'
import { Icon } from '../../../../components/icon/Icon'
import type { TrimSessionT } from '../../state/createTrimSession'
import { MarkerControl } from '../MarkerControl/MarkerControl'
import { SpeedControl } from '../SpeedControl/SpeedControl'

type TransportControlsPropsT = {
	session: TrimSessionT
}

export const TransportControls = (props: TransportControlsPropsT) => {
	const playIconName = () => (props.session.isPlaying() ? 'pause' : 'play')
	const playLabel = () => (props.session.isPlaying() ? 'Pause' : 'Play')
	const goToClipStart = () => props.session.jumpTo(props.session.startTime() ?? 0)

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
				<div class='transport-controls-side'>
					<z-button kind='ghost' size='sm' is-icon aria-label='Back to start' onClick={goToClipStart}>
						<Icon name='skip-back' />
					</z-button>
				</div>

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

				<div class='transport-controls-side'>
					<SpeedControl session={props.session} />
				</div>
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
