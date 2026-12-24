import to from 'await-to-js'
import { createSignal } from 'solid-js'
import { createThumbnailer } from '../lib/createThumbnailer'
import type { ThumbnailerT } from '../lib/createThumbnailer'
import { createGifJob } from '../lib/exportGif'
import { checkIsCancelledError, checkIsFriendlyError } from '../lib/exportJob'
import type { ExportFormatT, ExportJobT } from '../lib/exportJob'
import { createMp4Job } from '../lib/exportMp4'
import { clampViewStart, getMaxZoomStep, getVisibleSeconds } from '../lib/reelViewport'
import { saveFile } from '../lib/saveFile'

export type TrimPhaseT = 'picking' | 'editing' | 'exporting' | 'done' | 'failed'

export type ExportResultT = {
	file: File
	url: string
	clipLength: number
	format: ExportFormatT
}

export type ClipRangeT = {
	start: number
	end: number
}

type SeekStateT = {
	isSeeking: boolean
	pendingTime: number | null
}

// Within this of the end, pressing play starts over.
const END_TOLERANCE_SECONDS = 0.05

// Used until the video's real frame rate is known.
const DEFAULT_FRAME_SECONDS = 1 / 30

const GENERIC_FAILURE_MESSAGE = 'Something went wrong while exporting. Try a shorter clip or a different video.'

