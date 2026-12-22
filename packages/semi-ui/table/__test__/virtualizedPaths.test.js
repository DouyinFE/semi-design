import TableBodyFoundation from '@douyinfe/semi-foundation/table/bodyFoundation';

function flatten(data, props) {
    const foundation = new TableBodyFoundation({
        getProps: () => ({ rowKey: 'id', childrenRecordName: 'nodes', ...props }),
    });
    return foundation.flattenData(data);
}

describe('Table virtualized key paths', () => {
    it('keeps earlier siblings out of an expanded branch', () => {
        const data = [{
            id: 'root',
            nodes: [
                { id: 'a', nodes: [{ id: 'a1' }, { id: 'a2' }] },
                { id: 'b', nodes: [{ id: 'b1' }] },
            ],
        }];
        const rows = flatten(data, { expandedRowKeys: ['root', 'a', 'b'] });
        expect(rows.map(row => row.key)).toEqual(['root', 'a', 'a1', 'a2', 'b', 'b1']);
        expect(rows.map(row => row.childrenKeys)).toEqual([
            [], ['a'], ['a', 'a1'], ['a', 'a2'], ['b'], ['b', 'b1'],
        ]);
    });

    it('keeps one key per direct member of a wide group', () => {
        const data = Array.from({ length: 1000 }, (_, id) => ({ id }));
        const groups = new Map([['group', new Set(data.map(row => row.id))]]);
        const [header, ...rows] = flatten(data, { groups, expandedRowKeys: ['group'] });
        expect(header.sectionRow).toBe(true);
        expect(rows.length).toBe(data.length);
        expect(rows.reduce((count, row) => count + row.childrenKeys.length, 0)).toBe(data.length);
        expect(rows[999].childrenKeys).toEqual([999]);
    });
});
