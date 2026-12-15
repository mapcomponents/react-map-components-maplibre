import React from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import useMap from '../../hooks/useMap';
import MlGeoJsonLayer from '../MlGeoJsonLayer/MlGeoJsonLayer';
import linestring from './assets/linestring.json';
import point from './assets/point.json';
import polygon from './assets/polygon.json';
import MlInteractiveGeoJSONSelection from './MlInteractiveGeoJSONSelection';

jest.mock('../../hooks/useMap', () => ({
	__esModule: true,
	default: jest.fn(),
}));

jest.mock('../MlGeoJsonLayer/MlGeoJsonLayer', () => ({
	__esModule: true,
	default: jest.fn(() => null),
}));

const map = {
	on: jest.fn(),
	off: jest.fn(),
	getLayer: jest.fn(),
	queryRenderedFeatures: jest.fn(),
	getSource: jest.fn(),
	setFeatureState: jest.fn(),
	easeTo: jest.fn(),
	fitBounds: jest.fn(),
};

const mapHookValue = { map: { map, getZoom: jest.fn(() => 10) } };
const featureStates = new Map();
const layerIds = {
	Point: 'interactive-geojson-point',
	LineString: 'interactive-geojson-linestring',
	Polygon: 'interactive-geojson-polygon',
};
const sourceIds = {
	Point: 'source-interactive-geojson-point',
	LineString: 'source-interactive-geojson-linestring',
	Polygon: 'source-interactive-geojson-polygon',
};

const selectFeatureOnMap = (geometryType, id) => {
	map.queryRenderedFeatures.mockReturnValue([{ id, layer: { id: layerIds[geometryType] } }]);
	const clickHandler = map.on.mock.calls.find(([eventName]) => eventName === 'click')?.[1];

	act(() => {
		clickHandler({ point: { x: 0, y: 0 } });
	});
};

describe('<MlInteractiveGeoJSONSelection>', () => {
	beforeEach(() => {
		map.getLayer.mockReturnValue(true);
		map.queryRenderedFeatures.mockReturnValue([]);
		map.getSource.mockReturnValue({});
		map.setFeatureState.mockImplementation(({ source, id }, state) => {
			featureStates.set(`${source}:${id}`, state.selected);
		});
		useMap.mockReturnValue(mapHookValue);
		featureStates.clear();
	});

	it('renders point, line, and polygon layers with their matching GeoJSON data', () => {
		render(<MlInteractiveGeoJSONSelection />);

		expect(MlGeoJsonLayer).toHaveBeenCalledTimes(3);
		expect(
			MlGeoJsonLayer.mock.calls.map(([props]) => ({
				layerId: props.layerId,
				type: props.type,
				geojson: props.geojson,
			}))
		).toEqual([
			{ layerId: 'interactive-geojson-polygon', type: 'fill', geojson: polygon },
			{ layerId: 'interactive-geojson-linestring', type: 'line', geojson: linestring },
			{ layerId: 'interactive-geojson-point', type: 'circle', geojson: point },
		]);
	});

	it('allows selection of one geometry type and keeps it when another type is clicked', () => {
		render(<MlInteractiveGeoJSONSelection />);

		selectFeatureOnMap('Point', '1');
		expect(screen.getAllByText('Bundeskunsthalle').length).toBeGreaterThan(0);
		expect(screen.getByText(/Vergleichstyp:/)).toBeInTheDocument();
		expect(screen.getAllByText('Point').length).toBeGreaterThan(0);

		selectFeatureOnMap('Point', '2');
		expect(screen.getAllByText('Poppelsdorfer Schloss').length).toBeGreaterThan(0);

		selectFeatureOnMap('LineString', '1');
		expect(screen.queryByText('Adenauerallee')).not.toBeInTheDocument();
		expect(screen.getByRole('alert')).toHaveTextContent(
			'Für diesen Vergleich können nur Features vom Typ Point ausgewählt werden.'
		);
		expect(screen.getAllByText('Bundeskunsthalle').length).toBeGreaterThan(0);
		expect(screen.getAllByText('Poppelsdorfer Schloss').length).toBeGreaterThan(0);
	});

	it('keeps table selection and map feature state in sync for map toggles and table removal', async () => {
		const user = userEvent.setup();
		render(<MlInteractiveGeoJSONSelection />);

		selectFeatureOnMap('Point', '1');
		expect(screen.getAllByText('Bundeskunsthalle').length).toBeGreaterThan(0);
		expect(featureStates.get(`${sourceIds.Point}:1`)).toBe(true);

		selectFeatureOnMap('Point', '1');
		expect(screen.queryByText('Bundeskunsthalle')).not.toBeInTheDocument();
		expect(featureStates.get(`${sourceIds.Point}:1`)).toBe(false);

		selectFeatureOnMap('Point', '2');
		expect(screen.getAllByText('Poppelsdorfer Schloss').length).toBeGreaterThan(0);
		expect(featureStates.get(`${sourceIds.Point}:2`)).toBe(true);

		await user.click(screen.getByRole('button', { name: 'Abwählen' }));
		expect(screen.queryByText('Poppelsdorfer Schloss')).not.toBeInTheDocument();
		expect(featureStates.get(`${sourceIds.Point}:2`)).toBe(false);
	});

	it('shows the selection guide when empty and resets the comparison type after removing the last feature', async () => {
		const user = userEvent.setup();
		render(<MlInteractiveGeoJSONSelection />);

		const guide = 'Noch keine Features ausgewählt.';
		expect(screen.getByText(guide)).toBeInTheDocument();

		selectFeatureOnMap('Point', '1');
		expect(screen.queryByText(guide)).not.toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Abwählen' }));

		expect(screen.getByText(guide)).toBeInTheDocument();
		expect(screen.queryByText(/Vergleichstyp:/)).not.toBeInTheDocument();

		selectFeatureOnMap('LineString', '1');
		expect(screen.getByText(/Vergleichstyp:/)).toBeInTheDocument();
		expect(screen.getAllByText('LineString').length).toBeGreaterThan(0);
	});

	it('shows a property column only when every selected feature has a usable value', () => {
		render(<MlInteractiveGeoJSONSelection />);

		selectFeatureOnMap('Point', '1');
		selectFeatureOnMap('Point', '6');

		expect(screen.getByRole('columnheader', { name: 'name' })).toBeInTheDocument();
		expect(screen.queryByRole('columnheader', { name: 'addr:city' })).not.toBeInTheDocument();
	});
});
