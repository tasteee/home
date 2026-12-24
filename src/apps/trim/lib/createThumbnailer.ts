import { ALL_FORMATS, BlobSource, CanvasSink, Input } from 'mediabunny'

// Rendered at 2x the tile size so thumbnails stay sharp.
const THUMBNAIL_WIDTH_PX = 112
const THUMBNAIL_HEIGHT_PX = 144
const THUMBNAIL_JPEG_QUALITY = 0.72
const FRAME_RATE_SAMPLE_PACKETS = 60

export type ThumbnailerOptionsT = {
	file: File
	onThumbnail: () => void
	onFrameDuration: (frameDuration: number) => void
}

export type ThumbnailerT = {
	request: (times: number[]) => void
	getUrl: (time: number) => string | null
	dispose: () => void
}

type AnyCanvasT = HTMLCanvasElement | OffscreenCanvas

const getCanvasBlob = async (canvas: AnyCanvasT): Promise<Blob | null> => {
	const hasOffscreenCanvas = typeof OffscreenCanvas !== 'undefined'
	const isOffscreenCanvas = hasOffscreenCanvas && canvas instanceof OffscreenCanvas
	const blobOptions = { type: 'image/jpeg', quality: THUMBNAIL_JPEG_QUALITY }
	if (isOffscreenCanvas) return canvas.convertToBlob(blobOptions)
	const htmlCanvas = canvas as HTMLCanvasElement

	return new Promise((resolve) => {
		htmlCanvas.toBlob(resolve, blobOptions.type, blobOptions.quality)
	})
}

// Draws thumbnails for whatever the reel is showing now.
// A new request replaces the old one, so zooming and panning
// never wait on tiles that already left the screen.
//
// Thumbnails are a nice-to-have. If decoding fails, tiles
// stay as quiet placeholders and the editor keeps working.
export const createThumbnailer = (options: ThumbnailerOptionsT): ThumbnailerT => {
	const input = new Input({ source: new BlobSource(options.file), formats: ALL_FORMATS })
	const urlByTime = new Map<number, string>()
	let wantedTimes: number[] = []
	let requestVersion = 0
	let isRendering = false
	let isDisposed = false

	const openSink = async (): Promise<CanvasSink | null> => {
		const videoTrack = await input.getPrimaryVideoTrack()
		const hasVideoTrack = videoTrack !== null
		if (!hasVideoTrack) return null

		const packetStats = await videoTrack.computePacketStats(FRAME_RATE_SAMPLE_PACKETS)
		const hasFrameRate = Number.isFinite(packetStats.averagePacketRate) && packetStats.averagePacketRate > 0
		if (hasFrameRate && !isDisposed) options.onFrameDuration(1 / packetStats.averagePacketRate)

		const canDecode = await videoTrack.canDecode()
		if (!canDecode) return null
		return new CanvasSink(videoTrack, { width: THUMBNAIL_WIDTH_PX, height: THUMBNAIL_HEIGHT_PX, fit: 'cover' })
	}

	const sinkPromise = openSink()
	// Failures are reported by renderWanted. This covers a video
	// that is swapped out before anything was requested.
	sinkPromise.catch(() => undefined)

	const renderBatch = async (sink: CanvasSink, times: number[], batchVersion: number) => {
		let timeIndex = 0

		for await (const wrappedCanvas of sink.canvasesAtTimestamps(times)) {
			const time = times[timeIndex]
			timeIndex += 1
			if (isDisposed) return
			const thumbnailBlob = wrappedCanvas === null ? null : await getCanvasBlob(wrappedCanvas.canvas)
			if (isDisposed) return
			// An empty entry stops a missing frame from being retried forever.
			const thumbnailUrl = thumbnailBlob === null ? '' : URL.createObjectURL(thumbnailBlob)
			urlByTime.set(time, thumbnailUrl)
			options.onThumbnail()
			const isOutdated = batchVersion !== requestVersion
			if (isOutdated) return
		}
	}

	const getMissingTimes = (): number[] => wantedTimes.filter((time) => !urlByTime.has(time))

	const renderWanted = async () => {
		if (isRendering) return
		isRendering = true

		try {
			const sink = await sinkPromise
			const hasSink = sink !== null
			let missingTimes = getMissingTimes()

			while (hasSink && !isDisposed && missingTimes.length > 0) {
				await renderBatch(sink, missingTimes, requestVersion)
				missingTimes = getMissingTimes()
			}
		} catch (thumbnailError) {
			if (!isDisposed) console.warn('Trim: thumbnails unavailable', thumbnailError)
		} finally {
			isRendering = false
			if (isDisposed) input.dispose()
		}
	}

	const request = (times: number[]) => {
		if (isDisposed) return
		wantedTimes = times
		requestVersion += 1
		renderWanted()
	}

	// While the exact frame loads, the closest one already
	// drawn stands in, so zooming never flashes empty.
	const getUrl = (time: number): string | null => {
		const exactUrl = urlByTime.get(time)
		if (exactUrl) return exactUrl
		let nearestUrl: string | null = null
		let nearestDistance = Infinity

		for (const [thumbnailTime, thumbnailUrl] of urlByTime) {
			const distance = Math.abs(thumbnailTime - time)
			const isCloser = thumbnailUrl !== '' && distance < nearestDistance
			if (!isCloser) continue
			nearestUrl = thumbnailUrl
			nearestDistance = distance
		}

		return nearestUrl
	}

	const dispose = () => {
		isDisposed = true
		for (const thumbnailUrl of urlByTime.values()) URL.revokeObjectURL(thumbnailUrl)
		urlByTime.clear()
		if (!isRendering) input.dispose()
	}

	return { request, getUrl, dispose }
}
