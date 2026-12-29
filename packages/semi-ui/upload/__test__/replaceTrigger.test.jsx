import React from 'react';
import { mount } from 'enzyme';
import { Upload } from '../../index';

describe('Upload replace follows uploadTrigger', () => {
    const createFile = name => new File(['x'], name, { type: 'image/png' });

    function replaceFirst(props) {
        const customRequest = sinon.spy();
        const wrapper = mount(
            <Upload
                action="/upload"
                showReplace
                customRequest={customRequest}
                defaultFileList={[{ uid: '1', name: 'old.png', status: 'success', size: '1KB' }]}
                {...props}
            />
        );
        wrapper.setState({ replaceIdx: 0 });
        wrapper.instance().foundation.handleReplaceChange([createFile('new.png')]);
        return { wrapper, customRequest };
    }

    it('waits for a manual upload when uploadTrigger is custom', () => {
        const { wrapper, customRequest } = replaceFirst({ uploadTrigger: 'custom' });
        const [item] = wrapper.state('fileList');
        expect(item.name).toBe('new.png');
        expect(item.status).toBe('wait');
        expect(customRequest.called).toBe(false);

        wrapper.instance().upload();
        expect(customRequest.calledOnce).toBe(true);
        expect(customRequest.firstCall.args[0].file.uid).toBe(item.uid);
        wrapper.unmount();
    });

    it('still uploads at once when uploadTrigger is auto', () => {
        const { wrapper, customRequest } = replaceFirst({});
        expect(customRequest.calledOnce).toBe(true);
        wrapper.unmount();
    });
});
