import './speed-control.css'
import { For, createSignal } from 'solid-js'
import type { TrimSessionT } from '../../state/createTrimSession'

type SpeedControlPropsT = {
	session: TrimSessionT
}

const PLAYBACK_RATES = [0.25, 0.5, 1, 2, 5]

// Shows the current speed. Clicking it offers the others in
// a row, slowest to fastest.
export const SpeedControl = (props: SpeedControlPropsT) => {
	const [isOpen, setIsOpen] = createSignal(false)
	const currentRate = () => props.session.playbackRate()
	const otherRates = () => PLAYBACK_RATES.filter((rate) => rate !== currentRate())
	const handleToggle = (event: CustomEvent<{ open: boolean }>) => setIsOpen(event.detail.open)

	const chooseRate = (rate: number) => {
		setIsOpen(false)
		props.session.setPlaybackRate(rate)
	}

	return (
		<z-popover
			class='speed-control'
			placement='bottom'
			aria-label='Playback speed'
			prop:isOpen={isOpen()}
			on:toggle={handleToggle}
		>
			<z-button
				slot='trigger'
				class='speed-control-trigger'
				kind='outline'
				size='sm'
				is-full-width
				aria-label={`Playback speed, ${currentRate()}×`}
			>
				{currentRate()}×
			</z-button>

			<div class='speed-control-options'>
				<For each={otherRates()}>
					{(rate) => (
						<z-button kind='ghost' size='sm' onClick={() => chooseRate(rate)}>
							{rate}×
						</z-button>
					)}
				</For>
			</div>
		</z-popover>
	)
}
