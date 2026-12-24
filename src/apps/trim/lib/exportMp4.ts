import to from 'await-to-js'
import {
	ALL_FORMATS,
	BlobSource,
	BufferTarget,
	Conversion,
	Input,
	Mp4OutputFormat,
	Output,
	QUALITY_HIGH,
	canEncodeAudio,
} from 'mediabunny'
import { buildOutputName, createCancelledError, createFriendlyError } from './exportJob'
import type { ExportJobT, ExportRequestT } from './exportJob'

type Mp4JobStateT = {
	conversion: Conversion | null
	wasCancelled: boolean
}

// Some phones can decode AAC but not encode it. The WASM
// encoder only loads on those devices.
const ensureAacEncoder = async () => {
	const canEncodeAacNatively = await canEncodeAudio('aac')
	if (canEncodeAacNatively) return
	const aacEncoderModule = await import('@mediabunny/aac-encoder')
	aacEncoderModule.registerAacEncoder()
}

const getInvalidReason = (conversion: Conversion): string => {
	const hasDiscardedVideo = conversion.discardedTracks.some((discarded) => discarded.track.type === 'video')
	if (hasDiscardedVideo) return "This browser can't re-encode this video's format."
	return "This video couldn't be prepared for export."
}

type PreparedCutT = {
	conversion: Conversion
	input: Input
	target: BufferTarget
}

// Copying the original frames is faster, but a copy has to
// begin at a keyframe, which can be seconds before the start
// marker. That footage stays in the file, and some players
// show it. Re-encoding cuts on the exact frame, so copying is
// only for browsers that can't encode the video.
const prepareCut = async (request: ExportRequestT, shouldReencode: boolean): Promise<PreparedCutT> => {
	const input = new Input({ source: new BlobSource(request.file), formats: ALL_FORMATS })
	const target = new BufferTarget()
	const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target })

	const conversion = await Conversion.init({
		input,
		output,
		trim: { start: request.startTime, end: request.endTime },
		// Asking for a quality would also force a re-encode.
		video: shouldReencode ? { forceTranscode: true, quality: QUALITY_HIGH } : undefined,
		showWarnings: false,
	})

	return { conversion, input, target }
}

const runMp4Export = async (request: ExportRequestT, jobState: Mp4JobStateT): Promise<File> => {
	await ensureAacEncoder()
	const exactCut = await prepareCut(request, true)
	const canCutExactly = exactCut.conversion.isValid
	if (!canCutExactly) exactCut.input.dispose()
	const { conversion, input, target } = canCutExactly ? exactCut : await prepareCut(request, false)

	jobState.conversion = conversion
	if (jobState.wasCancelled) throw createCancelledError()

	if (!conversion.isValid) {
		const invalidReason = getInvalidReason(conversion)
		input.dispose()
		throw createFriendlyError(invalidReason)
	}

	conversion.onProgress = request.onProgress
	const executeOutcome = await to(conversion.execute())
	const executeError = executeOutcome[0]
	input.dispose()
	if (jobState.wasCancelled) throw createCancelledError()
	const didExecuteFail = executeError !== null
	if (didExecuteFail) throw executeError

	const outputBuffer = target.buffer
	const hasOutput = outputBuffer !== null
	if (!hasOutput) throw createFriendlyError('The export finished without a file.')
	const outputName = buildOutputName(request.file.name, 'mp4')
	return new File([outputBuffer], outputName, { type: 'video/mp4' })
}

export const createMp4Job = (request: ExportRequestT): ExportJobT => {
	const jobState: Mp4JobStateT = { conversion: null, wasCancelled: false }

	const cancel = async () => {
		jobState.wasCancelled = true
		const conversion = jobState.conversion
		const hasConversion = conversion !== null
		if (!hasConversion) return
		await conversion.cancel()
	}

	const result = runMp4Export(request, jobState)
	return { result, cancel }
}
