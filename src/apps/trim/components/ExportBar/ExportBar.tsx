import './export-bar.css'
import { Icon } from '../../../../components/icon/Icon'
import { formatClipLength } from '../../lib/formatTime'
import type { TrimSessionT } from '../../state/createTrimSession'

type ExportBarPropsT = {
	session: TrimSessionT
}

// Both buttons are always here, so the layout never jumps.
// They wake up once a start and an end are marked.
export const ExportBar = (props: ExportBarPropsT) => {
	const clipLength = () => props.session.getClipLength()
	const hasRange = () => clipLength() !== null

	const exportLabel = () => {
		const currentClipLength = clipLength()
		const hasClipLength = currentClipLength !== null
		if (!hasClipLength) return 'Export clip'
		return `Export ${formatClipLength(currentClipLength)} clip`
	}

	const previewLabel = () => (props.session.isPreviewing() ? 'Stop' : 'Preview')
	const previewIcon = () => (props.session.isPreviewing() ? 'pause' : 'play')

	const togglePreview = () => {
		if (props.session.isPreviewing()) return props.session.pause()
		props.session.previewClip()
	}

	return (
		<div class='export-bar'>
			<z-button
				class='export-bar-preview'
				kind='outline'
				tone='neutral'
				size='lg'
				is-disabled={!hasRange()}
				onClick={togglePreview}
			>
				<Icon name={previewIcon()} />
				{previewLabel()}
			</z-button>

			<z-button
				class='export-bar-export'
				kind='solid'
				tone='primary'
				size='lg'
				is-full-width
				is-disabled={!hasRange()}
				onClick={props.session.startTrim}
			>
				<Icon name='export' />
				{exportLabel()}
			</z-button>
		</div>
	)
}
