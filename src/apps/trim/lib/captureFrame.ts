import { downloadFile } from './saveFile'

const SECONDS_PER_MINUTE = 60

// "clip.mov" at 6.033s becomes "clip-frame-0m06.033s.png".
const getFrameFileName = (sourceName: string, time: number): string => {
	const baseName = sourceName.replace(/\.[^.]+$/, '') || 'video'
	const minutes = Math.floor(time / SECONDS_PER_MINUTE)
	const seconds = (time % SECONDS_PER_MINUTE).toFixed(3).padStart(6, '0')
	return `${baseName}-frame-${minutes}m${seconds}s.png`
}

const getCanvasBlob = (canvas: HTMLCanvasElement): Promise<Blob | null> => {
	return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}

// Draws exactly what the video is showing, at the video's
// own resolution, and downloads it as a PNG in one go.
export const captureFrame = async (video: HTMLVideoElement, sourceName: string): Promise<boolean> => {
	const hasFrame = video.videoWidth > 0 && video.videoHeight > 0
	if (!hasFrame) return false
	const canvas = document.createElement('canvas')
	canvas.width = video.videoWidth
	canvas.height = video.videoHeight
	const context = canvas.getContext('2d')
	const hasContext = context !== null
	if (!hasContext) return false
	context.drawImage(video, 0, 0, canvas.width, canvas.height)
	const frameBlob = await getCanvasBlob(canvas)
	const hasBlob = frameBlob !== null
	if (!hasBlob) return false
	const fileName = getFrameFileName(sourceName, video.currentTime)
	const frameFile = new File([frameBlob], fileName, { type: 'image/png' })
	downloadFile(frameFile)
	return true
}
