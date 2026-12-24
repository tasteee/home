export type ExportFormatT = 'mp4' | 'gif'

export type ExportRequestT = {
	file: File
	startTime: number
	endTime: number
	onProgress: (progress: number) => void
}

export type ExportJobT = {
	result: Promise<File>
	cancel: () => Promise<void>
}

const CANCELLED_ERROR_NAME = 'ExportCancelledError'

// Errors with this name carry a message safe to show people.
const FRIENDLY_ERROR_NAME = 'ExportFriendlyError'

const createNamedError = (name: string, message: string): Error => {
	const namedError = new Error(message)
	namedError.name = name
	return namedError
}

export const createCancelledError = (): Error => {
	return createNamedError(CANCELLED_ERROR_NAME, 'Export was cancelled.')
}

export const createFriendlyError = (message: string): Error => {
	return createNamedError(FRIENDLY_ERROR_NAME, message)
}

export const checkIsCancelledError = (exportError: Error): boolean => {
	return exportError.name === CANCELLED_ERROR_NAME
}

export const checkIsFriendlyError = (exportError: Error): boolean => {
	return exportError.name === FRIENDLY_ERROR_NAME
}

export const buildOutputName = (sourceName: string, format: ExportFormatT): string => {
	const extensionIndex = sourceName.lastIndexOf('.')
	const hasExtension = extensionIndex > 0
	const baseName = hasExtension ? sourceName.slice(0, extensionIndex) : sourceName
	return `${baseName}-trim.${format}`
}
