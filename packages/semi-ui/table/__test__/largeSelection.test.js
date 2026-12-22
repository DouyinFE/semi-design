import TableFoundation from '@douyinfe/semi-foundation/table/foundation';
import { getAllDisabledRowKeys } from '@douyinfe/semi-foundation/table/utils';

describe('Table selection beyond the function argument limit', () => {
    const props = { rowKey: 'id', childrenRecordName: 'nodes' };
    const foundation = new TableFoundation({
        getProp: key => props[key],
        getHandleColumns: () => columns => columns,
        getMergePagination: () => pagination => pagination,
    });
    const records = Array.from({ length: 200000 }, (_, id) => ({ id }));
    const keys = records.map(record => record.id);
    const tree = [{ id: -1, nodes: records }, { id: -2 }];

    it('collects selected records without changing their order', () => {
        const selected = foundation.getSelectedRows(records, keys);
        expect(selected.length).toBe(records.length);
        expect(selected[0]).toBe(records[0]);
        expect(selected[selected.length - 1]).toBe(records[records.length - 1]);
    });

    it('keeps descendants between their parent and the next sibling', () => {
        const allKeys = foundation.getAllRowKeys(tree);
        expect(allKeys.length).toBe(records.length + 2);
        expect(allKeys.slice(0, 2)).toEqual([-1, 0]);
        expect(allKeys.slice(-2)).toEqual([records.length - 1, -2]);
    });

    it('collects selected descendants of a wide parent', () => {
        const selected = foundation.getSelectedRows(tree, keys);
        expect(selected.length).toBe(records.length);
        expect(selected[0]).toBe(records[0]);
    });

    const getCheckboxProps = record => ({ disabled: record.id >= 0 });
    it.each([
        ['initial load', () => foundation.getAllDisabledRowKeys(tree, getCheckboxProps)],
        ['prop updates', () => getAllDisabledRowKeys({ dataSource: tree, getCheckboxProps, ...props })],
    ])('collects disabled descendants on %s', (_, collect) => {
        const disabled = collect();
        expect(disabled.length).toBe(records.length);
        expect(disabled[0]).toBe(0);
        expect(disabled[disabled.length - 1]).toBe(records.length - 1);
    });
});
