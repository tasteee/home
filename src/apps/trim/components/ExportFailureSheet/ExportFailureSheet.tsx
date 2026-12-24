import type { TrimSessionT } from '../../state/createTrimSession'

type ExportFailureSheetPropsT = {
	session: TrimSessionT
}

export const ExportFailureSheet = (props: ExportFailureSheetPropsT) => {
	const isOpen = () => props.session.phase() === 'failed'

	const handleClose = () => {
		const isStillFailed = props.session.phase() === 'failed'
		if (!isStillFailed) return
		props.session.returnToEditor()
	}

	return (
		<z-sheet
			side='bottom'
			heading="Couldn't export this clip"
			description={props.session.failureMessage()}
			is-open={isOpen()}
			on:close={handleClose}
		>
			<z-button
				slot='footer'
				kind='solid'
				tone='neutral'
				size='lg'
				is-full-width
				onClick={props.session.returnToEditor}
			>
				Back to editor
			</z-button>
		</z-sheet>
	)
}
