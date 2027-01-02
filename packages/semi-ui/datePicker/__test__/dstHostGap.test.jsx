import React from 'react';
import { mount } from 'enzyme';
import { spy } from 'sinon';
import { enUS } from 'date-fns/locale';
import DatePicker from '../index';

describe('DatePicker handles target wall times that fall in a host DST gap', () => {
    it('displays controlled value in Asia/Tokyo when wall time is skipped in host timezone', () => {
        // 2026-03-07T17:30:00.000Z is 2026-03-08 02:30 in Asia/Tokyo,
        // while 2026-03-08 02:30 is skipped in America/New_York.
        const value = new Date('2026-03-07T17:30:00.000Z');
        const wrapper = mount(
            <DatePicker
                type="dateTime"
                timeZone="Asia/Tokyo"
                format="yyyy-MM-dd HH:mm"
                motion={false}
                value={value}
            />
        );
        const input = () => wrapper.find('input').getDOMNode().value;
        try {
            expect(input()).toBe('2026-03-08 02:30');
            wrapper.setProps({ timeZone: 'UTC' });
            expect(input()).toBe('2026-03-07 17:30');
            wrapper.setProps({ timeZone: 'Asia/Tokyo' });
            expect(input()).toBe('2026-03-08 02:30');
        } finally {
            wrapper.unmount();
        }
    });

    it('accepts typed input for a target time skipped in host timezone and emits onChange', () => {
        const onChange = spy();
        const wrapper = mount(
            <DatePicker
                type="dateTime"
                timeZone="Asia/Tokyo"
                format="yyyy-MM-dd HH:mm"
                motion={false}
                onChange={onChange}
            />
        );
        const inputNode = () => wrapper.find('input');
        try {
            inputNode().simulate('focus');
            inputNode().simulate('change', { target: { value: '2026-03-08 02:30' } });
            expect(onChange.calledOnce).toBe(true);
            const [emittedDate, emittedStr] = onChange.firstCall.args;
            expect(emittedDate.toISOString()).toBe('2026-03-07T17:30:00.000Z');
            expect(typeof emittedStr).toBe('string');

            // Simulate clicking outside to close the panel and reset transient inputValue
            document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
            wrapper.update();
            expect(inputNode().getDOMNode().value).toBe('2026-03-08 02:30');
        } finally {
            wrapper.unmount();
        }
    });

    it('distinguishes 02:30 from 03:30 when editing in Asia/Tokyo under America/New_York host', () => {
        const onChange = spy();
        const wrapper = mount(
            <DatePicker
                type="dateTime"
                timeZone="Asia/Tokyo"
                format="yyyy-MM-dd HH:mm"
                motion={false}
                defaultValue={new Date('2026-03-07T18:30:00.000Z')}
                onChange={onChange}
            />
        );
        const inputNode = () => wrapper.find('input');
        try {
            expect(inputNode().getDOMNode().value).toBe('2026-03-08 03:30');
            inputNode().simulate('focus');
            inputNode().simulate('change', { target: { value: '2026-03-08 02:30' } });
            expect(onChange.calledOnce).toBe(true);
            expect(onChange.firstCall.args[0].toISOString()).toBe('2026-03-07T17:30:00.000Z');
            expect(inputNode().getDOMNode().value).toBe('2026-03-08 02:30');
        } finally {
            wrapper.unmount();
        }
    });

    it('supports weekday and 12-hour format tokens during host DST gaps', () => {
        const onChange = spy();
        const wrapper = mount(
            <DatePicker
                type="dateTime"
                timeZone="Asia/Tokyo"
                format="yyyy-MM-dd EEEE hh:mm a"
                dateFnsLocale={enUS}
                motion={false}
                value={new Date('2026-03-07T17:30:00.000Z')}
                onChange={onChange}
            />
        );
        try {
            expect(wrapper.find('input').getDOMNode().value).toBe('2026-03-08 Sunday 02:30 AM');
        } finally {
            wrapper.unmount();
        }
    });

    it('preserves range ordering and values in dateTimeRange across host DST gap', () => {
        const onChange = spy();
        const wrapper = mount(
            <DatePicker
                type="dateTimeRange"
                timeZone="Asia/Tokyo"
                format="yyyy-MM-dd HH:mm"
                motion={false}
                onChange={onChange}
            />
        );
        try {
            const startInput = wrapper.find('.semi-datepicker-range-input-wrapper-start input');
            const endInput = wrapper.find('.semi-datepicker-range-input-wrapper-end input');
            startInput.simulate('focus');
            startInput.simulate('change', { target: { value: '2026-03-08 02:30' } });
            endInput.simulate('focus');
            endInput.simulate('change', { target: { value: '2026-03-08 03:00' } });

            expect(onChange.calledOnce).toBe(true);
            const [dates] = onChange.firstCall.args;
            expect(dates.map(d => d.toISOString())).toEqual([
                '2026-03-07T17:30:00.000Z',
                '2026-03-07T18:00:00.000Z',
            ]);
            expect(wrapper.find('.semi-datepicker-range-input-wrapper-start input').getDOMNode().value).toBe('2026-03-08 02:30');
            expect(wrapper.find('.semi-datepicker-range-input-wrapper-end input').getDOMNode().value).toBe('2026-03-08 03:00');
        } finally {
            wrapper.unmount();
        }
    });

    it('allows selecting the host-skipped hour in the TimePicker panel', async () => {
        const onChange = spy();
        const wrapper = mount(
            <DatePicker
                type="dateTime"
                timeZone="Asia/Tokyo"
                format="yyyy-MM-dd HH:mm"
                defaultOpen={true}
                defaultValue={new Date('2026-03-07T16:30:00.000Z')}
                timePickerOpts={{ scrollItemProps: { cycled: false } }}
                motion={false}
                onChange={onChange}
            />
        );
        try {
            await new Promise(resolve => setTimeout(resolve, 20));
            wrapper.update();
            const switchTime = wrapper.find('.semi-datepicker-switch-time').first();
            switchTime.simulate('click');
            wrapper.update();
            const hourItem = wrapper.find('.semi-datepicker-time ul').first().find('li').filterWhere(node => node.text().startsWith('02')).first();
            hourItem.simulate('click');
            expect(onChange.calledOnce).toBe(true);
            expect(onChange.firstCall.args[0].toISOString()).toBe('2026-03-07T17:30:00.000Z');
            expect(wrapper.find('input').getDOMNode().value).toBe('2026-03-08 02:30');
        } finally {
            wrapper.unmount();
        }
    });
});
