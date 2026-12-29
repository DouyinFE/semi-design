import React from 'react';
import { mount } from 'enzyme';
import { act } from 'react-dom/test-utils';
import Tree from '../index';
import TreeSelect from '../../treeSelect';

const original = [{ key: 'old', label: 'old parent', children: [{ key: 'old-child', label: 'old child' }] }];
const replacement = [{ key: 'new', label: 'new node' }];
describe('Tree data updates during motion', () => {
    [false, true].forEach(expanded => {
        it('renders new treeData while ' + (expanded ? 'collapsing' : 'expanding'), async () => {
            let wrapper;
            wrapper = mount(<Tree treeData={original} defaultExpandedKeys={expanded ? ['old'] : []} motion onExpand={() => setTimeout(() => wrapper.setProps({ treeData: replacement }), 20)} />);
            try {
                await act(async () => {
                    wrapper.find('.semi-tree-option-expand-icon').first().simulate('click', { nativeEvent: new MouseEvent('click') });
                    await new Promise(resolve => setTimeout(resolve, 40));
                });
                wrapper.update();
                expect(wrapper.find('li').text()).toBe('new node');
            } finally { wrapper.unmount(); }
        });
    });
    [false, true].forEach(expanded => {
        it('renders same-key content updates while ' + (expanded ? 'collapsing' : 'expanding'), async () => {
            const oldData = [{ key: 'p', label: 'parent-old', children: [{ key: 'c', label: 'child-old' }] }];
            const newData = [{ key: 'p', label: 'parent-new', children: [{ key: 'c', label: 'child-new' }] }];
            let wrapper;
            wrapper = mount(<Tree treeData={oldData} defaultExpandedKeys={expanded ? ['p'] : []} motion onExpand={() => setTimeout(() => wrapper.setProps({ treeData: newData }), 20)} />);
            try {
                let childDom;
                await act(async () => {
                    wrapper.find('.semi-tree-option-expand-icon').first().simulate('click', { nativeEvent: new MouseEvent('click') });
                    await new Promise(resolve => setTimeout(resolve, 5));
                });
                wrapper.update();
                childDom = wrapper.find('li').filterWhere(n => n.text() === 'child-old').getDOMNode();
                await act(async () => {
                    await new Promise(resolve => setTimeout(resolve, 40));
                });
                wrapper.update();
                expect(wrapper.text()).toContain('parent-new');
                expect(wrapper.text()).toContain('child-new');
                expect(wrapper.text()).not.toContain('-old');
                // The same DOM node means the running motion was kept instead of remounted
                expect(wrapper.find('li').filterWhere(n => n.text() === 'child-new').getDOMNode()).toBe(childDom);
            } finally { wrapper.unmount(); }
        });
    });
    const makeData = suffix => [{ key: 'p', value: 'p', label: 'parent-' + suffix, children: [{ key: 'c', value: 'c', label: 'child-' + suffix }] }];
    const toggle = wrapper => act(async () => {
        wrapper.find('.semi-tree-option-expand-icon').first().simulate('click', { nativeEvent: new MouseEvent('click') });
        await new Promise(resolve => setTimeout(resolve, 20));
    });
    const labels = wrapper => wrapper.find('li').map(node => node.text());
    [['Tree', Tree, { motion: true }], ['TreeSelect', TreeSelect, { motionExpand: true, defaultOpen: true }]].forEach(([name, Component, props]) => {
        [false, true].forEach(expanded => {
            const action = expanded ? 'collapse' : 'expansion';
            it(`${name} does not replay a finished ${action} when treeData updates`, async () => {
                const wrapper = mount(<Component treeData={makeData('old')} defaultExpandedKeys={expanded ? ['p'] : []} {...props} />);
                try {
                    await toggle(wrapper);
                    wrapper.update();
                    expect(wrapper.find('NodeCollapsible').length).toBe(1);
                    act(() => { wrapper.find('NodeCollapsible').find('div').first().simulate('transitionEnd'); });
                    wrapper.update();
                    expect(wrapper.find('NodeCollapsible').length).toBe(0);
                    wrapper.setProps({ treeData: makeData('new') });
                    wrapper.update();
                    expect(wrapper.find('NodeCollapsible').length).toBe(0);
                    expect(labels(wrapper)).toEqual(expanded ? ['parent-new'] : ['parent-new', 'child-new']);
                    // The next toggle still animates
                    await toggle(wrapper);
                    wrapper.update();
                    expect(wrapper.find('NodeCollapsible').length).toBe(1);
                } finally { wrapper.unmount(); }
            });
        });
    });
    [false, true].forEach(expanded => {
        it('TreeSelect renders same-key content updates while ' + (expanded ? 'collapsing' : 'expanding'), async () => {
            const wrapper = mount(<TreeSelect treeData={makeData('old')} defaultExpandedKeys={expanded ? ['p'] : []} motionExpand defaultOpen />);
            try {
                await toggle(wrapper);
                wrapper.setProps({ treeData: makeData('new') });
                wrapper.update();
                expect(wrapper.find('NodeCollapsible').length).toBe(1);
                expect(labels(wrapper)).toEqual(['parent-new', 'child-new']);
            } finally { wrapper.unmount(); }
        });
    });
    it('finishes a normal expansion', async () => {
        const wrapper = mount(<Tree treeData={original} motion />);
        try {
            await act(async () => {
                wrapper.find('.semi-tree-option-expand-icon').first().simulate('click', { nativeEvent: new MouseEvent('click') });
                await new Promise(resolve => setTimeout(resolve, 300));
            });
            wrapper.update();
            expect(wrapper.text()).toContain('old child');
        } finally { wrapper.unmount(); }
    });
    it('updates without motion', () => {
        const wrapper = mount(<Tree treeData={original} motion={false} />);
        try { wrapper.setProps({ treeData: replacement }); expect(wrapper.find('li').text()).toBe('new node'); }
        finally { wrapper.unmount(); }
    });
});
