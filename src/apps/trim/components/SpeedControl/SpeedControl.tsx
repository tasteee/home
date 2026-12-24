import './speed-control.css'
import { For } from 'solid-js'
import type { TrimSessionT } from '../../state/createTrimSession'

type SpeedControlPropsT = {
	session: TrimSessionT
}

const PLAYBACK_RATES = [0.25, 0.5, 1, 2, 5]

type ToggleGroupElementT = HTMLElement & { value: string[] }

export const SpeedControl = (props: SpeedControlPropsT) => {
	const selectedValues = () => [String(props.session.playbackRate())]

	const handleChange = (event: CustomEvent<{ value?: string }>) => {
		const nextValue = event.detail.value
		const isCleared = nextValue === undefined

		// Pressing the current speed would switch it off, but
		// there is always a speed.
		if (isCleared) {
			const groupElement = event.currentTarget as ToggleGroupElementT
			groupElement.value = selectedValues()
			return
		}

		props.session.setPlaybackRate(Number(nextValue))
	}

	return (
		<div class='speed-control'>
			<z-text size='xs' color='muted'>
				Speed
			</z-text>

			<z-toggle-button-group
				size='sm'
				kind='outline'
				aria-label='Playback speed'
				prop:value={selectedValues()}
				on:change={handleChange}
			>
				<For each={PLAYBACK_RATES}>
					{(rate) => (
						<z-toggle-button-group-item class='speed-control-item' value={String(rate)}>
							{rate}×
						</z-toggle-button-group-item>
					)}
				</For>
			</z-toggle-button-group>
		</div>
	)
}
