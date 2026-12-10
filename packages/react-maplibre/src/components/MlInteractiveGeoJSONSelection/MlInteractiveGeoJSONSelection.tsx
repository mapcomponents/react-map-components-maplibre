import { useEffect, useReducer } from 'react';
import MlGeoJsonLayer from '../MlGeoJsonLayer/MlGeoJsonLayer';
import useMap from '../../hooks/useMap';
import linestring from './assets/linestring.json';
import point from './assets/point.json';
import polygon from './assets/polygon.json';
import { FeatureCollection, Geometry } from 'geojson';
import { area, bbox, length } from '@turf/turf';
import {
	Alert,
	Box,
	Button,
	Paper,
	Table,
	TableBody,
	TableCell,
	TableContainer,
	TableHead,
	TableRow,
	Typography,
} from '@mui/material';
import {
	CircleLayerSpecification,
	FillLayerSpecification,
	LineLayerSpecification,
	LngLatBoundsLike,
	MapMouseEvent,
} from 'maplibre-gl';

type SupportedGeometryType = Extract<Geometry['type'], 'Point' | 'LineString' | 'Polygon'>;

const layerPriority: { geometryType: SupportedGeometryType; layerId: string }[] = [
	{ geometryType: 'Point', layerId: 'interactive-geojson-point' },
	{ geometryType: 'LineString', layerId: 'interactive-geojson-linestring' },
	{ geometryType: 'Polygon', layerId: 'interactive-geojson-polygon' },
];

type SelectedFeature = {
	id: string;
	geometryType: SupportedGeometryType;
};

type SelectionState = {
	features: SelectedFeature[];
	message?: string;
};

type SelectionAction =
	| { type: 'toggle'; feature: SelectedFeature }
	| { type: 'remove'; feature: SelectedFeature }
	| { type: 'clear' };

const selectionReducer = (state: SelectionState, action: SelectionAction): SelectionState => {
	if (action.type === 'clear') {
		return { features: [] };
	}

	if (action.type === 'remove') {
		return {
			features: state.features.filter(
				(feature) =>
					feature.id !== action.feature.id || feature.geometryType !== action.feature.geometryType
			),
		};
	}

	const comparisonType = state.features[0]?.geometryType;
	if (comparisonType && comparisonType !== action.feature.geometryType) {
		return {
			...state,
			message: `Für diesen Vergleich können nur Features vom Typ ${comparisonType} ausgewählt werden.`,
		};
	}

	const alreadySelected = state.features.some(
		(feature) =>
			feature.id === action.feature.id && feature.geometryType === action.feature.geometryType
	);

	return {
		features: alreadySelected
			? state.features.filter(
					(feature) =>
						feature.id !== action.feature.id || feature.geometryType !== action.feature.geometryType
				)
			: [...state.features, action.feature],
	};
};

const numberFormatter = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
const coordinateFormatter = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 5 });

export interface MlInteractiveGeoJSONSelectionProps {
	/**
	 * Id of the target MapLibre instance in mapContext
	 */
	mapId?: string;
}

/**
 * Displays point, line, and polygon GeoJSON features and allows users to compare
 * selected features of the same geometry type.
 *
 * @component
 */
