import { GIFEncoder, applyPalette, quantize } from 'gifenc'
import { ALL_FORMATS, BlobSource, CanvasSink, Input } from 'mediabunny'
import type { InputVideoTrack } from 'mediabunny'
import { buildOutputName, createCancelledError, createFriendlyError } from './exportJob'
import type { ExportJobT, ExportRequestT } from './exportJob'

// GIF stores delays in hundredths of a second, so 70ms is
// exact where a round 15 frames per second would drift.
const GIF_FRAME_DELAY_MS = 70
const GIF_MAX_SIDE_PX = 480
const GIF_COLOR_COUNT = 256

type GifJobStateT = {
	wasCancelled: boolean
}

type GifSizeT = {
	width: number
	height: number
}

const getGifSize = (videoTrack: InputVideoTrack): GifSizeT => {
	const longestSide = Math.max(videoTrack.displayWidth, videoTrack.displayHeight)
	const scale = Math.min(1, GIF_MAX_SIDE_PX / longestSide)
	const width = Math.max(1, Math.round(videoTrack.displayWidth * scale))
	const height = Math.max(1, Math.round(videoTrack.displayHeight * scale))
	return { width, height }
}

const getFrameTimes = (request: ExportRequestT): number[] => {
	const frameSeconds = GIF_FRAME_DELAY_MS / 1000
	const clipLength = request.endTime - request.startTime
	const frameCount = Math.max(1, Math.round(clipLength / frameSeconds))
	return Array.from({ length: frameCount }, (_, frameIndex) => request.startTime + frameIndex * frameSeconds)
}

// Lets the progress bar paint and the Cancel button respond.
const yieldToPage = () => new Promise((resolve) => setTimeout(resolve, 0))

const encodeGif = async (request: ExportRequestT, jobState: GifJobStateT, input: Input): Promise<File> => {
	const videoTrack = await input.getPrimaryVideoTrack()
	const canDecode = videoTrack !== null && (await videoTrack.canDecode())
	if (!canDecode) throw createFriendlyError("This browser can't read this video's format.")

	const { width, height } = getGifSize(videoTrack)
	const frameTimes = getFrameTimes(request)
	const sink = new CanvasSink(videoTrack, { width, height, fit: 'fill' })
	const readCanvas = new OffscreenCanvas(width, height)
	const readContext = readCanvas.getContext('2d', { willReadFrequently: true })
	const hasReadContext = readContext !== null
	if (!hasReadContext) throw createFriendlyError("This browser can't draw the GIF frames.")

	const encoder = GIFEncoder()
	let framesDone = 0
	let framesWritten = 0

	for await (const wrappedCanvas of sink.canvasesAtTimestamps(frameTimes)) {
		if (jobState.wasCancelled) throw createCancelledError()
		const hasFrame = wrappedCanvas !== null

		if (hasFrame) {
			readContext.drawImage(wrappedCanvas.canvas, 0, 0)
			const pixels = readContext.getImageData(0, 0, width, height).data
			const palette = quantize(pixels, GIF_COLOR_COUNT)
			const colorIndexes = applyPalette(pixels, palette)
			encoder.writeFrame(colorIndexes, width, height, { palette, delay: GIF_FRAME_DELAY_MS })
			framesWritten += 1
		}

		framesDone += 1
		request.onProgress(framesDone / frameTimes.length)
		await yieldToPage()
	}

	if (jobState.wasCancelled) throw createCancelledError()
	if (framesWritten === 0) throw createFriendlyError('No frames were found between your start and end.')
	encoder.finish()
	const outputName = buildOutputName(request.file.name, 'gif')
	return new File([encoder.bytes()], outputName, { type: 'image/gif' })
}

const runGifExport = async (request: ExportRequestT, jobState: GifJobStateT): Promise<File> => {
	const input = new Input({ source: new BlobSource(request.file), formats: ALL_FORMATS })

	try {
		return await encodeGif(request, jobState, input)
	} finally {
		input.dispose()
	}
}

export const createGifJob = (request: ExportRequestT): ExportJobT => {
	const jobState: GifJobStateT = { wasCancelled: false }

	const cancel = async () => {
		jobState.wasCancelled = true
	}

	const result = runGifExport(request, jobState)
	return { result, cancel }
}
