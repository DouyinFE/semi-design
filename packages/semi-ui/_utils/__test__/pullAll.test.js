import { pullAll } from '@douyinfe/semi-foundation/utils/array';

describe('pullAll', () => {
    it('preserves duplicate values that are not removed', () => {
        expect(pullAll(['a', 'b', 'c', 'a', 'b', 'c'], ['a', 'c'])).toEqual(['b', 'b']);
    });
});
