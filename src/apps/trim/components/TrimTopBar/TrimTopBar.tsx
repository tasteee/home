import './trim-top-bar.css'
import { Show, createSignal, onCleanup } from 'solid-js'
import { Icon } from '../../../../components/icon/Icon'

type TrimTopBarPropsT = {
	canChooseNewVideo: boolean
	onChooseNewVideo: () => void
	onCaptureFrame: () => Promise<boolean>
}

// How long the camera button shows a check after a save.
const CAPTURE_CONFIRM_MS = 1200

export const TrimTopBar = (props: TrimTopBarPropsT) => {
	const [didCapture, setDidCapture] = createSignal(false)
	let confirmTimer = 0

	onCleanup(() => window.clearTimeout(confirmTimer))

	// One tap saves the frame on screen, with nothing to confirm.
	const handleCapture = async () => {
		const didSave = await props.onCaptureFrame()
		if (!didSave) return
		window.clearTimeout(confirmTimer)
		setDidCapture(true)
		confirmTimer = window.setTimeout(() => setDidCapture(false), CAPTURE_CONFIRM_MS)
	}

	const captureLabel = () => (didCapture() ? 'Frame saved' : 'Save current frame')

	return (
		<header class='trim-top-bar'>
			<a class='trim-top-bar-back' href='#/' aria-label='Back to home'>
				<Icon name='arrow-left' />
			</a>

			<z-heading class='trim-top-bar-title' size='sm' tag='h1'>
				trimmer
			</z-heading>

			<Show when={props.canChooseNewVideo}>
				<z-button
					class='trim-top-bar-capture'
					kind='outline'
					tone='neutral'
					size='sm'
					is-icon
					aria-label={captureLabel()}
					title={captureLabel()}
					onClick={handleCapture}
				>
					<Icon name={didCapture() ? 'check' : 'camera'} />
				</z-button>

				<z-button kind='outline' tone='neutral' size='sm' onClick={props.onChooseNewVideo}>
					<Icon slot='start' name='film-strip' />
					New video
				</z-button>
			</Show>
		</header>
	)
}
