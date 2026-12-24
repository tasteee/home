import './reel-readout.css'
import { Show } from 'solid-js'
import { formatClipLength, formatTime } from '../../lib/formatTime'
import type { TrimSessionT } from '../../state/createTrimSession'

type ReelReadoutPropsT = {
	session: TrimSessionT
}

// Playhead time, clip length, and video length, sitting
// right on top of the reel they describe.
export const ReelReadout = (props: ReelReadoutPropsT) => {
	const clipLength = () => props.session.getClipLength()
	const hasClipLength = () => clipLength() !== null
	const clipLabel = () => `${formatClipLength(clipLength() ?? 0)} selected`

	return (
		<div class='reel-readout'>
			<span class='reel-readout-time'>{formatTime(props.session.currentTime())}</span>

			<Show when={hasClipLength()}>
				<z-badge class='reel-readout-clip' kind='solid' tone='secondary'>
					{clipLabel()}
				</z-badge>
			</Show>

			<span class='reel-readout-time isTotal'>{formatTime(props.session.duration())}</span>
		</div>
	)
}
