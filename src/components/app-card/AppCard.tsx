import './app-card.css'
import { A } from '@solidjs/router'
import type { AppEntryT } from '../../apps/registry'
import { Icon } from '../icon/Icon'

type AppCardPropsT = {
	app: AppEntryT
}

export const AppCard = (props: AppCardPropsT) => {
	const cardContent = (
		<>
			<span class='app-card-icon'>
				<Icon name={props.app.icon} />
			</span>

			<span class='app-card-text'>
				<span class='app-card-name'>{props.app.name}</span>
				<span class='app-card-description'>{props.app.description}</span>
			</span>
		</>
	)

	// Standalone pages sit beside the app under the deploy base path.
	// rel="external" stops the hash router from turning the link into a route.
	if (props.app.isStandalonePage) {
		return (
			<a class='app-card' href={import.meta.env.BASE_URL + props.app.path} rel='external'>
				{cardContent}
			</a>
		)
	}

	return (
		<A class='app-card' href={props.app.path}>
			{cardContent}
		</A>
	)
}
