import React from 'react';
import { mount } from 'enzyme';
import { Tree, TreeSelect, Cascader } from '../../index';
import sleep from '../../_test_/utils/function/sleep';

const nativeEvent = { nativeEvent: { stopImmediatePropagation: () => {} } };
const treeData = [{ label: 'Asia', value: 'Asia', key: 'Asia' }];

// The first call fails, later calls succeed. `errors` collects what the component leaves unhandled.
function createLoader() {
    const errors = [];
    const loadData = sinon.spy(() => {
        const request = loadData.callCount === 1 ? Promise.reject(new Error('offline')) : Promise.resolve();
        return {
            then: (onDone, onFail) => {
                const result = request.then(onDone, onFail);
                result.catch(error => errors.push(error.message));
                return result;
            },
        };
    });
    return { loadData, errors };
}

describe('loadData failure', () => {
    it.each([
        ['Tree', Tree, {}],
        ['TreeSelect', TreeSelect, { defaultOpen: true, motion: false }],
    ])('%s stops loading and retries on the next expand', async (name, Component, props) => {
        const { loadData, errors } = createLoader();
        const wrapper = mount(<Component treeData={treeData} loadData={loadData} {...props} />);
        const toggle = () => {
            wrapper.update();
            wrapper.find('.semi-tree-option-expand-icon').hostNodes().first().simulate('click', nativeEvent);
        };

        toggle();
        expect([...wrapper.state('loadingKeys')]).toEqual(['Asia']);
        await sleep(20);
        expect([...wrapper.state('loadingKeys')]).toEqual([]);
        expect([...wrapper.state('loadedKeys')]).toEqual([]);
        expect(errors).toEqual(['offline']);

        toggle();
        toggle();
        await sleep(20);
        expect(loadData.callCount).toBe(2);
        expect([...wrapper.state('loadingKeys')]).toEqual([]);
        expect([...wrapper.state('loadedKeys')]).toEqual(['Asia']);
        wrapper.unmount();
    });

    it('Cascader stops loading and retries on the next click', async () => {
        const { loadData, errors } = createLoader();
        const wrapper = mount(<Cascader treeData={treeData} loadData={loadData} defaultOpen motion={false} />);
        const click = () => {
            wrapper.update();
            wrapper.find('.semi-cascader-option').hostNodes().first().simulate('click', nativeEvent);
        };

        click();
        expect([...wrapper.state('loadingKeys')]).toEqual(['Asia']);
        await sleep(20);
        expect([...wrapper.state('loadingKeys')]).toEqual([]);
        expect(wrapper.state('loading')).toBe(false);
        expect(errors).toEqual(['offline']);

        click();
        await sleep(20);
        expect(loadData.callCount).toBe(2);
        expect([...wrapper.state('loadedKeys')]).toEqual(['Asia']);
        wrapper.unmount();
    });
});
