import React from 'react';
import { mount } from 'enzyme';
import DatePicker from '../../datePicker';
import Calendar from '../../calendar';
import LocaleProvider from '../localeProvider';
import { BASE_CLASS_PREFIX } from '../../../semi-foundation/base/constants';
import en_US from '../source/en_US';
import pt_BR from '../source/pt_BR';

function keyPaths(value, path = '') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return [path];
    }
    return (
        Object.keys(value)
            // date-fns locales are third-party data
            .filter(key => key !== 'dateFnsLocale')
            .flatMap(key => keyPaths(value[key], path ? `${path}.${key}` : key))
    );
}

describe('pt_BR locale', () => {
    let wrapper;
    afterEach(() => {
        wrapper?.unmount();
        wrapper = null;
    });

    it('has every key of en_US', () => {
        const ptKeys = new Set(keyPaths(pt_BR));
        expect(keyPaths(en_US).filter(key => !ptKeys.has(key))).toEqual([]);
    });

    it('shows the DatePicker month header and weekdays in Brazilian Portuguese', () => {
        wrapper = mount(
            <LocaleProvider locale={pt_BR}>
                <DatePicker open motion={false} defaultValue={new Date(2026, 11, 22)} />
            </LocaleProvider>
        );
        const header = document.querySelector(`.${BASE_CLASS_PREFIX}-datepicker-navigation-month`);
        expect(header.textContent).toBe('Dez 2026');
        const weekdays = [...document.querySelectorAll(`.${BASE_CLASS_PREFIX}-datepicker-weekday-item`)].map(
            item => item.textContent
        );
        expect(weekdays).toEqual(['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']);
    });

    it('shows the Calendar hour labels in Brazilian Portuguese', () => {
        wrapper = mount(
            <LocaleProvider locale={pt_BR}>
                <Calendar mode="day" displayValue={new Date(2026, 11, 22)} showCurrTime={false} />
            </LocaleProvider>
        );
        const hours = wrapper.find(`.${BASE_CLASS_PREFIX}-calendar-time-item`).map(item => item.text());
        expect(hours.slice(1, 3)).toEqual(['1 AM', '2 AM']);
        expect(hours.slice(12, 14)).toEqual(['12 PM', '1 PM']);
        expect(wrapper.find(`.${BASE_CLASS_PREFIX}-calendar-all-day`).text()).toContain('Dia inteiro');
    });
});
