import React from 'react';
import { mount } from 'enzyme';
import { Upload } from '../../index';

describe('Upload insert with transformFile', () => {
    const createFile = (name, size = 1024) => new File([new ArrayBuffer(size)], name, { type: 'image/png' });
    const rename = file => new File([file], `new-${file.name}`, { type: file.type });

    it('gives every transformed file its own uid and updates each one', () => {
        const requests = [];
        const wrapper = mount(<Upload action="/upload" transformFile={rename} customRequest={option => requests.push(option)} />);
        wrapper.instance().insert([createFile('a.png'), createFile('b.png')], 0);

        const items = wrapper.state('fileList');
        expect(items.map(item => item.name)).toEqual(['new-a.png', 'new-b.png']);
        expect(items.every(item => Boolean(item.uid))).toBe(true);
        expect(items[0].uid).not.toBe(items[1].uid);

        requests[1].onSuccess({});
        expect(wrapper.state('fileList').map(item => item.status)).toEqual(['uploading', 'success']);
        wrapper.unmount();
    });

    it('checks the size of the transformed file', () => {
        const customRequest = sinon.spy();
        const onSizeError = sinon.spy();
        const compress = file => createFile(file.name, 1024);
        const wrapper = mount(
            <Upload action="/upload" maxSize={2} transformFile={compress} customRequest={customRequest} onSizeError={onSizeError} />
        );
        wrapper.instance().insert([createFile('big.png', 10 * 1024)], 0);

        expect(onSizeError.called).toBe(false);
        expect(customRequest.calledOnce).toBe(true);
        wrapper.unmount();
    });
});
