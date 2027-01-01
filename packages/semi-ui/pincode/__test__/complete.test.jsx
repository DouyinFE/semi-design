import React from 'react';
import { mount } from 'enzyme';
import { act } from 'react-dom/test-utils';
import { PinCode } from '../../index';

const ControlledPinCode = ({ value: initialValue, ...props }) => {
    const [value, setValue] = React.useState(initialValue);
    return <PinCode {...props} value={value} onChange={setValue} />;
};

describe('PinCode onComplete', () => {
    const render = (props, Component = PinCode) => {
        const onComplete = sinon.spy();
        const wrapper = mount(<Component count={4} autoFocus={false} onComplete={onComplete} {...props} />);
        return { wrapper, onComplete };
    };
    const type = (wrapper, index, value) => act(async () => {
        wrapper.find('input').at(index).simulate('change', { target: { value } });
    });
    const paste = (wrapper, index, text) => act(async () => {
        const nativeEvent = { clipboardData: { getData: () => text }, preventDefault: () => {} };
        wrapper.find('input').at(index).simulate('paste', { nativeEvent });
    });

    describe.each([
        ['uncontrolled', PinCode, { defaultValue: '1234' }],
        ['controlled', ControlledPinCode, { value: '1234' }],
    ])('with a filled code when %s', (mode, Component, props) => {
        it('is called after any digit is corrected', async () => {
            const { wrapper, onComplete } = render(props, Component);
            await type(wrapper, 1, '29');
            expect(onComplete.args).toEqual([['1934']]);
            await type(wrapper, 3, '48');
            expect(onComplete.args).toEqual([['1934'], ['1938']]);
            wrapper.unmount();
        });

        it('is called once after another code is pasted over it', async () => {
            const { wrapper, onComplete } = render(props, Component);
            await paste(wrapper, 0, '5678');
            expect(onComplete.args).toEqual([['5678']]);
            wrapper.unmount();
        });
    });

    it('waits until every input is filled when the last one is filled first', async () => {
        const { wrapper, onComplete } = render();
        await type(wrapper, 3, '4');
        await type(wrapper, 0, '1');
        await type(wrapper, 1, '2');
        expect(onComplete.called).toBe(false);
        await type(wrapper, 2, '3');
        expect(onComplete.args).toEqual([['1234']]);
        wrapper.unmount();
    });

    it('is not called when the last digit is removed', async () => {
        const { wrapper, onComplete } = render({ defaultValue: '1234' });
        // For example with "cut", which does not press Backspace or Delete
        await type(wrapper, 3, '');
        expect(onComplete.called).toBe(false);
        wrapper.unmount();
    });

    it('is called once after a code is typed into empty inputs', async () => {
        const { wrapper, onComplete } = render();
        for (let index = 0; index < 4; index++) {
            await type(wrapper, index, `${index + 1}`);
        }
        expect(onComplete.args).toEqual([['1234']]);
        wrapper.unmount();
    });

    it('is called once after a code is pasted into empty inputs', async () => {
        const { wrapper, onComplete } = render();
        await paste(wrapper, 0, '1234');
        expect(onComplete.args).toEqual([['1234']]);
        wrapper.unmount();
    });
});
