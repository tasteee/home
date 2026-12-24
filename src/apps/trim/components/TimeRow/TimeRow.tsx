import './time-row.css'
import { Show } from 'solid-js'
import { formatClipLength, formatTime } from '../../lib/formatTime'
import type { TrimSessionT } from '../../state/createTrimSession'

type TimeRowPropsT = {
	session: TrimSessionT
}

const GUIDE_NOTHING_SET = 'Mark a start and an end'
const GUIDE_START_ONLY = 'Now mark the end'
const GUIDE_END_ONLY = 'Now mark the start'

// Playhead time on the left, total length on the right. The
// middle is the only guidance on screen: it says what to do
// next, then becomes the clip's length once both marks exist.
export const TimeRow = (props: TimeRowPropsT) => {
	const currentTimeLabel = () => formatTime(props.session.currentTime())
	const durationLabel = () => formatTime(props.session.duration())
	const clipLength = () => props.session.getClipLength()
	const hasRange = () => clipLength() !== null

	const guideText = () => {
		const hasStart = props.session.startTime() !== null
		const hasEnd = props.session.endTime() !== null
		if (hasStart) return GUIDE_START_ONLY
		if (hasEnd) return GUIDE_END_ONLY
		return GUIDE_NOTHING_SET
	}

	return (
		<div class='time-row'>
			<span class='time-row-time' aria-label='Playhead time'>
				{currentTimeLabel()}
			</span>

			<div class='time-row-middle' aria-live='polite'>
				<Show when={hasRange()} fallback={<span class='time-row-guide'>{guideText()}</span>}>
					<span class='time-row-clip'>
						<span class='time-row-clip-dot' />
						Clip {formatClipLength(clipLength() ?? 0)}
					</span>
				</Show>
			</div>

			<span class='time-row-time isMuted isEnd' aria-label='Video length'>
				{durationLabel()}
			</span>
		</div>
	)
}
