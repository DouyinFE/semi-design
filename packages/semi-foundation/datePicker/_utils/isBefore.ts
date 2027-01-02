import { isBefore as dateFnsIsBefore, parseISO } from 'date-fns';
import isString from '../../utils/isString';
import { getWallTimeMs, hasZonedWallDate } from '../../utils/date-fns-extra';

const NAIVE_WALL_ISO_RE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)?$/;

const toNaiveWallMs = (value: Date | string): number | null => {
    if (value instanceof Date) {
        return getWallTimeMs(value);
    }
    if (isString(value) && NAIVE_WALL_ISO_RE.test(value)) {
        const normalized = value.includes('T') || value.includes(' ')
            ? `${value.replace(' ', 'T')}Z`
            : `${value}T00:00:00Z`;
        const parsed = parseISO(normalized);
        return Number.isNaN(parsed.getTime()) ? null : parsed.getTime();
    }
    return null;
};

export default function isBefore(date: Date | string, dateToCompare: Date | string) {
    if (hasZonedWallDate(date) || hasZonedWallDate(dateToCompare) || (isString(date) && isString(dateToCompare))) {
        const msOne = toNaiveWallMs(date);
        const msTwo = toNaiveWallMs(dateToCompare);
        if (msOne !== null && msTwo !== null) {
            return msOne < msTwo;
        }
    }
    const dayOne = isString(date) ? parseISO(date) : date;
    const dayTwo = isString(dateToCompare) ? parseISO(dateToCompare) : dateToCompare;
    return dateFnsIsBefore(dayOne, dayTwo);
}