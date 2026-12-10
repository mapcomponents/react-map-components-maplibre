import { type ComponentProps, useReducer } from 'react';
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
} from 'maplibre-gl';

type SupportedGeometryType = Extract<Geometry['type'], 'Point' | 'LineString' | 'Polygon'>;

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
						feature.id !== action.feature.id ||
						feature.geometryType !== action.feature.geometryType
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
	const selectedIdsByType = (geometryType: SupportedGeometryType) =>
		selection.features
			.filter((feature) => feature.geometryType === geometryType)
			.map((feature) => feature.id);

	const handleFeatureClick =
		(geometryType: SupportedGeometryType) =>
		(event: Parameters<NonNullable<ComponentProps<typeof MlGeoJsonLayer>['onClick']>>[0]) => {
			const features = 'features' in event ? event.features : undefined;
			if (!Array.isArray(features)) return;

			const feature = features[0];
			if (
				typeof feature !== 'object' ||
				feature === null ||
				!('id' in feature) ||
				(typeof feature.id !== 'string' && typeof feature.id !== 'number')
			) {
				return;
			}

			dispatch({
				type: 'toggle',
				feature: { id: String(feature.id), geometryType },
			});
		};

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
			case 'LineString':
				{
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
	const propertyColumns = Array.from(
		new Set(selectedRows.flatMap((row) => Object.keys(row.properties)))
	).sort();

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
				onClick={handleFeatureClick('Polygon')}
				type="fill"
				options={{
					paint: {
						'fill-color': [
							'case',
							['in', ['id'], ['literal', selectedIdsByType('Polygon')]],
							'#ffb300',
							'#00837e',
						] as NonNullable<FillLayerSpecification['paint']>['fill-color'],
						'fill-opacity': [
							'case',
							['in', ['id'], ['literal', selectedIdsByType('Polygon')]],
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
				onClick={handleFeatureClick('LineString')}
				type="line"
				options={{
					paint: {
						'line-color': [
							'case',
							['in', ['id'], ['literal', selectedIdsByType('LineString')]],
							'#ffb300',
							'#03436a',
						] as NonNullable<LineLayerSpecification['paint']>['line-color'],
						'line-width': [
							'case',
							['in', ['id'], ['literal', selectedIdsByType('LineString')]],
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
				onClick={handleFeatureClick('Point')}
				type="circle"
				options={{
					paint: {
						'circle-color': [
							'case',
							['in', ['id'], ['literal', selectedIdsByType('Point')]],
							'#ffb300',
							'#cf003d',
						] as NonNullable<CircleLayerSpecification['paint']>['circle-color'],
						'circle-radius': [
							'case',
							['in', ['id'], ['literal', selectedIdsByType('Point')]],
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
					maxHeight: '45vh',
					overflowY: 'auto',
					p: 2,
				}}
			>
				<Typography variant="h6">Feature-Vergleich</Typography>
				{selection.features.length === 0 ? (
					<Box sx={{ mt: 1 }}>
						<Typography>
							Noch keine Features ausgewählt. Wählen Sie ein Feature auf der Karte aus, um den
							Vergleich zu starten.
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
						<Button sx={{ mt: 1 }} onClick={() => dispatch({ type: 'clear' })}>
							Auswahl leeren
						</Button>
					</>
				)}
			</Paper>
		</>
	);
};

export default MlInteractiveGeoJSONSelection;
