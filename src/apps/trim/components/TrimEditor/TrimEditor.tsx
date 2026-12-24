import './trim-editor.css'
import { onCleanup, onMount } from 'solid-js'
import type { TrimSessionT } from '../../state/createTrimSession'
import { ExportBar } from '../ExportBar/ExportBar'
import { MarkButton } from '../MarkButton/MarkButton'
import { Reel } from '../Reel/Reel'
import { ReelTools } from '../ReelTools/ReelTools'
import { TimeRow } from '../TimeRow/TimeRow'
import { TransportControls } from '../TransportControls/TransportControls'
import { TrimFailureSheet } from '../TrimFailureSheet/TrimFailureSheet'
import { TrimProgressSheet } from '../TrimProgressSheet/TrimProgressSheet'
import { TrimResultSheet } from '../TrimResultSheet/TrimResultSheet'
import { VideoStage } from '../VideoStage/VideoStage'

type TrimEditorPropsT = {
	session: TrimSessionT
}

// Typing in a field keeps every key. A button group keeps
// only the keys it moves and presses with.
const TEXT_FIELD_SELECTOR = 'input, textarea, select, [contenteditable]'
const BUTTON_GROUP_SELECTOR = 'z-toggle-button-group'
const BUTTON_GROUP_KEYS = new Set([' ', 'enter', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'home', 'end'])

const checkIsKeyOwnedByTarget = (target: Element | null, key: string): boolean => {
	const hasTarget = target !== null
	if (!hasTarget) return false
	const isInTextField = target.closest(TEXT_FIELD_SELECTOR) !== null
	if (isInTextField) return true
	const isInButtonGroup = target.closest(BUTTON_GROUP_SELECTOR) !== null
	return isInButtonGroup && BUTTON_GROUP_KEYS.has(key)
}

// Top to bottom, the screen follows the job: watch, find
// the moment on the reel, mark it, then export. Everything
// that acts on the playhead sits right under the reel.
export const TrimEditor = (props: TrimEditorPropsT) => {
	const handleShortcut = (event: KeyboardEvent) => {
		const isEditing = props.session.phase() === 'editing'
		if (!isEditing) return
		const hasModifier = event.metaKey || event.ctrlKey || event.altKey
		if (hasModifier) return
		const key = event.key.toLowerCase()
		const isOwnedByTarget = checkIsKeyOwnedByTarget(event.target as Element | null, key)
		if (isOwnedByTarget) return

		const actionByKey: Record<string, () => void> = {
			' ': props.session.togglePlay,
			k: props.session.togglePlay,
			i: props.session.markStart,
			'[': props.session.markStart,
			o: props.session.markEnd,
			']': props.session.markEnd,
			'=': props.session.zoomIn,
			'+': props.session.zoomIn,
			'-': props.session.zoomOut,
			arrowleft: () => (event.shiftKey ? props.session.stepSeconds(-1) : props.session.stepFrames(-1)),
			arrowright: () => (event.shiftKey ? props.session.stepSeconds(1) : props.session.stepFrames(1)),
		}

		const action = actionByKey[key]
		const hasAction = action !== undefined
		if (!hasAction) return
		event.preventDefault()
		action()
	}

	onMount(() => {
		window.addEventListener('keydown', handleShortcut)
		onCleanup(() => window.removeEventListener('keydown', handleShortcut))
	})

	return (
		<div class='trim-editor'>
			<VideoStage session={props.session} />

			<section class='trim-editor-controls'>
				<div class='trim-editor-timeline'>
					<TimeRow session={props.session} />
					<Reel session={props.session} />
					<ReelTools session={props.session} />
				</div>

				<div class='trim-editor-marks'>
					<MarkButton side='start' markTime={props.session.startTime()} onMark={props.session.markStart} />
					<TransportControls session={props.session} />
					<MarkButton side='end' markTime={props.session.endTime()} onMark={props.session.markEnd} />
				</div>

				<ExportBar session={props.session} />
			</section>

			<TrimProgressSheet session={props.session} />
			<TrimResultSheet session={props.session} />
			<TrimFailureSheet session={props.session} />
		</div>
	)
}
