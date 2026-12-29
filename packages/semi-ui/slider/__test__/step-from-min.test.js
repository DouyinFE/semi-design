import SliderFoundation from '@douyinfe/semi-foundation/slider/foundation';

// A 100px horizontal track starting at x = 0, so pointer x maps linearly from min to max
function createFoundation({ min, max, step, currentValue }) {
    return new SliderFoundation({
        getStates: () => ({ min, max, currentValue }),
        getState: () => currentValue,
        getProps: () => ({ range: false, vertical: false, verticalReverse: false, step }),
        getProp: key => (key === 'step' ? step : undefined),
        getContext: () => 'ltr',
        getSliderLengths: () => ({ sliderX: 0, sliderY: 0, sliderWidth: 100, sliderHeight: 20 }),
    });
}

describe('Slider steps counted from min', () => {
    it('lands on min + n * step when min is not a multiple of step', () => {
        const foundation = createFoundation({ min: 0.5, max: 10.5, step: 1, currentValue: 0.5 });
        expect(foundation.calculateOutputValue(50, true)).toBe(5.5);
        expect(foundation.calculateOutputValue(32, true)).toBe(3.5);
        expect(foundation.calculateOutputValue(100, true)).toBe(10.5);
    });

    it('keeps the decimals of min for a whole-number step', () => {
        const foundation = createFoundation({ min: 0.5, max: 10.5, step: 2, currentValue: 0.5 });
        expect(foundation.calculateOutputValue(40, true)).toBe(4.5);
        expect(foundation.calculateOutputValue(61, true)).toBe(6.5);
    });

    it('keeps the decimals of a negative min', () => {
        const foundation = createFoundation({ min: -0.5, max: 9.5, step: 1, currentValue: -0.5 });
        expect(foundation.calculateOutputValue(30, true)).toBe(2.5);
    });

    it('does not report a value past max when the range is not a multiple of step', () => {
        const foundation = createFoundation({ min: 0, max: 10, step: 4, currentValue: 0 });
        expect(foundation.calculateOutputValue(100, true)).toBe(10);
        expect(foundation.calculateOutputValue(90, true)).toBe(8);
    });

    it('keeps whole-number and decimal steps from 0 unchanged', () => {
        expect(createFoundation({ min: 0, max: 100, step: 1, currentValue: 0 }).calculateOutputValue(42.4, true)).toBe(42);
        expect(createFoundation({ min: 0, max: 100, step: 5, currentValue: 0 }).calculateOutputValue(13, true)).toBe(15);
        expect(createFoundation({ min: 0, max: 1, step: 0.1, currentValue: 0 }).calculateOutputValue(30, true)).toBe(0.3);
    });
});
