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

// Dragging this close to an edge pans a zoomed-in reel.
const EDGE_PAN_ZONE_PX = 24
const EDGE_PAN_VIEWS_PER_SECOND = 0.6

const toPercent = (fraction: number): string => `${fraction * 100}%`

const clampFraction = (fraction: number): number => Math.min(1, Math.max(0, fraction))

// The reel stays still and the playhead moves across it, so
// the spot you click is the spot you land on. Clicking twice
// in the same place never drifts, which makes fine-tuning work.
const LoadedReel = (props: VideoReelPropsT) => {
	let windowElement: HTMLDivElement | undefined
	let dragFrameId = 0
	let dragPointerX = 0
	let lastDragFrameTime = 0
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
			cancelAnimationFrame(dragFrameId)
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

	const getTileLeft = (middleTime: number) => toPercent(getFraction(middleTime - tileSeconds() / 2))
	const tileWidth = () => toPercent(1 / tilesPerView())

	// ---- Selection ----

	const hasStart = () => props.session.startTime() !== null
	const hasEnd = () => props.session.endTime() !== null
	const startFraction = () => clampFraction(getFraction(props.session.startTime() ?? 0))
	const endFraction = () => clampFraction(getFraction(props.session.endTime() ?? props.session.duration()))

	// ---- Scrubbing ----

	const scrubToPointer = () => {
		const bounds = (windowElement as HTMLDivElement).getBoundingClientRect()
		const pointerFraction = clampFraction((dragPointerX - bounds.left) / bounds.width)
		props.session.seekTo(props.session.viewStart() + pointerFraction * props.session.visibleSeconds())
	}

	const getEdgePanDirection = (): number => {
		const bounds = (windowElement as HTMLDivElement).getBoundingClientRect()
		if (dragPointerX < bounds.left + EDGE_PAN_ZONE_PX) return -1
		if (dragPointerX > bounds.right - EDGE_PAN_ZONE_PX) return 1
		return 0
	}

	const panWhileDragging = (frameTime: number) => {
		const elapsedSeconds = (frameTime - lastDragFrameTime) / 1000
		lastDragFrameTime = frameTime
		dragFrameId = requestAnimationFrame(panWhileDragging)
		const panDirection = getEdgePanDirection()
		if (panDirection === 0) return
		const previousViewStart = props.session.viewStart()
		const panSeconds = panDirection * elapsedSeconds * EDGE_PAN_VIEWS_PER_SECOND * props.session.visibleSeconds()
		props.session.panReelTo(previousViewStart + panSeconds)
		const didPan = props.session.viewStart() !== previousViewStart
		if (didPan) scrubToPointer()
	}

	const handlePointerDown = (event: PointerEvent) => {
		const isPrimaryButton = event.button === 0
		if (!isPrimaryButton) return
		const reelElement = event.currentTarget as HTMLDivElement
		reelElement.setPointerCapture(event.pointerId)
		dragPointerX = event.clientX
		props.session.pause()
		scrubToPointer()
	}

	const handlePointerMove = (event: PointerEvent) => {
		const reelElement = event.currentTarget as HTMLDivElement
		const isDragging = reelElement.hasPointerCapture(event.pointerId)
		if (!isDragging) return
		const didMove = event.clientX !== dragPointerX
		if (!didMove) return
		dragPointerX = event.clientX
		scrubToPointer()
		// Edge panning waits for a real drag, so a plain click near
		// the edge lands exactly where it was made.
		const isPanLoopRunning = dragFrameId !== 0
		if (isPanLoopRunning) return
		lastDragFrameTime = performance.now()
		dragFrameId = requestAnimationFrame(panWhileDragging)
	}

	const handleDragEnd = () => {
		cancelAnimationFrame(dragFrameId)
		dragFrameId = 0
	}

	const handleWheel = (event: WheelEvent) => {
		// Trackpad pinches arrive as ctrl + wheel.
		const isZoomGesture = event.ctrlKey || event.metaKey
		const isZoomedOut = props.session.zoomStep() === 0
		if (!isZoomGesture && isZoomedOut) return
		event.preventDefault()

		if (isZoomGesture) {
			props.session.setZoomStep(props.session.zoomStep() - Math.sign(event.deltaY))
			return
		}

		const isSideways = Math.abs(event.deltaX) > Math.abs(event.deltaY)
		const wheelPixels = isSideways ? event.deltaX : event.deltaY
		const panSeconds = (wheelPixels / reelWidth()) * props.session.visibleSeconds()
		props.session.panReelTo(props.session.viewStart() + panSeconds)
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
				onLostPointerCapture={handleDragEnd}
				onKeyDown={handleKeyDown}
			>
				<div ref={windowElement} class='video-reel-window'>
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

					<Show when={checkIsInView(props.session.currentTime())}>
						<div class='video-reel-playhead' style={{ left: toPercent(getFraction(props.session.currentTime())) }} />
					</Show>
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
