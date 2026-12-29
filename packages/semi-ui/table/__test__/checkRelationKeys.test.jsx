import React from 'react';
import { mount } from 'enzyme';
import Table from '../index';

describe('Table checkRelation="related" row keys', () => {
    const numericData = [
        { id: 1, name: 'Parent', children: [{ id: 11, name: 'First' }, { id: 12, name: 'Second' }] },
        { id: 2, name: 'Other' },
    ];

    function mountTable({ dataSource = numericData, ...rowSelection } = {}) {
        const onChange = sinon.spy();
        const wrapper = mount(
            <Table
                rowKey="id"
                dataSource={dataSource}
                columns={[{ title: 'Name', dataIndex: 'name' }]}
                defaultExpandAllRows
                pagination={false}
                rowSelection={{ checkRelation: 'related', onChange, ...rowSelection }}
            />
        );
        const row = name => wrapper.find('tbody tr').filterWhere(tr => tr.text().includes(name));
        const toggle = name => row(name).find('.semi-checkbox').first().simulate('click');
        const isChecked = name => row(name).find('input').prop('aria-checked');
        return { wrapper, onChange, toggle, isChecked };
    }

    it('selects a parent and its children when the keys are numbers', () => {
        const { wrapper, onChange, toggle, isChecked } = mountTable();
        toggle('Parent');

        const [keys, rows] = onChange.lastCall.args;
        expect(keys.slice().sort()).toEqual([1, 11, 12]);
        expect(rows.map(record => record.id).sort()).toEqual([1, 11, 12]);
        expect(['Parent', 'First', 'Second', 'Other'].map(isChecked)).toEqual([true, true, true, false]);

        toggle('First');
        expect(onChange.lastCall.args[0]).toEqual([12]);
        expect(isChecked('Second')).toBe(true);
        wrapper.unmount();
    });

    it('selects and clears every row from the header when the keys are numbers', () => {
        const { wrapper, onChange, isChecked } = mountTable();
        wrapper.find('thead .semi-checkbox').simulate('click');
        expect(onChange.lastCall.args[0].slice().sort()).toEqual([1, 11, 12, 2]);
        expect(onChange.lastCall.args[1]).toHaveLength(4);
        expect(['Parent', 'First', 'Second', 'Other'].map(isChecked)).toEqual([true, true, true, true]);

        wrapper.find('thead .semi-checkbox').simulate('click');
        expect(onChange.lastCall.args[0]).toEqual([]);
        wrapper.unmount();
    });

    it('uses rowKey when the records also have a key field', () => {
        const dataSource = [{
            id: 'p', key: 'x', name: 'Parent',
            children: [{ id: 'c', key: 'y', name: 'First' }],
        }];
        const { wrapper, onChange, toggle } = mountTable({ dataSource });
        toggle('Parent');
        expect(onChange.lastCall.args[0].slice().sort()).toEqual(['c', 'p']);
        wrapper.unmount();
    });
});
