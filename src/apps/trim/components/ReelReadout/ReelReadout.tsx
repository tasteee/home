import './reel-readout.css'
import { formatTime } from '../../lib/formatTime'
import type { TrimSessionT } from '../../state/createTrimSession'
import { ZoomControl } from '../ZoomControl/ZoomControl'

type ReelReadoutPropsT = {
	session: TrimSessionT
}

// Playhead time, reel zoom, and video length, sitting right
// on top of the reel they describe.
export const ReelReadout = (props: ReelReadoutPropsT) => {
	return (
		<div class='reel-readout'>
			<span class='reel-readout-time'>{formatTime(props.session.currentTime())}</span>
			<ZoomControl session={props.session} />
			<span class='reel-readout-time isTotal'>{formatTime(props.session.duration())}</span>
		</div>
	)
}
