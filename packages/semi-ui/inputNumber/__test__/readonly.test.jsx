import React from 'react';
import { mount } from 'enzyme';
import InputNumber from '../index';

const UP = 38;
const DOWN = 40;

describe('InputNumber read-only', () => {
    it.each(['readonly', 'readOnly'])('does not step with arrow keys or buttons when %s is set', prop => {
        const onChange = sinon.spy();
        const onKeyDown = sinon.spy();
        const wrapper = mount(<InputNumber defaultValue={5} onChange={onChange} onKeyDown={onKeyDown} {...{ [prop]: true }} />);
        onChange.resetHistory();

        wrapper.find('input').simulate('keydown', { keyCode: UP });
        wrapper.find('input').simulate('keydown', { keyCode: DOWN });
        wrapper.find('input').simulate('keydown', { keyCode: DOWN });
        wrapper.find('.semi-input-number-button-up').simulate('mousedown', { button: 0 });

        expect(wrapper.find('input').getDOMNode().value).toBe('5');
        expect(onChange.called).toBe(false);
        expect(onKeyDown.callCount).toBe(3);
        wrapper.unmount();
    });

    it('still steps with arrow keys when it is editable', () => {
        const wrapper = mount(<InputNumber defaultValue={5} />);
        wrapper.find('input').simulate('keydown', { keyCode: UP });
        expect(wrapper.find('input').getDOMNode().value).toBe('6');
        wrapper.unmount();
    });
});
