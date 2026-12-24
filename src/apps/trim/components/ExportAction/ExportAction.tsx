import './export-action.css'
import { Show } from 'solid-js'
import { Icon } from '../../../../components/icon/Icon'
import type { ExportFormatT } from '../../lib/exportJob'
import { formatClipLength } from '../../lib/formatTime'
import type { TrimSessionT } from '../../state/createTrimSession'

type ExportActionPropsT = {
	session: TrimSessionT
}

// Appears once both markers are set.
export const ExportAction = (props: ExportActionPropsT) => {
	const clipLength = () => props.session.getClipLength()
	const hasClip = () => clipLength() !== null
	const exportLabel = () => `Export ${formatClipLength(clipLength() ?? 0)}`

	const handleSelect = (event: CustomEvent<{ value: ExportFormatT }>) => {
		props.session.startExport(event.detail.value)
	}

	return (
		<div class='export-action'>
			<Show when={hasClip()}>
				<z-menu class='export-action-menu' on:select={handleSelect}>
					<z-button slot='trigger' kind='solid' tone='primary' size='lg'>
						<Icon slot='start' name='export' />
						{exportLabel()}
						<Icon slot='end' name='caret-down' />
					</z-button>

					<z-menu-item value='mp4' description='Original size, with sound'>
						MP4 video
					</z-menu-item>
					<z-menu-item value='gif' description='Up to 480px, no sound. Best for short clips.'>
						GIF
					</z-menu-item>
				</z-menu>
			</Show>
		</div>
	)
}
