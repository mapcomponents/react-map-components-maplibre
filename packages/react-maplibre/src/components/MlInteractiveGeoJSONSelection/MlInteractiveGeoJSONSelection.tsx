import useMap from '../../hooks/useMap';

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
	const mapHook = useMap({
		mapId: props.mapId,
	});
	console.log(mapHook.componentId + ' remove this log');

	return <></>;
};

export default MlInteractiveGeoJSONSelection;
