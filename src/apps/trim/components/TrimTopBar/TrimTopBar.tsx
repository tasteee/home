import './trim-top-bar.css'
import { Show } from 'solid-js'
import { Icon } from '../../../../components/icon/Icon'

type TrimTopBarPropsT = {
	isEditing: boolean
	onCloseVideo: () => void
}

// While a video is open, back closes it and returns to the
// picker, which is how you switch videos. Otherwise it goes home.
export const TrimTopBar = (props: TrimTopBarPropsT) => {
	return (
		<header class='trim-top-bar'>
			<Show
				when={props.isEditing}
				fallback={
					<a class='trim-top-bar-back' href='#/' aria-label='Back to home'>
						<Icon name='arrow-left' />
					</a>
				}
			>
				<button class='trim-top-bar-back' type='button' aria-label='Close video' onClick={props.onCloseVideo}>
					<Icon name='arrow-left' />
				</button>
			</Show>

			<span class='trim-top-bar-title'>Trim</span>

			<div class='trim-top-bar-end' />
		</header>
	)
}
