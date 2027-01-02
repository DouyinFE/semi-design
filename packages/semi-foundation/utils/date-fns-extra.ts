import {
    toDate,
    format as dateFnsFormat,
    utcToZonedTime as dateFnsUtcToZonedTime,
    zonedTimeToUtc as dateFnsZonedTimeToUtc,
    OptionsWithTZ
} from 'date-fns-tz';
import { format as dateFnsWallFormat, isValid as isValidFnsDate, Locale, parse as dateFnsParse } from 'date-fns';
import { enUS } from 'date-fns/locale';

/**
 * Need to be IANA logo without daylight saving time
 */
export const IANAOffsetMap = [
    [-11, ['Pacific/Midway']],
    [-10, ['Pacific/Honolulu']],
    [-9.5, ['Pacific/Marquesas']],
    [-9, ['Pacific/Gambier']],
    [-8, ['Pacific/Pitcairn']],
    [-7, ['America/Phoenix']],
    [-6, ['America/Tegucigalpa']],
    [-5, ['America/Bogota']],
    [-4, ['America/Puerto_Rico']],
    [-3.5, ['America/St_Johns']], // No alternative daylight saving time zone
    [-3, ['America/Montevideo']],
    [-2, ['Atlantic/South_Georgia']],
    [-1, ['Atlantic/Cape_Verde']],
    [0, ['Africa/Accra']],
    [1, ['Africa/Bangui']],
    [2, ['Africa/Cairo']],
    [3, ['Asia/Bahrain', 'Indian/Antananarivo']],
    [3.5, ['Asia/Tehran']], // No alternative daylight saving time zone
    [4, ['Asia/Dubai', 'Asia/Muscat']],
    [4.5, ['Asia/Kabul']],
    [5, ['Asia/Samarkand', 'Asia/Karachi']],
    [5.5, ['Asia/Kolkata']],
    [5.75, ['Asia/Kathmandu']],
    [6, ['Asia/Dhaka']],
    [6.5, ['Asia/Rangoon', 'Asia/Rangoon']],
    [7, ['Asia/Jakarta', 'Asia/Phnom_Penh', 'Asia/Bangkok']],
    [8, ['Asia/Shanghai', 'Asia/Singapore']],
    [8.75, ['Australia/Eucla']],
    [9, ['Asia/Tokyo', 'Asia/Seoul', 'Asia/Pyongyang']],
    [9.5, ['Australia/Darwin']],
    [10, ['Pacific/Guam']],
    [10.5, ['Australia/Adelaide']], // No alternative daylight saving time zone
    [11, ['Pacific/Guadalcanal']],
    [12, ['Pacific/Funafuti']],
    [13, ['Pacific/Enderbury']],
    [13.75, ['Pacific/Chatham']], // No alternative daylight saving time zone
    [14, ['Pacific/Kiritimati']],
];

/**
 * Etc/GMT* no DST
 * @see https://data.iana.org/time-zones/tzdb/etcetera
 */
const IANAEtcGMTOffsetMap = {
    '0': 'Etc/GMT',
    '1': 'Etc/GMT-1',
    '2': 'Etc/GMT-2',
    '3': 'Etc/GMT-3',
    '4': 'Etc/GMT-4',
    '5': 'Etc/GMT-5',
    '6': 'Etc/GMT-6',
    '7': 'Etc/GMT-7',
    '8': 'Etc/GMT-8',
    '9': 'Etc/GMT-9',
    '10': 'Etc/GMT-10',
    '11': 'Etc/GMT-11',
    '12': 'Etc/GMT-12',
    '13': 'Etc/GMT-13',
    '14': 'Etc/GMT-14',
    '-1': 'Etc/GMT+1',
    '-2': 'Etc/GMT+2',
    '-3': 'Etc/GMT+3',
    '-4': 'Etc/GMT+4',
    '-5': 'Etc/GMT+5',
    '-6': 'Etc/GMT+6',
    '-7': 'Etc/GMT+7',
    '-8': 'Etc/GMT+8',
    '-9': 'Etc/GMT+9',
    '-10': 'Etc/GMT+10',
    '-11': 'Etc/GMT+11',
    '-12': 'Etc/GMT+12',
};

