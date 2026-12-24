import './zoom-control.css'
import { Icon } from '../../../../components/icon/Icon'
import type { TrimSessionT } from '../../state/createTrimSession'

type ZoomControlPropsT = {
	session: TrimSessionT
}

export const ZoomControl = (props: ZoomControlPropsT) => {
	const isZoomedOut = () => props.session.zoomStep() === 0
	const isZoomedIn = () => props.session.zoomStep() >= props.session.maxZoomStep()
	const zoomOut = () => props.session.setZoomStep(props.session.zoomStep() - 1)
	const zoomIn = () => props.session.setZoomStep(props.session.zoomStep() + 1)
	const handleInput = (event: CustomEvent<{ value: number }>) => props.session.setZoomStep(event.detail.value)

	return (
		<div class='zoom-control'>
			<z-text size='xs' color='muted'>
				Zoom
			</z-text>

			<z-button kind='ghost' size='sm' is-icon aria-label='Zoom out' prop:isDisabled={isZoomedOut()} onClick={zoomOut}>
				<Icon name='zoom-out' />
			</z-button>

			<z-slider
				class='zoom-control-slider'
				aria-label='Reel zoom'
				min={0}
				step={1}
				prop:max={Math.max(1, props.session.maxZoomStep())}
				prop:value={props.session.zoomStep()}
				on:input={handleInput}
			/>

			<z-button kind='ghost' size='sm' is-icon aria-label='Zoom in' prop:isDisabled={isZoomedIn()} onClick={zoomIn}>
				<Icon name='zoom-in' />
			</z-button>
		</div>
	)
}
