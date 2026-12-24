import 'solid-js'

type ZestElementAttributesT = {
	class?: string
	slot?: string
	children?: unknown
	[attributeName: string]: unknown
}

// Add each z-* tag here as home starts using it.
type ZestIntrinsicElementsT = {
	'z-badge': ZestElementAttributesT
	'z-button': ZestElementAttributesT
	'z-display': ZestElementAttributesT
	'z-empty-state': ZestElementAttributesT
	'z-eyebrow': ZestElementAttributesT
	'z-heading': ZestElementAttributesT
	'z-menu': ZestElementAttributesT
	'z-menu-item': ZestElementAttributesT
	'z-progress': ZestElementAttributesT
	'z-sheet': ZestElementAttributesT
	'z-slider': ZestElementAttributesT
	'z-text': ZestElementAttributesT
	'z-toggle-button-group': ZestElementAttributesT
	'z-toggle-button-group-item': ZestElementAttributesT
}

// TS only merges new tags into an existing interface.
// This empty shell is the one unavoidable `interface`.
declare module 'solid-js' {
	namespace JSX {
		interface IntrinsicElements extends ZestIntrinsicElementsT {}
	}
}
