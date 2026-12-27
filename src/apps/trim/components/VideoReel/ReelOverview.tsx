import { Show } from 'solid-js'
import type { TrimSessionT } from '../../state/createTrimSession'

type ReelOverviewPropsT = {
	session: TrimSessionT
}

// A thin map of the whole video, shown while zoomed in. The
// thumb is the part on the reel; drag it to move the playhead
// there, and the reel follows.
export const ReelOverview = (props: ReelOverviewPropsT) => {
	const isZoomed = () => props.session.zoomStep() > 0
	const toPercent = (seconds: number) => `${(seconds / props.session.duration()) * 100}%`

	const clipStart = () => props.session.startTime() ?? 0
	const clipEnd = () => props.session.endTime() ?? props.session.duration()
	const hasMarker = () => props.session.startTime() !== null || props.session.endTime() !== null

	// Near the ends part of the reel is empty, so the thumb
	// only covers the stretch of video actually on screen.
	const thumbStart = () => Math.max(0, props.session.viewStart())
	const thumbEnd = () => Math.min(props.session.duration(), props.session.viewStart() + props.session.visibleSeconds())

	const panToPointer = (event: PointerEvent) => {
		const overviewElement = event.currentTarget as HTMLDivElement
		const bounds = overviewElement.getBoundingClientRect()
		const pointerTime = ((event.clientX - bounds.left) / bounds.width) * props.session.duration()
		props.session.pause()
		props.session.seekTo(pointerTime)
	}

	const handlePointerDown = (event: PointerEvent) => {
		const overviewElement = event.currentTarget as HTMLDivElement
		overviewElement.setPointerCapture(event.pointerId)
		panToPointer(event)
	}

	const handlePointerMove = (event: PointerEvent) => {
		const overviewElement = event.currentTarget as HTMLDivElement
		const isDragging = overviewElement.hasPointerCapture(event.pointerId)
		if (isDragging) panToPointer(event)
	}

	return (
		<div class='reel-overview' aria-hidden='true'>
			<Show when={isZoomed()}>
				<div class='reel-overview-area' onPointerDown={handlePointerDown} onPointerMove={handlePointerMove}>
					<div class='reel-overview-track'>
						<Show when={hasMarker()}>
							<div
								class='reel-overview-clip'
								style={{ left: toPercent(clipStart()), width: toPercent(clipEnd() - clipStart()) }}
							/>
						</Show>
					</div>

					<div
						class='reel-overview-thumb'
						style={{ left: toPercent(thumbStart()), width: toPercent(thumbEnd() - thumbStart()) }}
					/>
				</div>
			</Show>
		</div>
	)
}
