import MlInteractiveGeoJSONSelection from './MlInteractiveGeoJSONSelection';

import geoJsonMapDecorator from '../../decorators/GeoJsonMapDecorator';

const storyoptions = {
	title: 'MapComponents/MlInteractiveGeoJSONSelection',
	component: MlInteractiveGeoJSONSelection,
	argTypes: {},
	decorators: geoJsonMapDecorator,
};
export default storyoptions;

const Template: any = () => <MlInteractiveGeoJSONSelection />;

export const CatalogueDemo = Template.bind({});
CatalogueDemo.parameters = {
	docs: {
		description: {
			story:
				'Wählen Sie Features desselben Geometrietyps auf der Karte aus. Ein abweichender Typ wird abgelehnt. Die Auswahl erscheint mit Eigenschaften und Kennwerten in der Vergleichstabelle, wobei nur gemeinsame Eigenschaften aller ausgewählten Features angezeigt werden.',
		},
	},
};
CatalogueDemo.args = {};
