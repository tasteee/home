import './trim-editor.css'
import type { TrimSessionT } from '../../state/createTrimSession'
import { ExportAction } from '../ExportAction/ExportAction'
import { ExportFailureSheet } from '../ExportFailureSheet/ExportFailureSheet'
import { ExportProgressSheet } from '../ExportProgressSheet/ExportProgressSheet'
import { ExportResultSheet } from '../ExportResultSheet/ExportResultSheet'
import { ReelReadout } from '../ReelReadout/ReelReadout'
import { SpeedControl } from '../SpeedControl/SpeedControl'
import { TransportControls } from '../TransportControls/TransportControls'
import { VideoReel } from '../VideoReel/VideoReel'
import { VideoStage } from '../VideoStage/VideoStage'
import { ZoomControl } from '../ZoomControl/ZoomControl'

type TrimEditorPropsT = {
	session: TrimSessionT
}

export const TrimEditor = (props: TrimEditorPropsT) => {
	return (
		<div class='trim-editor'>
			<VideoStage session={props.session} />

			<section class='trim-editor-controls'>
				<div class='trim-editor-reel'>
					<ReelReadout session={props.session} />
					<VideoReel session={props.session} />
				</div>

				<TransportControls session={props.session} />

				<div class='trim-editor-settings'>
					<SpeedControl session={props.session} />
					<ZoomControl session={props.session} />
				</div>

				<ExportAction session={props.session} />
			</section>

			<ExportProgressSheet session={props.session} />
			<ExportResultSheet session={props.session} />
			<ExportFailureSheet session={props.session} />
		</div>
	)
}