export const createTrimSession = () => {
	const [phase, setPhase] = createSignal<TrimPhaseT>('picking')
	const [sourceFile, setSourceFile] = createSignal<File | null>(null)
	const [sourceUrl, setSourceUrl] = createSignal<string | null>(null)
	const [duration, setDuration] = createSignal(0)
	const [currentTime, setCurrentTime] = createSignal(0)
	const [isPlaying, setIsPlaying] = createSignal(false)
	const [startTime, setStartTime] = createSignal<number | null>(null)
	const [endTime, setEndTime] = createSignal<number | null>(null)
	const [playbackRate, setPlaybackRateSignal] = createSignal(1)
	const [frameSeconds, setFrameSeconds] = createSignal(DEFAULT_FRAME_SECONDS)
	const [zoomStep, setZoomStepSignal] = createSignal(0)
	const [viewStart, setViewStart] = createSignal(0)
	const [thumbnailVersion, setThumbnailVersion] = createSignal(0)
	const [exportFormat, setExportFormat] = createSignal<ExportFormatT>('mp4')
	const [exportProgress, setExportProgress] = createSignal(0)
	const [result, setResult] = createSignal<ExportResultT | null>(null)
	const [failureMessage, setFailureMessage] = createSignal('')
	const [isSaving, setIsSaving] = createSignal(false)

	let videoElement: HTMLVideoElement | null = null
	let playbackFrameId = 0
	let thumbnailer: ThumbnailerT | null = null
	let exportJob: ExportJobT | null = null
	const seekState: SeekStateT = { isSeeking: false, pendingTime: null }

	// ---- Cleanup helpers ----

	const revokeThumbnails = () => {
		const currentThumbnailer = thumbnailer
		const hasThumbnailer = currentThumbnailer !== null
		if (hasThumbnailer) currentThumbnailer.dispose()
		thumbnailer = null
	}

	const revokeResult = () => {
		const currentResult = result()
		const hasResult = currentResult !== null
		if (hasResult) URL.revokeObjectURL(currentResult.url)
		setResult(null)
	}

	const revokeSource = () => {
		const currentSourceUrl = sourceUrl()
		const hasSourceUrl = currentSourceUrl !== null
		if (hasSourceUrl) URL.revokeObjectURL(currentSourceUrl)
		setSourceUrl(null)
		setSourceFile(null)
	}

	const resetEditor = () => {
		cancelAnimationFrame(playbackFrameId)
		setIsPlaying(false)
		setDuration(0)
		setCurrentTime(0)
		setStartTime(null)
		setEndTime(null)
		setFrameSeconds(DEFAULT_FRAME_SECONDS)
		setZoomStepSignal(0)
		setViewStart(0)
		seekState.isSeeking = false
		seekState.pendingTime = null
	}

	// ---- Picking ----

	const pickFile = (file: File) => {
		revokeThumbnails()
		revokeResult()
		revokeSource()
		resetEditor()
		const fileUrl = URL.createObjectURL(file)
		setSourceFile(file)
		setSourceUrl(fileUrl)
		setPhase('editing')
	}

	// ---- Thumbnails ----

	const startThumbnails = (file: File) => {
		thumbnailer = createThumbnailer({
			file,
			onThumbnail: () => setThumbnailVersion((version) => version + 1),
			onFrameDuration: setFrameSeconds,
		})
	}

	const requestThumbnails = (times: number[]) => {
		thumbnailer?.request(times)
	}

	const getThumbnailUrl = (time: number): string | null => {
		// Read so the reel re-renders as thumbnails arrive.
		thumbnailVersion()
		return thumbnailer?.getUrl(time) ?? null
	}

	// ---- Reel view ----

	const maxZoomStep = () => getMaxZoomStep(duration())
	const visibleSeconds = () => getVisibleSeconds(duration(), zoomStep())

	const panReelTo = (nextViewStart: number) => {
		setViewStart(clampViewStart(nextViewStart, duration(), visibleSeconds()))
	}

	// Zooming centers on the playhead, since that's the spot
	// being fine-tuned.
	const setZoomStep = (nextZoomStep: number) => {
		const clampedZoomStep = Math.min(maxZoomStep(), Math.max(0, nextZoomStep))
		setZoomStepSignal(clampedZoomStep)
		panReelTo(currentTime() - visibleSeconds() / 2)
	}

	const revealTime = (time: number) => {
		const isBeforeView = time < viewStart()
		const isAfterView = time > viewStart() + visibleSeconds()
		const isInView = !isBeforeView && !isAfterView
		if (isInView) return
		panReelTo(time - visibleSeconds() / 2)
	}

	// During playback the reel turns like a page, so frames
	// hold still long enough to look at.
	const followPlayhead = (time: number) => {
		const isInView = time >= viewStart() && time <= viewStart() + visibleSeconds()
		if (isInView) return
		panReelTo(time)
	}

	// ---- Video element ----

	const handleLoadedMetadata = () => {
		const element = videoElement
		const file = sourceFile()
		const isReady = element !== null && file !== null
		if (!isReady) return
		const hasFiniteDuration = Number.isFinite(element.duration) && element.duration > 0
		if (!hasFiniteDuration) return
		// Loading a source resets the rate, so it's applied again here.
		element.playbackRate = playbackRate()
		revokeThumbnails()
		startThumbnails(file)
		setDuration(element.duration)
	}

	const loopAtClipEnd = (element: HTMLVideoElement) => {
		const clipRange = getClipRange()
		const hasRange = clipRange !== null
		if (!hasRange) return
		if (seekState.isSeeking) return
		const hasReachedEnd = element.currentTime >= clipRange.end
		if (hasReachedEnd) seekTo(clipRange.start)
	}

	const trackPlayback = () => {
		const element = videoElement
		const hasElement = element !== null
		if (!hasElement) return
		loopAtClipEnd(element)
		setCurrentTime(element.currentTime)
		followPlayhead(element.currentTime)
		playbackFrameId = requestAnimationFrame(trackPlayback)
	}

	const handlePlay = () => {
		setIsPlaying(true)
		cancelAnimationFrame(playbackFrameId)
		playbackFrameId = requestAnimationFrame(trackPlayback)
	}

	const handlePause = () => {
		setIsPlaying(false)
		cancelAnimationFrame(playbackFrameId)
		const element = videoElement
		const hasElement = element !== null
		if (hasElement) setCurrentTime(element.currentTime)
	}

	// A clip that ends with the video never crosses its end
	// marker, so the loop picks up from here instead.
	const handleEnded = () => {
		handlePause()
		const hasRange = getClipRange() !== null
		if (hasRange) play()
	}

	const handleSeeked = () => {
		seekState.isSeeking = false
		const pendingTime = seekState.pendingTime
		const hasPendingTime = pendingTime !== null
		if (!hasPendingTime) return
		seekState.pendingTime = null
		seekTo(pendingTime)
	}

	const attachVideo = (element: HTMLVideoElement) => {
		videoElement = element
		element.addEventListener('loadedmetadata', handleLoadedMetadata)
		element.addEventListener('play', handlePlay)
		element.addEventListener('pause', handlePause)
		element.addEventListener('ended', handleEnded)
		element.addEventListener('seeked', handleSeeked)
	}

	const detachVideo = (element: HTMLVideoElement) => {
		cancelAnimationFrame(playbackFrameId)
		element.removeEventListener('loadedmetadata', handleLoadedMetadata)
		element.removeEventListener('play', handlePlay)
		element.removeEventListener('pause', handlePause)
		element.removeEventListener('ended', handleEnded)
		element.removeEventListener('seeked', handleSeeked)
		const isCurrentElement = videoElement === element
		if (isCurrentElement) videoElement = null
	}

	// ---- Playback ----

	const clampTime = (time: number): number => {
		return Math.min(duration(), Math.max(0, time))
	}

	// Seeks are coalesced: while one is in flight, only the
	// latest requested time is kept. Scrubbing stays smooth
	// on phones where each seek is slow.
	const seekTo = (time: number) => {
		const clampedTime = clampTime(time)
		setCurrentTime(clampedTime)
		const element = videoElement
		const hasElement = element !== null
		if (!hasElement) return

		if (seekState.isSeeking) {
			seekState.pendingTime = clampedTime
			return
		}

		seekState.isSeeking = true
		element.currentTime = clampedTime
	}

	const jumpTo = (time: number) => {
		seekTo(time)
		revealTime(currentTime())
	}

	const stepFrames = (frameCount: number) => {
		pause()
		jumpTo(currentTime() + frameCount * frameSeconds())
	}

	const setPlaybackRate = (rate: number) => {
		setPlaybackRateSignal(rate)
		const element = videoElement
		const hasElement = element !== null
		if (hasElement) element.playbackRate = rate
	}

	// With both markers set, play always stays inside the clip.
	const getRestartTime = (time: number): number | null => {
		const clipRange = getClipRange()
		const hasRange = clipRange !== null
		const playStart = hasRange ? clipRange.start : (startTime() ?? 0)
		const playEnd = hasRange ? clipRange.end : duration()
		const isAtEnd = time >= playEnd - Math.min(END_TOLERANCE_SECONDS, frameSeconds())
		const isBeforeClip = hasRange && time < playStart
		const shouldRestart = isAtEnd || isBeforeClip
		return shouldRestart ? playStart : null
	}

	const play = () => {
		const element = videoElement
		const hasElement = element !== null
		if (!hasElement) return
		const restartTime = getRestartTime(element.currentTime)
		const shouldRestart = restartTime !== null
		if (shouldRestart) jumpTo(restartTime)
		element.play().catch((playError: unknown) => console.warn('Trim: playback blocked', playError))
	}

	const pause = () => {
		const element = videoElement
		const hasElement = element !== null
		if (!hasElement) return
		element.pause()
	}

	const togglePlay = () => {
		if (isPlaying()) return pause()
		play()
	}

	// ---- Marks ----

	// Setting a start at or after the end clears the end
	// (and the reverse), so the range is always valid.
	const markStart = () => {
		const markTime = currentTime()
		const currentEnd = endTime()
		const isPastEnd = currentEnd !== null && markTime >= currentEnd
		if (isPastEnd) setEndTime(null)
		setStartTime(markTime)
	}

	const markEnd = () => {
		const markTime = currentTime()
		const currentStart = startTime()
		const isBeforeStart = currentStart !== null && markTime <= currentStart
		if (isBeforeStart) setStartTime(null)
		setEndTime(markTime)
	}

	const clearStart = () => setStartTime(null)
	const clearEnd = () => setEndTime(null)

	const getClipRange = (): ClipRangeT | null => {
		const start = startTime()
		const end = endTime()
		const hasRange = start !== null && end !== null
		if (!hasRange) return null
		return { start, end }
	}

	const getClipLength = (): number | null => {
		const clipRange = getClipRange()
		const hasRange = clipRange !== null
		if (!hasRange) return null
		return clipRange.end - clipRange.start
	}

	// ---- Exporting ----

	const getFailureMessage = (exportError: Error): string => {
		const isFriendly = checkIsFriendlyError(exportError)
		if (isFriendly) return exportError.message
		return GENERIC_FAILURE_MESSAGE
	}

	const startExport = async (format: ExportFormatT) => {
		const file = sourceFile()
		const clipRange = getClipRange()
		const canExport = file !== null && clipRange !== null
		if (!canExport) return
		pause()
		revokeResult()
		setExportProgress(0)
		setExportFormat(format)
		setPhase('exporting')
		const createJob = format === 'gif' ? createGifJob : createMp4Job

		const job = createJob({
			file,
			startTime: clipRange.start,
			endTime: clipRange.end,
			onProgress: setExportProgress,
		})

		exportJob = job
		const exportOutcome = await to(job.result)
		exportJob = null
		const exportError = exportOutcome[0]
		const didFail = exportError !== null

		if (didFail) {
			const wasCancelled = checkIsCancelledError(exportError)
			if (wasCancelled) return setPhase('editing')
			console.error('Trim: export failed', exportError)
			setFailureMessage(getFailureMessage(exportError))
			setPhase('failed')
			return
		}

		const exportedFile = exportOutcome[1] as File
		const resultUrl = URL.createObjectURL(exportedFile)
		const clipLength = clipRange.end - clipRange.start
		setResult({ file: exportedFile, url: resultUrl, clipLength, format })
		setPhase('done')
	}

	const cancelExport = async () => {
		const job = exportJob
		const hasJob = job !== null
		if (!hasJob) return
		await job.cancel()
	}

	const returnToEditor = () => {
		revokeResult()
		setPhase('editing')
	}

	// ---- Saving ----

	const saveResult = async () => {
		const currentResult = result()
		const hasResult = currentResult !== null
		if (!hasResult) return
		setIsSaving(true)
		await saveFile(currentResult.file)
		setIsSaving(false)
	}

	return {
		phase,
		sourceFile,
		sourceUrl,
		duration,
		currentTime,
		isPlaying,
		startTime,
		endTime,
		playbackRate,
		zoomStep,
		maxZoomStep,
		viewStart,
		visibleSeconds,
		exportFormat,
		exportProgress,
		result,
		failureMessage,
		isSaving,
		pickFile,
		attachVideo,
		detachVideo,
		seekTo,
		jumpTo,
		stepFrames,
		setPlaybackRate,
		setZoomStep,
		panReelTo,
		requestThumbnails,
		getThumbnailUrl,
		play,
		pause,
		togglePlay,
		markStart,
		markEnd,
		clearStart,
		clearEnd,
		getClipLength,
		startExport,
		cancelExport,
		returnToEditor,
		saveResult,
	}
}

export type TrimSessionT = ReturnType<typeof createTrimSession>
