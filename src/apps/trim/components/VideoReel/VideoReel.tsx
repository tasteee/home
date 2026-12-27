import './video-reel.css'
import { For, Show, createEffect, createMemo, createSignal, onCleanup, onMount } from 'solid-js'
import { formatTime } from '../../lib/formatTime'
import { getVisibleTileIndexes } from '../../lib/reelViewport'
import type { TrimSessionT } from '../../state/createTrimSession'
import { ReelOverview } from './ReelOverview'

type VideoReelPropsT = {
	session: TrimSessionT
}

export const VideoReel = (props: VideoReelPropsT) => {
	const hasDuration = () => props.session.duration() > 0

	return (
		<Show when={hasDuration()} fallback={<div class='video-reel-placeholder' />}>
			<LoadedReel session={props.session} />
		</Show>
	)
}

const TILE_WIDTH_PX = 56

// A press that moves less than this is a tap, not a drag.
const TAP_SLOP_PX = 4

type DragT = {
	pointerId: number
	startX: number
	startTime: number
	didMove: boolean
}

const toPercent = (fraction: number): string => `${fraction * 100}%`

const clampFraction = (fraction: number): number => Math.min(1, Math.max(0, fraction))

// The playhead holds the center of the reel and the video
// slides under it. Drag the reel and the film follows your
// finger; tap left or right of the playhead to land there.
const LoadedReel = (props: VideoReelPropsT) => {
	let windowElement: HTMLDivElement | undefined
	let drag: DragT | null = null
	const [reelWidth, setReelWidth] = createSignal(0)

	onMount(() => {
		const element = windowElement as HTMLDivElement
		const resizeObserver = new ResizeObserver(() => setReelWidth(element.clientWidth))
		resizeObserver.observe(element)
		// Not passive: zooming and panning must not also move the page.
		element.addEventListener('wheel', handleWheel, { passive: false })

		onCleanup(() => {
			resizeObserver.disconnect()
			element.removeEventListener('wheel', handleWheel)
		})
	})

	// ---- Positions ----

	const getFraction = (time: number): number => {
		return (time - props.session.viewStart()) / props.session.visibleSeconds()
	}

	const checkIsInView = (time: number | null): boolean => {
		if (time === null) return false
		const fraction = getFraction(time)
		return fraction >= 0 && fraction <= 1
	}

	// ---- Tiles ----

	const tilesPerView = () => Math.max(1, Math.round(reelWidth() / TILE_WIDTH_PX))
	const tileSeconds = () => props.session.visibleSeconds() / tilesPerView()

	const tileTimes = createMemo(() => {
		const isMeasured = reelWidth() > 0
		if (!isMeasured) return []
		const seconds = tileSeconds()
		const duration = props.session.duration()
		const viewStart = props.session.viewStart()
		const tileIndexes = getVisibleTileIndexes(viewStart, props.session.visibleSeconds(), seconds, duration)
		return tileIndexes.map((tileIndex) => (tileIndex + 0.5) * seconds)
	})

	createEffect(() => props.session.requestThumbnails(tileTimes()))

	// The stretch of the reel that has video in it. Outside it,
	// near the very start or end, the reel is left empty.
	const trackStyle = () => ({
		left: toPercent(getFraction(0)),
		width: toPercent(props.session.duration() / props.session.visibleSeconds()),
	})

	const getTileLeft = (middleTime: number) => toPercent(getFraction(middleTime - tileSeconds() / 2))
	const tileWidth = () => toPercent(1 / tilesPerView())

	// ---- Selection ----

	const hasStart = () => props.session.startTime() !== null
	const hasEnd = () => props.session.endTime() !== null
	const startFraction = () => clampFraction(getFraction(props.session.startTime() ?? 0))
	const endFraction = () => clampFraction(getFraction(props.session.endTime() ?? props.session.duration()))

	// ---- Scrubbing ----

	const getSecondsPerPixel = (): number => {
		const width = reelWidth()
		const isMeasured = width > 0
		if (!isMeasured) return 0
		return props.session.visibleSeconds() / width
	}

	const getTimeAtClientX = (clientX: number): number => {
		const bounds = (windowElement as HTMLDivElement).getBoundingClientRect()
		const pointerFraction = (clientX - bounds.left) / bounds.width
		return props.session.viewStart() + pointerFraction * props.session.visibleSeconds()
	}

	const handlePointerDown = (event: PointerEvent) => {
		const isPrimaryButton = event.button === 0
		if (!isPrimaryButton) return
		const reelElement = event.currentTarget as HTMLDivElement
		reelElement.setPointerCapture(event.pointerId)
		props.session.pause()

		drag = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startTime: props.session.currentTime(),
			didMove: false,
		}
	}

	const handlePointerMove = (event: PointerEvent) => {
		const activeDrag = drag
		const isDragPointer = activeDrag !== null && activeDrag.pointerId === event.pointerId
		if (!isDragPointer) return
		const deltaX = event.clientX - activeDrag.startX
		const isPastSlop = Math.abs(deltaX) >= TAP_SLOP_PX
		if (!activeDrag.didMove && !isPastSlop) return
		activeDrag.didMove = true
		// Dragging right pulls earlier frames under the playhead.
		props.session.seekTo(activeDrag.startTime - deltaX * getSecondsPerPixel())
	}

	const handlePointerUp = (event: PointerEvent) => {
		const activeDrag = drag
		const isDragPointer = activeDrag !== null && activeDrag.pointerId === event.pointerId
		if (!isDragPointer) return
		drag = null
		const isTap = !activeDrag.didMove
		if (isTap) props.session.seekTo(getTimeAtClientX(event.clientX))
	}

	const handleDragEnd = () => {
		drag = null
	}

	// Sideways swipes and shift+wheel always move through the
	// video. A plain vertical wheel only does once zoomed in,
	// so at Fit the page still scrolls normally.
	const handleWheel = (event: WheelEvent) => {
		// Trackpad pinches arrive as ctrl + wheel.
		const isZoomGesture = event.ctrlKey || event.metaKey

		if (isZoomGesture) {
			event.preventDefault()
			props.session.setZoomStep(props.session.zoomStep() - Math.sign(event.deltaY))
			return
		}

		const isSideways = Math.abs(event.deltaX) > Math.abs(event.deltaY)
		const isZoomedOut = props.session.zoomStep() === 0
		if (!isSideways && isZoomedOut) return
		event.preventDefault()
		const wheelPixels = isSideways ? event.deltaX : event.deltaY
		props.session.pause()
		props.session.seekTo(props.session.currentTime() + wheelPixels * getSecondsPerPixel())
	}

	// ---- Keyboard ----

	const jumpFromKeyboard = (time: number) => {
		props.session.pause()
		props.session.jumpTo(time)
	}

	const handleKeyDown = (event: KeyboardEvent) => {
		const step = (direction: number) => {
			const isWholeSecond = event.shiftKey
			if (isWholeSecond) return jumpFromKeyboard(props.session.currentTime() + direction)
			props.session.stepFrames(direction)
		}

		const actionByKey: Record<string, () => void> = {
			ArrowLeft: () => step(-1),
			ArrowRight: () => step(1),
			Home: () => jumpFromKeyboard(0),
			End: () => jumpFromKeyboard(props.session.duration()),
			' ': props.session.togglePlay,
		}

		const keyAction = actionByKey[event.key]
		const hasKeyAction = keyAction !== undefined
		if (!hasKeyAction) return
		event.preventDefault()
		keyAction()
	}

	return (
		<div class='video-reel'>
			<div
				class='video-reel-frame'
				role='slider'
				tabIndex={0}
				aria-label='Playhead'
				aria-valuemin={0}
				aria-valuemax={props.session.duration()}
				aria-valuenow={props.session.currentTime()}
				aria-valuetext={formatTime(props.session.currentTime())}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onLostPointerCapture={handleDragEnd}
				onKeyDown={handleKeyDown}
			>
				<div ref={windowElement} class='video-reel-window'>
					<div class='video-reel-track' style={trackStyle()} />

					<For each={tileTimes()}>
						{(middleTime) => (
							<ReelTile
								left={getTileLeft(middleTime)}
								width={tileWidth()}
								thumbnailUrl={props.session.getThumbnailUrl(middleTime)}
							/>
						)}
					</For>

					<Show when={hasStart()}>
						<div class='video-reel-shade isBefore' style={{ width: toPercent(startFraction()) }} />
					</Show>

					<Show when={hasEnd()}>
						<div class='video-reel-shade isAfter' style={{ left: toPercent(endFraction()) }} />
					</Show>

					<Show when={checkIsInView(props.session.startTime())}>
						<div class='video-reel-marker isStart' style={{ left: toPercent(startFraction()) }} />
					</Show>

					<Show when={checkIsInView(props.session.endTime())}>
						<div class='video-reel-marker isEnd' style={{ left: toPercent(endFraction()) }} />
					</Show>

					<div class='video-reel-playhead' />
				</div>
			</div>

			<ReelOverview session={props.session} />
		</div>
	)
}

type ReelTilePropsT = {
	left: string
	width: string
	thumbnailUrl: string | null
}

const ReelTile = (props: ReelTilePropsT) => {
	const hasThumbnail = () => props.thumbnailUrl !== null

	return (
		<div class='video-reel-tile' style={{ left: props.left, width: props.width }}>
			<Show when={hasThumbnail()}>
				<img class='video-reel-tile-image' src={props.thumbnailUrl ?? undefined} alt='' draggable={false} />
			</Show>
		</div>
	)
}