const GMTStringReg = /([\-\+]{1})(\d{2})\:(\d{2})/;

/**
 *
 * @param {string|number} tz
 * @returns {number|undefined}
 */
export const toIANA = (tz: string | number) => {
    let matches = null;
    if (typeof tz === 'string') {
        matches = tz.match(GMTStringReg);
        if (!matches) {
            return tz;
        }

        const symbol = parseInt(matches[1] + 1, 10); // => -1 or 1
        const hourOffset = parseInt(matches[2], 10);
        const minuteOffset = parseInt(matches[3], 10);
        tz = symbol * (hourOffset + minuteOffset / 60);
    }

    if (typeof tz === 'number') {
        // if tz can be transformed to a Etc/GMT* and browser supports it
        if (tz in IANAEtcGMTOffsetMap) {
            const etcGMTtimeZone = IANAEtcGMTOffsetMap[tz];
            if (isValidTimezoneIANAString(etcGMTtimeZone)) {
                return etcGMTtimeZone;
            }
        }
        const found = IANAOffsetMap.find(item => item[0] === tz);
        return found && found[1][0];
    }
};

const validIANATimezoneCache = {};
/**
 * @see https://github.com/marnusw/date-fns-tz/blob/a92e0ad017d101a0c50e39a63ef5d322b4d849f6/src/_lib/tzParseTimezone/index.js#L137
 */
export function isValidTimezoneIANAString(timeZoneString: string) {
    if (validIANATimezoneCache[timeZoneString]) return true;
    try {
        new Intl.DateTimeFormat(undefined, { timeZone: timeZoneString });
        validIANATimezoneCache[timeZoneString] = true;
        return true;
    } catch (error) {
        return false;
    }
}

/**
 *
 * @param {string | number | Date} date
 * @param {string} formatToken
 * @param {object} [options]
 * @param {string} [options.timeZone]
 * @returns {Date}
 */
/* istanbul ignore next */
const parse = (date: string | number | Date, formatToken: string, options?: any) => {
    if (typeof date === 'string') {
        date = dateFnsParse(date, formatToken, new Date(), options);
    }
    if (options && options.timeZone != null && options.timeZone !== '') {
        const timeZone = toIANA(options.timeZone);
        options = { ...options, timeZone };
    }

    return toDate(date, options);
};

export interface WallDateParts {
    year: number;
    monthIndex: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
    millisecond: number
}

// Tracks wall-clock fields for zoned Dates when the host timezone's DST spring-forward gap prevents a plain
// local Date from representing the target timezone's valid wall time (e.g. 02:30 Tokyo on a New York host).
const zonedWallDates = new WeakMap<Date, Date>();
const zoneFormatterCache = new Map<string, Intl.DateTimeFormat>();

const getZoneFormatter = (zone: string) => {
    let formatter = zoneFormatterCache.get(zone);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat('en-US', {
            timeZone: zone,
            hour12: false,
            era: 'short',
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', second: '2-digit',
        });
        zoneFormatterCache.set(zone, formatter);
    }
    return formatter;
};

const getZonedPartsAtTimestamp = (timestamp: number, zone: string): WallDateParts => {
    const formatted = getZoneFormatter(zone).format(new Date(timestamp));
    const [month, day, year, hour, minute, second] = formatted.match(/\d+/g).map(Number);
    return {
        year: formatted.includes('BC') ? 1 - year : year,
        monthIndex: month - 1,
        day,
        hour: hour % 24,
        minute,
        second,
        millisecond: 0,
    };
};

export const createZonedDate = (
    year: number,
    monthIndex: number,
    day: number,
    hour = 0,
    minute = 0,
    second = 0,
    millisecond = 0
): Date => {
    const local = new Date(0);
    local.setFullYear(year, monthIndex, day);
    local.setHours(hour, minute, second, millisecond);
    if (
        local.getFullYear() !== year ||
        local.getMonth() !== monthIndex ||
        local.getDate() !== day ||
        local.getHours() !== hour ||
        local.getMinutes() !== minute ||
        local.getSeconds() !== second ||
        local.getMilliseconds() !== millisecond
    ) {
        const wallUtc = new Date(0);
        wallUtc.setUTCFullYear(year, monthIndex, day);
        wallUtc.setUTCHours(hour, minute, second, millisecond);
        zonedWallDates.set(local, wallUtc);
    }
    return local;
};

