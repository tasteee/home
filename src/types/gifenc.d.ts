// gifenc ships without types. Only what home uses is declared.
declare module 'gifenc' {
	export type GifPaletteT = number[][]

	export type GifFrameOptionsT = {
		palette: GifPaletteT
		delay: number
	}

	export type GifEncoderT = {
		writeFrame: (colorIndexes: Uint8Array, width: number, height: number, options: GifFrameOptionsT) => void
		finish: () => void
		bytes: () => Uint8Array<ArrayBuffer>
	}

	export const GIFEncoder: () => GifEncoderT
	export const quantize: (pixels: Uint8ClampedArray, maxColors: number) => GifPaletteT
	export const applyPalette: (pixels: Uint8ClampedArray, palette: GifPaletteT) => Uint8Array
}
