import React from 'react';
import { mount } from 'enzyme';
import { Upload } from '../../index';
import sleep from '../../_test_/utils/function/sleep';

const createItem = uid => ({ uid, name: `${uid}.png`, status: 'success', size: '1KB' });

function createPendingRemove() {
    const resolvers = {};
    const beforeRemove = file => new Promise(resolve => {
        resolvers[file.uid] = resolve;
    });
    return { beforeRemove, resolvers };
}

describe('Upload remove while beforeRemove is pending', () => {
    const uids = list => list.map(item => item.uid);

    it('keeps both files removed when two confirmations overlap', async () => {
        const { beforeRemove, resolvers } = createPendingRemove();
        const onChange = sinon.spy();
        const wrapper = mount(
            <Upload action="/upload" defaultFileList={['a', 'b', 'c'].map(createItem)} beforeRemove={beforeRemove} onChange={onChange} />
        );
        const { foundation } = wrapper.instance();
        const [a, b] = wrapper.state('fileList');

        foundation.handleRemove(a);
        foundation.handleRemove(b);
        resolvers.a(true);
        await sleep(0);
        resolvers.b(true);
        await sleep(0);

        expect(uids(wrapper.state('fileList'))).toEqual(['c']);
        expect(uids(onChange.lastCall.args[0].fileList)).toEqual(['c']);
        wrapper.unmount();
    });

    it('keeps a file that was added before the confirmation', async () => {
        const { beforeRemove, resolvers } = createPendingRemove();
        const wrapper = mount(
            <Upload action="/upload" uploadTrigger="custom" defaultFileList={['a', 'b'].map(createItem)} beforeRemove={beforeRemove} />
        );
        const { foundation } = wrapper.instance();

        foundation.handleRemove(wrapper.state('fileList')[0]);
        const added = new File(['x'], 'added.png', { type: 'image/png' });
        added.uid = 'added';
        foundation.handleChange([added]);
        resolvers.a(true);
        await sleep(0);

        expect(uids(wrapper.state('fileList'))).toEqual(['b', 'added']);
        wrapper.unmount();
    });

    it('uses the latest controlled fileList', async () => {
        const { beforeRemove, resolvers } = createPendingRemove();
        const onChange = sinon.spy();
        const fileList = ['a', 'b'].map(createItem);
        const wrapper = mount(<Upload action="/upload" fileList={fileList} beforeRemove={beforeRemove} onChange={onChange} />);

        wrapper.instance().foundation.handleRemove(fileList[0]);
        wrapper.setProps({ fileList: [...fileList, createItem('c')] });
        resolvers.a(true);
        await sleep(0);

        expect(uids(onChange.lastCall.args[0].fileList)).toEqual(['b', 'c']);
        wrapper.unmount();
    });
});
