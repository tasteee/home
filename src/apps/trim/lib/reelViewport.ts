// The reel shows a window onto the video. Each zoom step
// halves how many seconds that window covers.

// Fully zoomed in, a single frame is wide enough to click.
const MIN_VISIBLE_SECONDS = 1

export const getMaxZoomStep = (duration: number): number => {
	const stepsToMinimum = Math.ceil(Math.log2(duration / MIN_VISIBLE_SECONDS))
	const hasSteps = Number.isFinite(stepsToMinimum)
	if (!hasSteps) return 0
	return Math.max(0, stepsToMinimum)
}

export const getVisibleSeconds = (duration: number, zoomStep: number): number => {
	return duration / 2 ** zoomStep
}

export const clampViewStart = (viewStart: number, duration: number, visibleSeconds: number): number => {
	const latestViewStart = Math.max(0, duration - visibleSeconds)
	return Math.min(latestViewStart, Math.max(0, viewStart))
}

// Tiles sit on a fixed grid in video time, so panning reuses
// them. One extra on each side hides the seams.
export const getVisibleTileIndexes = (
	viewStart: number,
	visibleSeconds: number,
	tileSeconds: number,
	duration: number,
): number[] => {
	const firstTileIndex = Math.max(0, Math.floor(viewStart / tileSeconds) - 1)
	const lastTileInVideo = Math.ceil(duration / tileSeconds - 0.001) - 1
	const lastTileIndex = Math.min(lastTileInVideo, Math.floor((viewStart + visibleSeconds) / tileSeconds) + 1)
	const tileCount = Math.max(0, lastTileIndex - firstTileIndex + 1)
	return Array.from({ length: tileCount }, (_, tileOffset) => firstTileIndex + tileOffset)
}