export const hasZonedWallDate = (date: unknown): date is Date => date instanceof Date && zonedWallDates.has(date);

export const getWallDateParts = (date: Date): WallDateParts => {
    const wallUtc = zonedWallDates.get(date);
    if (wallUtc) {
        return {
            year: wallUtc.getUTCFullYear(),
            monthIndex: wallUtc.getUTCMonth(),
            day: wallUtc.getUTCDate(),
            hour: wallUtc.getUTCHours(),
            minute: wallUtc.getUTCMinutes(),
            second: wallUtc.getUTCSeconds(),
            millisecond: wallUtc.getUTCMilliseconds(),
        };
    }
    return {
        year: date.getFullYear(),
        monthIndex: date.getMonth(),
        day: date.getDate(),
        hour: date.getHours(),
        minute: date.getMinutes(),
        second: date.getSeconds(),
        millisecond: date.getMilliseconds(),
    };
};

export const getWallTimeMs = (date: Date): number => {
    const wallUtc = zonedWallDates.get(date);
    if (wallUtc) {
        return wallUtc.getTime();
    }
    const wallUtcLocal = new Date(0);
    wallUtcLocal.setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate());
    wallUtcLocal.setUTCHours(date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds());
    return wallUtcLocal.getTime();
};

export const toHostSafeTimeDate = (date: Date): Date => {
    if (!isValidFnsDate(date)) {
        return date;
    }
    const w = getWallDateParts(date);
    return new Date(2000, 0, 1, w.hour, w.minute, w.second, w.millisecond);
};

export const areZonedDatesEqual = (a: unknown, b: unknown): boolean => {
    if (a === b) {
        return true;
    }
    if (Array.isArray(a) && Array.isArray(b)) {
        return a.length === b.length && a.every((item, idx) => areZonedDatesEqual(item, b[idx]));
    }
    if (a instanceof Date && b instanceof Date) {
        if (zonedWallDates.has(a) || zonedWallDates.has(b)) {
            return getWallTimeMs(a) === getWallTimeMs(b);
        }
        return a.getTime() === b.getTime();
    }
    return false;
};

