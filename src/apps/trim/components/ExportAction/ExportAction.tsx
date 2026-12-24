import './export-action.css'
import { Show } from 'solid-js'
import { Icon } from '../../../../components/icon/Icon'
import type { ExportFormatT } from '../../lib/exportJob'
import type { TrimSessionT } from '../../state/createTrimSession'

type ExportActionPropsT = {
	session: TrimSessionT
}

const HINT_NOTHING_SET = 'Play or click the reel to find where your clip begins, then press Set start.'
const HINT_START_ONLY = 'Now find where it ends and press Set end.'
const HINT_END_ONLY = 'Now find where it begins and press Set start.'

// Until both markers exist, this space coaches the next
// step. Once they do, it becomes the Export button.
export const ExportAction = (props: ExportActionPropsT) => {
	const hasClip = () => props.session.getClipLength() !== null

	const hintText = () => {
		const hasStart = props.session.startTime() !== null
		const hasEnd = props.session.endTime() !== null
		if (hasStart) return HINT_START_ONLY
		if (hasEnd) return HINT_END_ONLY
		return HINT_NOTHING_SET
	}

	const handleSelect = (event: CustomEvent<{ value: ExportFormatT }>) => {
		props.session.startExport(event.detail.value)
	}

	return (
		<div class='export-action'>
			<Show when={hasClip()} fallback={<p class='export-action-hint'>{hintText()}</p>}>
				<z-menu class='export-action-menu' on:select={handleSelect}>
					<z-button slot='trigger' kind='solid' tone='primary' size='lg'>
						<Icon slot='start' name='export' />
						Export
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