const MlInteractiveGeoJSONSelection = (props: MlInteractiveGeoJSONSelectionProps) => {
	const mapHook = useMap({
		mapId: props.mapId,
	});
	const [selection, dispatch] = useReducer(selectionReducer, { features: [] });
	const comparisonType = selection.features[0]?.geometryType;

	useEffect(() => {
		const map = mapHook.map?.map;
		if (!map) return;

		const handleMapClick = (event: MapMouseEvent) => {
			const layerIds = layerPriority
				.map(({ layerId }) => layerId)
				.filter((layerId) => map.getLayer(layerId));
			if (layerIds.length === 0) return;

			const renderedFeatures = map.queryRenderedFeatures(event.point, { layers: layerIds });
			const candidate = layerPriority
				.map(({ geometryType, layerId }) => ({
					geometryType,
					feature: renderedFeatures.find((renderedFeature) => renderedFeature.layer.id === layerId),
				}))
				.find(({ feature }) => feature);

			if (
				!candidate?.feature ||
				candidate.feature.id === undefined ||
				(typeof candidate.feature.id !== 'string' && typeof candidate.feature.id !== 'number')
			) {
				return;
			}

			dispatch({
				type: 'toggle',
				feature: {
					id: String(candidate.feature.id),
					geometryType: candidate.geometryType,
				},
			});
		};

		map.on('click', handleMapClick);
		return () => {
			map.off('click', handleMapClick);
		};
	}, [mapHook.map]);

	useEffect(() => {
		const map = mapHook.map?.map;
		if (!map) return;

		const sourceByType: Record<SupportedGeometryType, string> = {
			Point: 'source-interactive-geojson-point',
			LineString: 'source-interactive-geojson-linestring',
			Polygon: 'source-interactive-geojson-polygon',
		};
		const updateFeatureState = (feature: SelectedFeature, selected: boolean) => {
			const source = sourceByType[feature.geometryType];
			if (!map.getSource(source)) return;

			map.setFeatureState({ source, id: feature.id }, { selected });
		};

		selection.features.forEach((feature) => updateFeatureState(feature, true));

		return () => {
			selection.features.forEach((feature) => updateFeatureState(feature, false));
		};
	}, [mapHook.map, selection.features]);

	const getGeoJSONFeature = (feature: SelectedFeature) => {
		const collection = {
			Point: point as FeatureCollection,
			LineString: linestring as FeatureCollection,
			Polygon: polygon as FeatureCollection,
		}[feature.geometryType];
		return collection.features.find(
			(item) => item.id !== undefined && String(item.id) === feature.id
		);
	};

	const getFeatureDisplayName = (feature: SelectedFeature) => {
		const name = getGeoJSONFeature(feature)?.properties?.name;
		if (typeof name === 'string' && name.trim()) return name;
		if (typeof name === 'number') return String(name);
		return feature.id;
	};

	const getFeatureMetrics = (feature: SelectedFeature) => {
		const geoJSONFeature = getGeoJSONFeature(feature);
		if (!geoJSONFeature) {
			return [{ label: 'Hinweis', values: ['Keine Geometriedaten verfügbar'] }];
		}

		switch (geoJSONFeature.geometry.type) {
			case 'Point': {
				const [longitude, latitude] = geoJSONFeature.geometry.coordinates;
				return [
					{ label: 'Längengrad', values: [`${coordinateFormatter.format(longitude)}°`] },
					{ label: 'Breitengrad', values: [`${coordinateFormatter.format(latitude)}°`] },
				];
			}
			case 'LineString': {
				const lengthInKilometers = length(geoJSONFeature, { units: 'kilometers' });
				return [
					{
						label: 'Länge',
						values: [
							`${numberFormatter.format(lengthInKilometers * 1000)} m`,
							`${numberFormatter.format(lengthInKilometers)} km`,
						],
					},
				];
			}
			case 'Polygon':
				return [
					{ label: 'Fläche', values: [`${numberFormatter.format(area(geoJSONFeature))} m²`] },
					{
						label: 'Umfang',
						values: [
							`${numberFormatter.format(length(geoJSONFeature, { units: 'kilometers' }) * 1000)} m`,
						],
					},
				];
			default:
				return [{ label: 'Hinweis', values: ['Geometrietyp nicht unterstützt'] }];
		}
	};

	const getFeatureProperties = (feature: SelectedFeature) => {
		return getGeoJSONFeature(feature)?.properties || {};
	};

	const focusFeature = (feature: SelectedFeature) => {
		const geoJSONFeature = getGeoJSONFeature(feature);
		const map = mapHook.map?.map;
		if (!geoJSONFeature || !map) return;

		if (geoJSONFeature.geometry.type === 'Point') {
			const [longitude, latitude] = geoJSONFeature.geometry.coordinates;
			map.easeTo({
				center: [longitude, latitude],
				zoom: Math.max(mapHook.map?.getZoom() ?? 0, 15),
			});
			return;
		}

		map.fitBounds(bbox(geoJSONFeature) as LngLatBoundsLike, {
			padding: 64,
			maxZoom: 16,
		});
	};

	const selectedRows = selection.features.map((feature) => ({
		feature,
		metrics: getFeatureMetrics(feature),
		properties: getFeatureProperties(feature),
	}));
	const hasUsablePropertyValue = (value: unknown) => {
		if (value === null || typeof value === 'undefined') return false;
		if (typeof value === 'string') return value.trim().length > 0;
		if (Array.isArray(value)) return value.length > 0;
		if (typeof value === 'object') return Object.keys(value).length > 0;
		return true;
	};
	const propertyColumns =
		selectedRows.length > 0
			? Object.keys(selectedRows[0].properties).filter((property) =>
					selectedRows.every((row) => hasUsablePropertyValue(row.properties[property]))
				)
			: [];
	propertyColumns.sort();

	const formatPropertyValue = (value: unknown) => {
		if (value === null || typeof value === 'undefined') return '—';
		return typeof value === 'string' ? value : JSON.stringify(value);
	};

	return (
		<>
			<MlGeoJsonLayer
				mapId={props.mapId}
				geojson={polygon as FeatureCollection}
				layerId="interactive-geojson-polygon"
				type="fill"
				options={{
					paint: {
						'fill-color': [
							'case',
							['boolean', ['feature-state', 'selected'], false],
							'#ffb300',
							'#00837e',
						] as NonNullable<FillLayerSpecification['paint']>['fill-color'],
						'fill-opacity': [
							'case',
							['boolean', ['feature-state', 'selected'], false],
							0.8,
							0.5,
						] as NonNullable<FillLayerSpecification['paint']>['fill-opacity'],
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
						'line-color': [
							'case',
							['boolean', ['feature-state', 'selected'], false],
							'#ffb300',
							'#03436a',
						] as NonNullable<LineLayerSpecification['paint']>['line-color'],
						'line-width': [
							'case',
							['boolean', ['feature-state', 'selected'], false],
							7,
							5,
						] as NonNullable<LineLayerSpecification['paint']>['line-width'],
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
						'circle-color': [
							'case',
							['boolean', ['feature-state', 'selected'], false],
							'#ffb300',
							'#cf003d',
						] as NonNullable<CircleLayerSpecification['paint']>['circle-color'],
						'circle-radius': [
							'case',
							['boolean', ['feature-state', 'selected'], false],
							9,
							6,
						] as NonNullable<CircleLayerSpecification['paint']>['circle-radius'],
						'circle-stroke-color': '#ffffff',
						'circle-stroke-width': 1,
					},
				}}
			/>
			<Paper
				elevation={3}
				sx={{
					position: 'absolute',
					top: 16,
					left: 16,
					zIndex: 501,
					width: { xs: 'calc(100vw - 32px)', sm: 420 },
					height: 360,
					minWidth: 280,
					minHeight: 180,
					maxWidth: 'calc(100vw - 32px)',
					maxHeight: 'calc(100vh - 32px)',
					resize: 'both',
					overflow: 'auto',
					p: 2,
				}}
			>
				<Box
					sx={{
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'space-between',
						gap: 1,
						pb: 1,
						borderBottom: 1,
						borderColor: 'divider',
					}}
				>
					<Typography variant="h6" sx={{ fontWeight: 600 }}>
						Feature-Vergleich
					</Typography>
					<Button
						size="small"
						disabled={selection.features.length === 0}
						onClick={() => dispatch({ type: 'clear' })}
					>
						Auswahl leeren
					</Button>
				</Box>
				{selection.features.length === 0 ? (
					<Box sx={{ mt: 2 }}>
						<Typography variant="body1" sx={{ fontWeight: 600 }}>
							Noch keine Features ausgewählt.
						</Typography>
						<Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, lineHeight: 1.6 }}>
							Wählen Sie ein Feature auf der Karte aus, um den Vergleich zu starten. Weitere
							Features können hinzugefügt werden, wenn sie denselben Geometrietyp haben.
						</Typography>
					</Box>
				) : (
					<>
						<Typography sx={{ mt: 1 }}>
							Vergleichstyp: <strong>{comparisonType}</strong>
						</Typography>
						{selection.message && (
							<Alert severity="warning" sx={{ mt: 1 }}>
								{selection.message}
							</Alert>
						)}
						<TableContainer sx={{ mt: 1, overflowX: 'auto' }}>
							<Table size="small" sx={{ minWidth: 'max-content' }}>
								<TableHead>
									<TableRow>
										<TableCell>Feature</TableCell>
										<TableCell>Geometrietyp</TableCell>
										<TableCell>Kennwerte</TableCell>
										{propertyColumns.map((property) => (
											<TableCell key={property}>{property}</TableCell>
										))}
										<TableCell>Aktion</TableCell>
									</TableRow>
								</TableHead>
								<TableBody>
									{selectedRows.map(({ feature, metrics, properties }) => {
										return (
											<TableRow
												key={`${feature.geometryType}:${feature.id}`}
												hover
												onClick={() => focusFeature(feature)}
												sx={{ cursor: 'pointer' }}
											>
												<TableCell>{getFeatureDisplayName(feature)}</TableCell>
												<TableCell>{feature.geometryType}</TableCell>
												<TableCell>
													<Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
														{metrics.map(({ label: metricLabel, values }) => (
															<Box key={metricLabel}>
																<Typography variant="caption" color="text.secondary">
																	{metricLabel}
																</Typography>
																{values.map((value) => (
																	<Typography variant="body2" key={value}>
																		{value}
																	</Typography>
																))}
															</Box>
														))}
													</Box>
												</TableCell>
												{propertyColumns.map((property) => (
													<TableCell key={property}>
														{formatPropertyValue(properties[property])}
													</TableCell>
												))}
												<TableCell>
													<Button
														size="small"
														onClick={(event) => {
															event.stopPropagation();
															dispatch({ type: 'remove', feature });
														}}
													>
														Abwählen
													</Button>
												</TableCell>
											</TableRow>
										);
									})}
								</TableBody>
							</Table>
						</TableContainer>
					</>
				)}
			</Paper>
		</>
	);
};

export default MlInteractiveGeoJSONSelection;
