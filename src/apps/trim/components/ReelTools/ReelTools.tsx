import './reel-tools.css'
import { For } from 'solid-js'
import { Icon } from '../../../../components/icon/Icon'
import { formatZoom } from '../../lib/reelLayout'
import { PLAYBACK_RATES } from '../../state/createTrimSession'
import type { TrimSessionT } from '../../state/createTrimSession'
import { HintTooltip } from '../HintTooltip/HintTooltip'

type ReelToolsPropsT = {
	session: TrimSessionT
}

const formatRate = (rate: number): string => `${rate}×`

// How the reel is viewed (zoom) and how the video plays
// (speed). Neither changes the exported clip.
export const ReelTools = (props: ReelToolsPropsT) => {
	const zoomLabel = () => formatZoom(props.session.zoom())
	const rateValue = () => JSON.stringify([String(props.session.playbackRate())])

	const handleRateChange = (event: CustomEvent<{ value?: string | string[] }>) => {
		const pickedValue = event.detail?.value
		const isPicked = typeof pickedValue === 'string'
		// Single mode can be cleared by pressing the active
		// item again. Speed always needs one value, so put it back.
		if (!isPicked) return syncRateGroup(event.currentTarget as HTMLElement)
		const pickedRate = Number(pickedValue)
		const isKnownRate = PLAYBACK_RATES.includes(pickedRate)
		if (isKnownRate) props.session.setPlaybackRate(pickedRate)
	}

	const syncRateGroup = (groupElement: HTMLElement) => {
		groupElement.setAttribute('value', rateValue())
	}

	return (
		<div class='reel-tools'>
			<div class='reel-tools-zoom' role='group' aria-label='Zoom'>
				<HintTooltip content='Zoom out (−)' placement='top-start'>
					<z-button
						kind='ghost'
						tone='neutral'
						size='sm'
						is-icon
						aria-label='Zoom out'
						is-disabled={!props.session.canZoomOut()}
						onClick={props.session.zoomOut}
					>
						<Icon name='zoom-out' />
					</z-button>
				</HintTooltip>

				<button
					class='reel-tools-zoom-level'
					type='button'
					aria-label='Fit the whole video'
					onClick={() => props.session.setZoom(1)}
				>
					{zoomLabel()}
				</button>

				<HintTooltip content='Zoom in (+)'>
					<z-button
						kind='ghost'
						tone='neutral'
						size='sm'
						is-icon
						aria-label='Zoom in'
						is-disabled={!props.session.canZoomIn()}
						onClick={props.session.zoomIn}
					>
						<Icon name='zoom-in' />
					</z-button>
				</HintTooltip>
			</div>

			<z-toggle-button-group
				class='reel-tools-speed'
				kind='ghost'
				size='sm'
				aria-label='Playback speed'
				attr:value={rateValue()}
				on:change={handleRateChange}
			>
				<For each={PLAYBACK_RATES}>
					{(rate) => (
						<z-toggle-button-group-item value={String(rate)} aria-label={`${rate} times speed`}>
							{formatRate(rate)}
						</z-toggle-button-group-item>
					)}
				</For>
			</z-toggle-button-group>
		</div>
	)
}
