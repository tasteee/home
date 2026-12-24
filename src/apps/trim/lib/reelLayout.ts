// Must match --reel-tile-width in reel.css.
export const REEL_TILE_WIDTH_PX = 48

// Zoom stops are multiples of "fit", where the whole video
// spans the reel. The deepest stop shows about this many
// pixels per second, which is a few pixels per frame.
const MAX_PIXELS_PER_SECOND = 320
const ZOOM_STOPS = [1, 2, 4, 8, 16, 32, 64, 128, 256]

const MIN_THUMBNAIL_COUNT = 16
const MAX_THUMBNAIL_COUNT = 96
const THUMBNAILS_PER_SECOND = 2

// Thumbnails are decoded once per video. Tiles at any zoom
// borrow the nearest one, so zooming never waits on decoding.
export const getThumbnailTimes = (duration: number): number[] => {
	const wantedCount = Math.ceil(duration * THUMBNAILS_PER_SECOND)
	const thumbnailCount = Math.min(MAX_THUMBNAIL_COUNT, Math.max(MIN_THUMBNAIL_COUNT, wantedCount))
	const thumbnailSeconds = duration / thumbnailCount
	const thumbnailIndexes = Array.from({ length: thumbnailCount }, (_, thumbnailIndex) => thumbnailIndex)
	return thumbnailIndexes.map((thumbnailIndex) => (thumbnailIndex + 0.5) * thumbnailSeconds)
}

export const getThumbnailIndexForTime = (time: number, duration: number, thumbnailCount: number): number => {
	const hasThumbnails = thumbnailCount > 0 && duration > 0
	if (!hasThumbnails) return 0
	const rawIndex = Math.floor((time / duration) * thumbnailCount)
	return Math.min(thumbnailCount - 1, Math.max(0, rawIndex))
}

// Always offers at least Fit and 2x, so zoom is never a dead
// control, even on very short clips.
export const getZoomStops = (duration: number, reelWidth: number): number[] => {
	const isMeasured = duration > 0 && reelWidth > 0
	if (!isMeasured) return [1]
	const fitPixelsPerSecond = reelWidth / duration
	const maxZoom = Math.max(2, MAX_PIXELS_PER_SECOND / fitPixelsPerSecond)
	return ZOOM_STOPS.filter((zoomStop) => zoomStop <= maxZoom)
}

export const formatZoom = (zoom: number): string => {
	const isFit = zoom <= 1
	if (isFit) return 'Fit'
	return `${zoom}×`
}
