import './trim-top-bar.css'
import { Show } from 'solid-js'
import { Icon } from '../../../../components/icon/Icon'

type TrimTopBarPropsT = {
	canChooseNewVideo: boolean
	onChooseNewVideo: () => void
}

export const TrimTopBar = (props: TrimTopBarPropsT) => {
	return (
		<header class='trim-top-bar'>
			<a class='trim-top-bar-back' href='#/' aria-label='Back to home'>
				<Icon name='arrow-left' />
			</a>

			<z-heading class='trim-top-bar-title' size='sm' tag='h1'>
				trimmer
			</z-heading>

			<Show when={props.canChooseNewVideo}>
				<z-button kind='outline' tone='neutral' size='sm' onClick={props.onChooseNewVideo}>
					<Icon slot='start' name='film-strip' />
					New video
				</z-button>
			</Show>
		</header>
	)
}
