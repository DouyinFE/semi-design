import az from '../source/az';

describe('az locale', () => {
    it('translates the Upload crop modal instead of falling back to Chinese', () => {
        expect(az.Upload.cropTitle).toBe('Şəkli kəs');
        expect(az.Upload.cropOk).toBe('Təsdiq et');
        expect(az.Upload.cropCancel).toBe('Ləğv et');
    });

    it('words the table summary without a number suffix', () => {
        expect(az.Table.pageText).toBe('Cəmi: ${total}, göstərilir: ${currentStart} - ${currentEnd}');
    });

    it('capitalises May like the other short month names', () => {
        expect(az.DatePicker.months[5]).toBe('May');
    });
});
