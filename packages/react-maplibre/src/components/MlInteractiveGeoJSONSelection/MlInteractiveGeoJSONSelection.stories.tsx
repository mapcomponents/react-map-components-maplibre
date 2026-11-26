import MlInteractiveGeoJSONSelection from './MlInteractiveGeoJSONSelection';

import mapContextDecorator from '../../decorators/MapContextDecorator';

const storyoptions = {
	title: 'MapComponents/MlInteractiveGeoJSONSelection',
	component: MlInteractiveGeoJSONSelection,
	argTypes: {},
	decorators: mapContextDecorator,
};
export default storyoptions;

const Template: any = () => <MlInteractiveGeoJSONSelection />;

export const ExampleConfig = Template.bind({});
ExampleConfig.parameters = {};
ExampleConfig.args = {};