const formattingTokensRegExp = /[yYQqMLwIdDecihHKkms]o|(\w)\1*|''|'(''|[^'])+('|$)|./g;
const longFormattingTokensRegExp = /P+p+|P+|p+|''|'(''|[^'])+('|$)|./g;
const timeTokenLetters = new Set(['a', 'b', 'B', 'h', 'H', 'K', 'k', 'm', 's', 'S']);
const dateTokenLetters = new Set(['G', 'y', 'Y', 'R', 'u', 'Q', 'q', 'M', 'L', 'w', 'I', 'd', 'D', 'E', 'e', 'c', 'i']);
const widthMap: Record<number, 'short' | 'medium' | 'long' | 'full'> = {
    1: 'short',
    2: 'medium',
    3: 'long',
    4: 'full',
};

const expandLongFormatTokens = (formatToken: string, locale?: Locale): string => {
    const formatLong = (locale || enUS).formatLong;
    if (!formatLong) {
        return formatToken;
    }
    return formatToken
        .replace(longFormattingTokensRegExp, substring => {
            const first = substring[0];
            if (first === "'" || (first !== 'P' && first !== 'p')) {
                return substring;
            }
            if (substring.includes('p') && substring.includes('P')) {
                const pIdx = substring.indexOf('p');
                const dateWidth = widthMap[Math.min(pIdx, 4)] || 'full';
                const timeWidth = widthMap[Math.min(substring.length - pIdx, 4)] || 'full';
                return formatLong.dateTime({ width: dateWidth })
                    .replace('{{date}}', formatLong.date({ width: dateWidth }))
                    .replace('{{time}}', formatLong.time({ width: timeWidth }));
            }
            const width = widthMap[Math.min(substring.length, 4)] || 'full';
            return first === 'P' ? formatLong.date({ width }) : formatLong.time({ width });
        });
};

export const formatZonedDate = (date: Date, formatToken: string, options?: { locale?: Locale }): string => {
    const wallUtc = date instanceof Date ? zonedWallDates.get(date) : undefined;
    if (!wallUtc || !isValidFnsDate(date)) {
        return dateFnsWallFormat(date, formatToken, options);
    }
    const dateProxy = new Date(0);
    dateProxy.setFullYear(wallUtc.getUTCFullYear(), wallUtc.getUTCMonth(), wallUtc.getUTCDate());
    dateProxy.setHours(12, 0, 0, 0);
    const timeProxy = new Date(2000, 0, 1, wallUtc.getUTCHours(), wallUtc.getUTCMinutes(), wallUtc.getUTCSeconds(), wallUtc.getUTCMilliseconds());
    const expanded = expandLongFormatTokens(formatToken, options?.locale);
    const tokens = expanded.match(formattingTokensRegExp) || [];
    return tokens
        .map(token => {
            if (token === "''") {
                return "'";
            }
            const first = token[0];
            if (first === "'") {
                return token.replace(/^'([^]*?)'?$/, '$1').replace(/''/g, "'");
            }
            if (timeTokenLetters.has(first)) {
                return dateFnsWallFormat(timeProxy, token, options);
            }
            if (dateTokenLetters.has(first)) {
                return dateFnsWallFormat(dateProxy, token, options);
            }
            if (/[a-zA-Z]/.test(first)) {
                return dateFnsWallFormat(date, token, options);
            }
            return token;
        })
        .join('');
};

const hasExplicitTimezoneOrEpochToken = (formatToken: string): boolean => {
    const stripped = formatToken.replace(/''|'(''|[^'])+('|$)/g, '');
    return /[xXtT]/.test(stripped);
};

export const parseZonedWallDate = (
    value: string,
    formatToken?: string,
    baseDate?: Date,
    locale?: Locale
): Date | null => {
    if (!value || !formatToken || hasExplicitTimezoneOrEpochToken(formatToken)) {
        return null;
    }
    const expanded = expandLongFormatTokens(formatToken, locale);
    if (hasExplicitTimezoneOrEpochToken(expanded)) {
        return null;
    }
    const refParts = getWallDateParts(baseDate || new Date());
    const safeRefDate = new Date(0);
    safeRefDate.setFullYear(refParts.year, refParts.monthIndex, refParts.day);
    safeRefDate.setHours(refParts.hour, refParts.minute, refParts.second, refParts.millisecond);
    // Append `' Z'` + `' X'` so date-fns skips DateToSystemTimezoneSetter and leaves parsed wall fields in UTC.
    let parsed: Date;
    try {
        parsed = dateFnsParse(`${value} Z`, `${expanded} X`, safeRefDate, { locale });
    } catch {
        return null;
    }
    if (!isValidFnsDate(parsed) || String(parsed.getUTCFullYear()).length > 4) {
        return null;
    }
    return createZonedDate(
        parsed.getUTCFullYear(),
        parsed.getUTCMonth(),
        parsed.getUTCDate(),
        parsed.getUTCHours(),
        parsed.getUTCMinutes(),
        parsed.getUTCSeconds(),
        parsed.getUTCMilliseconds()
    );
};

/* istanbul ignore next */
const format = (date: number | Date, formatToken: string, options?: any) => {
    if (options && options.timeZone != null && options.timeZone !== '') {
        const timeZone = toIANA(options.timeZone);
        options = { ...options, timeZone };

        const zoned = utcToZonedTime(date, timeZone, options);
        return formatZonedDate(zoned, formatToken, options);
    }

    return dateFnsFormat(date, formatToken, options);
};

/**
 * Returns a Date which will format as the local time of any time zone from a specific UTC time
 * 
 * @example
 * ```javascript
 * import { utcToZonedTime } from 'date-fns-tz'
 * const { isoDate, timeZone } = fetchInitialValues() // 2014-06-25T10:00:00.000Z, America/New_York
 * const date = utcToZonedTime(isoDate, timeZone) // In June 10am UTC is 6am in New York (-04:00)
 * renderDatePicker(date) // 2014-06-25 06:00:00 (in the system time zone)
 * renderTimeZoneSelect(timeZone) // America/New_York
 * ```
 * 
 * @see https://github.com/marnusw/date-fns-tz#utctozonedtime
 */
const utcToZonedTime = (date: string | number | Date, timeZone: string | number, options?: OptionsWithTZ) => {
    const zone = toIANA(timeZone);
    if (typeof zone !== 'string' || !isValidTimezoneIANAString(zone)) {
        return dateFnsUtcToZonedTime(date, zone, options);
    }
    const parsed = toDate(date, options);
    if (isNaN(parsed.getTime())) {
        return parsed;
    }
    const parts = getZonedPartsAtTimestamp(parsed.getTime(), zone);
    return createZonedDate(
        parts.year,
        parts.monthIndex,
        parts.day,
        parts.hour,
        parts.minute,
        parts.second,
        parsed.getMilliseconds()
    );
};

/**
 * Given a date and any time zone, returns a Date with the equivalent UTC time
 * 
 * @example
 * ```
 * import { zonedTimeToUtc } from 'date-fns-tz'
 * const date = getDatePickerValue() // e.g. 2014-06-25 10:00:00 (picked in any time zone)
 * const timeZone = getTimeZoneValue() // e.g. America/Los_Angeles
 * const utcDate = zonedTimeToUtc(date, timeZone) // In June 10am in Los Angeles is 5pm UTC
 * postToServer(utcDate.toISOString(), timeZone) // post 2014-06-25T17:00:00.000Z, America/Los_Angeles
 * ```
 * 
 * @see https://github.com/marnusw/date-fns-tz#zonedtimetoutc
 */
const zonedTimeToUtc = (date: string | number | Date, timeZone: string | number, options?: OptionsWithTZ) => {
    const zone = toIANA(timeZone);
    if (!(date instanceof Date) || typeof zone !== 'string' || !isValidTimezoneIANAString(zone)) {
        return dateFnsZonedTimeToUtc(date, zone, options);
    }
    const parsed = toDate(date, options);
    if (isNaN(parsed.getTime())) {
        return parsed;
    }
    // Recovering a host-local gap input requires retaining wall-clock fields before constructing Date.
    const wallParts = getWallDateParts(date);
    const wallDate = new Date(0);
    wallDate.setUTCFullYear(wallParts.year, wallParts.monthIndex, wallParts.day);
    wallDate.setUTCHours(wallParts.hour, wallParts.minute, wallParts.second, wallParts.millisecond);
    const wallTime = wallDate.getTime();
    const offsetAt = (timestamp: number) => {
        const parts = getZonedPartsAtTimestamp(timestamp, zone);
        const zoned = new Date(0);
        zoned.setUTCFullYear(parts.year, parts.monthIndex, parts.day);
        zoned.setUTCHours(parts.hour, parts.minute, parts.second, 0);
        return zoned.getTime() - Math.floor(timestamp / 1000) * 1000;
    };
    // Resolve offsets from UTC instants so DST choices do not depend on the host timezone. The rule matches
    // Temporal's "compatible" disambiguation: a repeated wall time maps to the earlier instant, and a skipped
    // wall time keeps the offset in effect before the transition, which moves it forward.
    // shortcut: assumes at most one offset change within a day of the wall time, upgrade if a zone ever has two.
    const DAY = 24 * 60 * 60 * 1000;
    const offsetBefore = offsetAt(wallTime - DAY);
    const offsetAfter = offsetAt(wallTime + DAY);
    const candidates = [wallTime - offsetBefore, wallTime - offsetAfter].filter(instant => offsetAt(instant) === wallTime - instant);
    return new Date(candidates.length ? Math.min(...candidates) : wallTime - offsetBefore);
};

/**
 * return current system hour offset based on utc:
 *
 * ```
 * 8 => "GMT+08:00"
 * -9.5 => "GMT-09:30"
 * -8 => "GMT-08:00"
 * ```
 */
const getCurrentTimeZone = () => new Date().getTimezoneOffset() / 60;

export { format, parse, utcToZonedTime, zonedTimeToUtc, getCurrentTimeZone };
