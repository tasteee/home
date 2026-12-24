import './reel.css'
import { For, Show, createEffect, createSignal, on, onCleanup, onMount } from 'solid-js'
import type { JSX } from 'solid-js'
import { REEL_TILE_WIDTH_PX, getThumbnailIndexForTime } from '../../lib/reelLayout'
import type { TrimSessionT } from '../../state/createTrimSession'

type ReelPropsT = {
	session: TrimSessionT
}

// A press that moves less than this is a tap, not a drag.
const TAP_SLOP_PX = 4
// A tap this close to a mark lands exactly on the mark.
const MARK_SNAP_PX = 10
// Pinch apart or together this much to step one zoom stop.
const PINCH_IN_RATIO = 1.35
const PINCH_OUT_RATIO = 0.74
// Trackpad pinch and ctrl+wheel arrive as many small deltas.
const WHEEL_ZOOM_THRESHOLD = 40
// Tiles kept rendered beyond each edge, so fast drags
// never show a gap.
const OVERSCAN_TILES = 3
const EASE_DURATION_MS = 220

type DragT = {
	pointerId: number
	startX: number
	startTime: number
	isZoomed: boolean
	didMove: boolean
}

type PinchT = {
	startDistance: number
}

// At Fit the whole video spans the reel and the playhead
// travels across it. Zoomed in, the playhead holds the
// center and the film slides under it, so a tap left or
// right of it is a small, precise move.
export const Reel = (props: ReelPropsT) => {
	let viewportElement: HTMLDivElement | undefined
	const [viewportWidth, setViewportWidth] = createSignal(0)
	const [isEasing, setIsEasing] = createSignal(false)
	const pointerPositions = new Map<number, number>()
	let drag: DragT | null = null
	let pinch: PinchT | null = null
	let wheelZoomDelta = 0
	let easeTimer = 0

	const duration = () => props.session.duration()
	const isReady = () => duration() > 0 && viewportWidth() > 0
	const isZoomed = () => props.session.zoom() > 1
	const pixelsPerSecond = () => (viewportWidth() / duration()) * props.session.zoom()
	const trackWidth = () => duration() * pixelsPerSecond()
	const timeToX = (time: number) => time * pixelsPerSecond()

	const scrollOffset = () => {
		if (!isZoomed()) return 0
		return timeToX(props.session.currentTime()) - viewportWidth() / 2
	}

	const playheadX = () => {
		if (isZoomed()) return viewportWidth() / 2
		return timeToX(props.session.currentTime())
	}

	const getTimeAtClientX = (clientX: number): number => {
		const hasViewport = viewportElement !== undefined
		if (!hasViewport) return 0
		const viewportLeft = viewportElement.getBoundingClientRect().left
		const trackX = clientX - viewportLeft + scrollOffset()
		return trackX / pixelsPerSecond()
	}

	// ---- Sizing ----

	onMount(() => {
		const hasViewport = viewportElement !== undefined
		if (!hasViewport) return
		const observedElement = viewportElement

		const resizeObserver = new ResizeObserver(() => {
			const measuredWidth = observedElement.clientWidth
			setViewportWidth(measuredWidth)
			props.session.setReelWidth(measuredWidth)
		})

		resizeObserver.observe(observedElement)
		observedElement.addEventListener('wheel', handleWheel, { passive: false })

		onCleanup(() => {
			resizeObserver.disconnect()
			observedElement.removeEventListener('wheel', handleWheel)
			window.clearTimeout(easeTimer)
		})
	})

	// Glide instead of jump when the view changes in one step.
	const easeNextMove = () => {
		window.clearTimeout(easeTimer)
		setIsEasing(true)
		easeTimer = window.setTimeout(() => setIsEasing(false), EASE_DURATION_MS)
	}

	createEffect(on(() => props.session.zoom(), easeNextMove, { defer: true }))

	// ---- Tiles ----

	const visibleTileIndexes = (): number[] => {
		if (!isReady()) return []
		const tileCount = Math.ceil(trackWidth() / REEL_TILE_WIDTH_PX)
		const firstVisible = Math.floor(scrollOffset() / REEL_TILE_WIDTH_PX) - OVERSCAN_TILES
		const lastVisible = Math.ceil((scrollOffset() + viewportWidth()) / REEL_TILE_WIDTH_PX) + OVERSCAN_TILES
		const firstIndex = Math.max(0, firstVisible)
		const lastIndex = Math.min(tileCount - 1, lastVisible)
		const visibleCount = Math.max(0, lastIndex - firstIndex + 1)
		return Array.from({ length: visibleCount }, (_, offsetIndex) => firstIndex + offsetIndex)
	}

	const getTileThumbnailUrl = (tileIndex: number): string | null => {
		const tileCenterTime = ((tileIndex + 0.5) * REEL_TILE_WIDTH_PX) / pixelsPerSecond()
		const thumbnailUrls = props.session.thumbnailUrls()
		const thumbnailIndex = getThumbnailIndexForTime(tileCenterTime, duration(), thumbnailUrls.length)
		return thumbnailUrls[thumbnailIndex] ?? null
	}

	// ---- Marks ----

	const startX = () => {
		const startTime = props.session.startTime()
		const hasStart = startTime !== null
		if (!hasStart) return null
		return timeToX(startTime)
	}

	const endX = () => {
		const endTime = props.session.endTime()
		const hasEnd = endTime !== null
		if (!hasEnd) return null
		return timeToX(endTime)
	}

	const hasStart = () => startX() !== null
	const hasEnd = () => endX() !== null
	const hasRange = () => hasStart() && hasEnd()

	const snapToMark = (time: number): number => {
		const markTimes = [props.session.startTime(), props.session.endTime()]

		for (const markTime of markTimes) {
			const hasMark = markTime !== null
			if (!hasMark) continue
			const distancePx = Math.abs(timeToX(markTime) - timeToX(time))
			const isClose = distancePx <= MARK_SNAP_PX
			if (isClose) return markTime
		}

		return time
	}

	// ---- Pointer gestures ----

	const getPinchDistance = (): number => {
		const positions = [...pointerPositions.values()]
		const hasTwoPointers = positions.length >= 2
		if (!hasTwoPointers) return 0
		return Math.abs(positions[0] - positions[1])
	}

	const handlePointerDown = (event: PointerEvent) => {
		const isSecondaryMouseButton = event.pointerType === 'mouse' && event.button !== 0
		if (isSecondaryMouseButton) return
		const target = event.currentTarget as HTMLDivElement
		target.setPointerCapture(event.pointerId)
		pointerPositions.set(event.pointerId, event.clientX)
		props.session.pause()

		const isPinching = pointerPositions.size >= 2
		if (isPinching) {
			drag = null
			pinch = { startDistance: getPinchDistance() }
			return
		}

		drag = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startTime: props.session.currentTime(),
			isZoomed: isZoomed(),
			didMove: false,
		}
	}

	const handlePinchMove = (activePinch: PinchT) => {
		const hasStartDistance = activePinch.startDistance > 0
		if (!hasStartDistance) return
		const ratio = getPinchDistance() / activePinch.startDistance
		const isPinchingOut = ratio >= PINCH_IN_RATIO
		const isPinchingIn = ratio <= PINCH_OUT_RATIO
		if (isPinchingOut) props.session.zoomIn()
		if (isPinchingIn) props.session.zoomOut()
		const didStep = isPinchingOut || isPinchingIn
		if (didStep) activePinch.startDistance = getPinchDistance()
	}

	const handlePointerMove = (event: PointerEvent) => {
		const isTracked = pointerPositions.has(event.pointerId)
		if (!isTracked) return
		pointerPositions.set(event.pointerId, event.clientX)

		const activePinch = pinch
		const hasPinch = activePinch !== null
		if (hasPinch) return handlePinchMove(activePinch)

		const activeDrag = drag
		const isDragPointer = activeDrag !== null && activeDrag.pointerId === event.pointerId
		if (!isDragPointer) return
		const deltaX = event.clientX - activeDrag.startX
		const isPastSlop = Math.abs(deltaX) >= TAP_SLOP_PX
		if (!activeDrag.didMove && !isPastSlop) return
		activeDrag.didMove = true

		// Zoomed, the film follows the finger. At Fit, the
		// playhead does.
		if (activeDrag.isZoomed) return props.session.seekTo(activeDrag.startTime - deltaX / pixelsPerSecond())
		props.session.seekTo(getTimeAtClientX(event.clientX))
	}

	const handlePointerUp = (event: PointerEvent) => {
		pointerPositions.delete(event.pointerId)
		const activeDrag = drag
		const isDragPointer = activeDrag !== null && activeDrag.pointerId === event.pointerId
		const isTap = isDragPointer && !activeDrag.didMove
		const hasNoPointers = pointerPositions.size === 0
		if (hasNoPointers) pinch = null
		if (isDragPointer) drag = null
		if (!isTap) return
		const tappedTime = snapToMark(getTimeAtClientX(event.clientX))
		if (isZoomed()) easeNextMove()
		props.session.seekTo(tappedTime)
	}

	const handlePointerCancel = (event: PointerEvent) => {
		pointerPositions.delete(event.pointerId)
		const isDragPointer = drag !== null && drag.pointerId === event.pointerId
		if (isDragPointer) drag = null
		const hasNoPointers = pointerPositions.size === 0
		if (hasNoPointers) pinch = null
	}

	// Ctrl/cmd + wheel (and trackpad pinch) zooms. A plain
	// wheel or two-finger swipe moves through the video.
	function handleWheel(event: WheelEvent) {
		if (!isReady()) return
		event.preventDefault()
		const isZoomGesture = event.ctrlKey || event.metaKey

		if (isZoomGesture) {
			wheelZoomDelta += event.deltaY
			const shouldZoomIn = wheelZoomDelta <= -WHEEL_ZOOM_THRESHOLD
			const shouldZoomOut = wheelZoomDelta >= WHEEL_ZOOM_THRESHOLD
			if (shouldZoomIn) props.session.zoomIn()
			if (shouldZoomOut) props.session.zoomOut()
			if (shouldZoomIn || shouldZoomOut) wheelZoomDelta = 0
			return
		}

		const isHorizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY)
		const wheelDelta = isHorizontal ? event.deltaX : event.deltaY
		props.session.pause()
		props.session.seekTo(props.session.currentTime() + wheelDelta / pixelsPerSecond())
	}

	// ---- Keyboard (when the reel itself has focus) ----

	const handleKeyDown = (event: KeyboardEvent) => {
		const isLeft = event.key === 'ArrowLeft'
		const isRight = event.key === 'ArrowRight'
		const isArrow = isLeft || isRight
		if (!isArrow) return
		event.preventDefault()
		event.stopPropagation()
		const direction = isLeft ? -1 : 1
		if (event.shiftKey) return props.session.stepSeconds(direction)
		props.session.stepFrames(direction)
	}

	// ---- Styles ----

	const trackStyle = (): JSX.CSSProperties => {
		return {
			width: `${trackWidth()}px`,
			transform: `translate3d(${-scrollOffset()}px, 0, 0)`,
			'--reel-start': `${startX() ?? 0}px`,
			'--reel-end': `${endX() ?? trackWidth()}px`,
		}
	}

	const playheadStyle = (): JSX.CSSProperties => {
		return { transform: `translate3d(${playheadX()}px, 0, 0)` }
	}

	const reelClass = () => {
		const classNames = ['reel']
		if (!isReady()) classNames.push('isLoading')
		if (isEasing()) classNames.push('isEasing')
		if (isZoomed()) classNames.push('isZoomed')
		return classNames.join(' ')
	}

	const ariaValueText = () => `${props.session.currentTime().toFixed(1)} seconds of ${duration().toFixed(1)}`

	return (
		<div class={reelClass()}>
			<div
				ref={viewportElement}
				class='reel-viewport'
				role='slider'
				tabindex='0'
				aria-label='Playhead'
				aria-valuemin={0}
				aria-valuemax={duration()}
				aria-valuenow={props.session.currentTime()}
				aria-valuetext={ariaValueText()}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onPointerCancel={handlePointerCancel}
				onKeyDown={handleKeyDown}
			>
				<Show when={isReady()} fallback={<div class='reel-placeholder' />}>
					<div class='reel-track' style={trackStyle()}>
						<div class='reel-tiles'>
							<For each={visibleTileIndexes()}>
								{(tileIndex) => <ReelTile tileIndex={tileIndex} thumbnailUrl={getTileThumbnailUrl(tileIndex)} />}
							</For>
						</div>

						<Show when={hasStart()}>
							<div class='reel-shade isBefore' />
							<div class='reel-mark isStart' />
						</Show>

						<Show when={hasEnd()}>
							<div class='reel-shade isAfter' />
							<div class='reel-mark isEnd' />
						</Show>

						<Show when={hasRange()}>
							<div class='reel-window' />
						</Show>
					</div>

					<div class='reel-playhead' style={playheadStyle()}>
						<div class='reel-playhead-knob' />
					</div>
				</Show>
			</div>
		</div>
	)
}

type ReelTilePropsT = {
	tileIndex: number
	thumbnailUrl: string | null
}

const ReelTile = (props: ReelTilePropsT) => {
	const hasThumbnail = () => props.thumbnailUrl !== null
	const tileStyle = (): JSX.CSSProperties => ({ left: `${props.tileIndex * REEL_TILE_WIDTH_PX}px` })

	return (
		<div class='reel-tile' style={tileStyle()}>
			<Show when={hasThumbnail()}>
				<img class='reel-tile-image' src={props.thumbnailUrl ?? undefined} alt='' draggable={false} />
			</Show>
		</div>
	)
}
