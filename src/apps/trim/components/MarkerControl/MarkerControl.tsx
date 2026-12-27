import './marker-control.css'
import { Show } from 'solid-js'
import { Icon } from '../../../../components/icon/Icon'
import { formatTime } from '../../lib/formatTime'

type MarkerControlPropsT = {
	// Reads as "Set start", "Clear start", "Go to start".
	name: 'start' | 'end'
	markTime: number | null
	onSet: () => void
	onClear: () => void
	onJump: (time: number) => void
}

// Once a marker is set, the button turns solid green and a
// caret in the gutter points at the marked time, so a set
// marker reads at a glance. Start's caret hangs off the left
// edge and End's off the right, mirroring the clip.
export const MarkerControl = (props: MarkerControlPropsT) => {
	const hasMark = () => props.markTime !== null
	const isEnd = () => props.name === 'end'
	const markLabel = () => formatTime(props.markTime ?? 0)
	const handleJump = () => props.onJump(props.markTime ?? 0)
	const caretIconName = () => (isEnd() ? 'caret-left-fill' : 'caret-right-fill')

	const controlClass = () => {
		const classNames = ['marker-control']
		if (isEnd()) classNames.push('isEnd')
		if (hasMark()) classNames.push('isSet')
		return classNames.join(' ')
	}

	return (
		<div class={controlClass()}>
			<z-button
				class='marker-control-set'
				kind={hasMark() ? 'solid' : 'outline'}
				tone={hasMark() ? 'success' : 'primary'}
				size='md'
				onClick={props.onSet}
			>
				<Show when={hasMark()}>
					<Icon slot='start' name='check' />
				</Show>
				Set {props.name}
			</z-button>

			<div class='marker-control-value'>
				<Show when={hasMark()} fallback={<span class='marker-control-empty'>Not set</span>}>
					<span class='marker-control-time-wrap'>
						<span class='marker-control-caret'>
							<Icon name={caretIconName()} />
						</span>

						<z-button
							class='marker-control-time'
							kind='ghost'
							size='xs'
							aria-label={`Go to ${props.name}, ${markLabel()}`}
							onClick={handleJump}
						>
							{markLabel()}
						</z-button>
					</span>

					<z-button kind='ghost' size='xs' is-icon aria-label={`Clear ${props.name}`} onClick={props.onClear}>
						<Icon name='x' />
					</z-button>
				</Show>
			</div>
		</div>
	)
}
