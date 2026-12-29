import React from 'react';
import { OverflowList, Tag } from '../../index';

describe('OverflowList collapseFrom="start" shallow copy', () => {
    it('renders items referencing getter-only objects without deep-cloning them or mutating items', () => {
        const getterOnlyCarrier = {};
        Object.defineProperty(getterOnlyCarrier, 'data', {
            get: () => new Uint8ClampedArray([255, 0, 0, 255]),
            enumerable: true,
        });

        const items = [
            { key: 'alarm', icon: <span>A</span>, payload: getterOnlyCarrier },
            { key: 'bookmark', icon: <span>B</span>, payload: getterOnlyCarrier },
            { key: 'camera', icon: <span>C</span>, payload: getterOnlyCarrier },
        ];
        const originalKeys = items.map(item => item.key);

        let wrapper;
        expect(() => {
            wrapper = mount(
                <OverflowList
                    items={items}
                    collapseFrom="start"
                    overflowRenderer={overflow => (overflow.length ? <Tag>+{overflow.length}</Tag> : null)}
                    visibleItemRenderer={item => (
                        <Tag key={item.key}>
                            {item.icon}
                            {item.key}
                        </Tag>
                    )}
                />
            );
        }).not.toThrow();

        expect(items.map(item => item.key)).toEqual(originalKeys);
        expect(wrapper.find('.semi-tag').length).toBe(3);
        wrapper.unmount();
    });
});
