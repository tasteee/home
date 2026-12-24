import './export-progress-sheet.css'
import type { TrimSessionT } from '../../state/createTrimSession'

type ExportProgressSheetPropsT = {
	session: TrimSessionT
}

export const ExportProgressSheet = (props: ExportProgressSheetPropsT) => {
	const isOpen = () => props.session.phase() === 'exporting'
	const percent = () => Math.round(props.session.exportProgress() * 100)
	const percentLabel = () => `${percent()}%`

	const heading = () => `Exporting ${props.session.exportFormat().toUpperCase()}`

	// Escape closes native dialogs. Treat that as cancel so the
	// sheet and the work never disagree.
	const handleClose = () => {
		const isStillExporting = props.session.phase() === 'exporting'
		if (!isStillExporting) return
		props.session.cancelExport()
	}

	return (
		<z-sheet side='bottom' heading={heading()} is-close-hidden is-static is-open={isOpen()} on:close={handleClose}>
			<div class='export-progress-sheet'>
				<z-progress value={percent()} max={100} tone='primary' />

				<div class='export-progress-sheet-row'>
					<span class='export-progress-sheet-note'>Keep this page open.</span>
					<span class='export-progress-sheet-percent'>{percentLabel()}</span>
				</div>
			</div>

			<z-button
				slot='footer'
				kind='ghost'
				tone='neutral'
				size='lg'
				is-full-width
				onClick={props.session.cancelExport}
			>
				Cancel
			</z-button>
		</z-sheet>
	)
}
