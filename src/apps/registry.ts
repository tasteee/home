import { lazy } from 'solid-js'
import type { Component } from 'solid-js'
import type { IconNameT } from '../components/icon/Icon'

export type AppEntryT = {
	id: string
	name: string
	description: string
	path: string
	icon: IconNameT
	// Apps built inside home render through the router.
	component?: Component
	// Standalone pages (for example ones pinned to another Zest version)
	// live in public/ and open as their own page instead.
	isStandalonePage?: boolean
}

// Each app loads on demand, so home stays light no matter
// how many tools it collects.
const loadTrimApp = async () => {
	const trimModule = await import('./trim/TrimApp')
	return { default: trimModule.TrimApp }
}

// Every tool that lives in home registers here.
// The home page and the router both read this list.
export const appRegistry: AppEntryT[] = [
	{
		id: 'trim',
		name: 'Trimmer',
		description: 'Cut a clip out of any video and export it as an MP4 or GIF.',
		path: '/trim',
		icon: 'scissors',
		component: lazy(loadTrimApp),
	},
	{
		id: 'names',
		name: 'Name check',
		description: 'See if a name is free as a .com, .ink, .dev, .sh or .io domain, on npm and on GitHub.',
		path: 'names/',
		icon: 'magnifying-glass',
		isStandalonePage: true,
	},
]
