import MlGeoJsonLayer from '../MlGeoJsonLayer/MlGeoJsonLayer';
import useMap from '../../hooks/useMap';
import linestring from './assets/linestring.json';
import point from './assets/point.json';
import polygon from './assets/polygon.json';
import { FeatureCollection } from 'geojson';

export interface MlInteractiveGeoJSONSelectionProps {
	/**
	 * Id of the target MapLibre instance in mapContext
	 */
	mapId?: string;
}

/**
 * Component description
 *
 */
const MlInteractiveGeoJSONSelection = (props: MlInteractiveGeoJSONSelectionProps) => {
	useMap({
		mapId: props.mapId,
	});

	return (
		<>
			<MlGeoJsonLayer
				mapId={props.mapId}
				geojson={polygon as FeatureCollection}
				layerId="interactive-geojson-polygon"
				type="fill"
				options={{
					paint: {
						'fill-color': '#00837e',
						'fill-opacity': 0.5,
						'fill-outline-color': '#235364',
					},
				}}
			/>
			<MlGeoJsonLayer
				mapId={props.mapId}
				geojson={linestring as FeatureCollection}
				layerId="interactive-geojson-linestring"
				type="line"
				options={{
					paint: {
						'line-color': '#03436a',
						'line-width': 5,
					},
				}}
			/>
			<MlGeoJsonLayer
				mapId={props.mapId}
				geojson={point as FeatureCollection}
				layerId="interactive-geojson-point"
				type="circle"
				options={{
					paint: {
						'circle-color': '#cf003d',
						'circle-radius': 6,
						'circle-stroke-color': '#ffffff',
						'circle-stroke-width': 1,
					},
				}}
			/>
		</>
	);
};

export default MlInteractiveGeoJSONSelection;
