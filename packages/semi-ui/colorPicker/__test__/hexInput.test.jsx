import React from 'react';
import { mount } from 'enzyme';
import { ColorPicker } from '../../index';

describe('ColorPicker hex input', () => {
    const render = () => {
        const onChange = sinon.spy();
        const wrapper = mount(<ColorPicker alpha onChange={onChange} />);
        const getInput = () => wrapper.find('.semi-colorPicker-colorPickerInput input');
        const change = value => getInput().simulate('change', { target: { value } });
        const type = text => [...text].forEach(char => change(getInput().prop('value') + char));
        return { wrapper, onChange, change, type };
    };

    it('accepts a color with alpha that is typed digit by digit', () => {
        const { wrapper, onChange, change, type } = render();
        change('');
        type('#ff000080');
        expect(onChange.args.map(([color]) => color.hex)).toEqual(['#ff0000', '#ff000080']);
        expect(wrapper.find('.semi-colorPicker-colorPickerInputNumber input').prop('value')).toBe('50');
        wrapper.unmount();
    });

    it.each(['#gggggg', '#ff_000', '#ff00008', '#ff0000801'])('ignores "%s"', value => {
        const { wrapper, onChange, change } = render();
        change(value);
        expect(onChange.called).toBe(false);
        wrapper.unmount();
    });

    it.each([' #00FF00', '#00FF00 ', ' 00FF00'])('accepts "%s" with a space around it', value => {
        const { wrapper, onChange, change } = render();
        change(value);
        expect(onChange.callCount).toBe(1);
        expect(onChange.args[0][0]).toMatchObject({ hex: '#00FF00', rgba: { r: 0, g: 255, b: 0, a: 1 } });
        wrapper.unmount();
    });
});
