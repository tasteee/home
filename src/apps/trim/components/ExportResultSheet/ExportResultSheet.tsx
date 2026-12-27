import './export-result-sheet.css'
import { Show } from 'solid-js'
import { formatClipLength, formatFileSize } from '../../lib/formatTime'
import { EXPORT_DRAWER_BELOW } from '../../lib/exportOverlay'
import type { ExportResultT, TrimSessionT } from '../../state/createTrimSession'

type ExportResultSheetPropsT = {
	session: TrimSessionT
}

const buildSummary = (result: ExportResultT | null): string => {
	const hasResult = result !== null
	if (!hasResult) return ''
	const clipLengthLabel = formatClipLength(result.clipLength)
	const fileSizeLabel = formatFileSize(result.file.size)
	return `${clipLengthLabel} · ${fileSizeLabel}`
}

export const ExportResultSheet = (props: ExportResultSheetPropsT) => {
	const isOpen = () => props.session.phase() === 'done'
	const result = () => props.session.result()
	const summary = () => buildSummary(result())
	const resultUrl = () => result()?.url
	const formatLabel = () => props.session.exportFormat().toUpperCase()
	const isGif = () => result()?.format === 'gif'
	const hasResultUrl = () => resultUrl() !== undefined

	const handleClose = () => {
		const isStillDone = props.session.phase() === 'done'
		if (!isStillDone) return
		props.session.returnToEditor()
	}

	return (
		<z-dialog
			drawer-below={EXPORT_DRAWER_BELOW}
			size='md'
			heading={`Your ${formatLabel()} is ready`}
			description={summary()}
			is-open={isOpen()}
			on:close={handleClose}
		>
			<div class='export-result-sheet'>
				<Show when={hasResultUrl()}>
					<Show
						when={isGif()}
						fallback={<video class='export-result-sheet-media' src={resultUrl()} autoplay muted loop playsinline />}
					>
						<img class='export-result-sheet-media' src={resultUrl()} alt='Your exported GIF' />
					</Show>
				</Show>
			</div>

			<div slot='footer' class='export-result-sheet-actions'>
				<z-button
					kind='solid'
					tone='primary'
					size='lg'
					is-full-width
					is-loading={props.session.isSaving()}
					onClick={props.session.saveResult}
				>
					Save {formatLabel()}
				</z-button>

				<z-button kind='ghost' tone='neutral' size='lg' is-full-width onClick={props.session.returnToEditor}>
					Back to editor
				</z-button>
			</div>
		</z-dialog>
	)
}
