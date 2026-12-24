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

export const MarkerControl = (props: MarkerControlPropsT) => {
	const hasMark = () => props.markTime !== null
	const markLabel = () => formatTime(props.markTime ?? 0)
	const controlClass = () => (props.name === 'end' ? 'marker-control isEnd' : 'marker-control')
	const handleJump = () => props.onJump(props.markTime ?? 0)

	return (
		<div class={controlClass()}>
			<z-button kind='outline' tone='primary' size='md' onClick={props.onSet}>
				Set {props.name}
			</z-button>

			<div class='marker-control-value'>
				<Show when={hasMark()} fallback={<span class='marker-control-empty'>Not set</span>}>
					<z-button
						class='marker-control-time'
						kind='ghost'
						size='xs'
						aria-label={`Go to ${props.name}, ${markLabel()}`}
						onClick={handleJump}
					>
						{markLabel()}
					</z-button>

					<z-button kind='ghost' size='xs' is-icon aria-label={`Clear ${props.name}`} onClick={props.onClear}>
						<Icon name='x' />
					</z-button>
				</Show>
			</div>
		</div>
	)
}
