import BaseFoundation, { DefaultAdapter } from '../base/foundation';
import keyCode from '../utils/keyCode';
import { numbers } from './constants';
import { toNumber, toString, get, isString } from 'lodash';
import { minus as numberMinus, plus as numberPlus } from '../utils/number';

export interface InputNumberAdapter extends DefaultAdapter {
    setValue: (value: number | string, cb?: (...args: any[]) => void) => void;
    setNumber: (number: number | null, cb?: (...args: any[]) => void) => void;
    setFocusing: (focusing: boolean, cb?: (...args: any[]) => void) => void;
    setHovering: (hovering: boolean) => void;
    notifyChange: (value: string | number, e?: any) => void;
    notifyNumberChange: (value: number, e?: any) => void;
    notifyBlur: (e: any) => void;
    notifyFocus: (e: any) => void;
    notifyUpClick: (value: string, e: any) => void;
    notifyDownClick: (value: string, e: any) => void;
    notifyKeyDown: (e: any) => void;
    registerGlobalEvent: (eventName: string, handler: (...args: any[]) => void) => void;
    unregisterGlobalEvent: (eventName: string) => void;
    recordCursorPosition: () => void;
    restoreByAfter: (str?: string) => boolean;
    restoreCursor: (str?: string) => boolean;
    fixCaret: (start: number, end: number) => void;
    setClickUpOrDown: (clicked: boolean) => void;
    updateStates: (states: BaseInputNumberState, callback?: () => void) => void;
    getInputCharacter: (index: number) => string
}

export interface BaseInputNumberState {
    value?: number | string;
    number?: number | null;
    focusing?: boolean;
    hovering?: boolean
}

class InputNumberFoundation extends BaseFoundation<InputNumberAdapter> {
    _intervalHasRegistered: boolean;
    _interval: any;
    _timerHasRegistered: boolean;
    _timer: any;
    _decimalPointSymbol: string = undefined;
    _currencySymbol: string = '';

    init() {
        if (this._isCurrency()) {
            this._setCurrencySymbol();
        }
        this._setInitValue();
    }

    destroy() {
        this._unregisterInterval();
        this._unregisterTimer();
        this._adapter.unregisterGlobalEvent('mouseup');
    }

    isControlled() {
        return this._isControlledComponent('value');
    }

    _isCurrency() {
        const { currency } = this.getProps();
        return currency === true || (typeof currency === 'string' && currency.trim() !== '');
    }

    _getFinalCurrency() {
        const { currency } = this.getProps();
        return currency === true ? this.getProp('defaultCurrency') : currency;
    }

    _commitNumberState(
        parsedNum: number | null | undefined,
        formattedValue: string,
        event: any,
        options?: {
            notifyValue?: string | number;
            updateCb?: any;
            directNotifyNumber?: boolean;
            keepFocus?: boolean
        }
    ) {
        const isControlled = this.isControlled();
        // Snapshot previous number before uncontrolled setState so unbatched callers still diff accurately.
        const prevNumber = this.getState('number');
        if (!isControlled) {
            if (parsedNum !== undefined) {
                this._adapter.setNumber(parsedNum);
            }
            this._adapter.setValue(formattedValue, options?.updateCb);
        }
        if (options?.keepFocus) {
            this._adapter.setFocusing(true, () => {
                this._adapter.setClickUpOrDown(true);
            });
        }
        if (options?.directNotifyNumber && typeof parsedNum === 'number') {
            this._adapter.notifyChange(parsedNum, event);
            this.notifyNumberChange(parsedNum, event, prevNumber);
        } else {
            this.notifyChange(options?.notifyValue ?? formattedValue, event, prevNumber);
        }
    }

    commitValue(rawInput: string | number | null | undefined, createEvent?: (value: string) => any): boolean {
        if (rawInput === null || rawInput === undefined || rawInput === '') {
            if (this.getState('focusing')) {
                this._adapter.setFocusing(false);
            }
            const event = createEvent ? createEvent('') : null;
            this._commitNumberState(null, '', event, { notifyValue: '' });
            return true;
        }
        const rawValue = typeof rawInput === 'number' ? rawInput : String(rawInput);
        const parsedNum = this.doParse(rawValue, false, true, true);
        if (typeof parsedNum !== 'number' || !Number.isFinite(parsedNum)) {
            return false;
        }
        if (this.getState('focusing')) {
            this._adapter.setFocusing(false);
        }
        const formattedValue = this.doFormat(parsedNum, true, true);
        const event = createEvent ? createEvent(formattedValue) : null;
        // Notify directly with parsedNum so custom parsers are not invoked a second time.
        this._commitNumberState(parsedNum, formattedValue, event, { directNotifyNumber: true });
        return true;
    }

    _doInput(v = '', event: any = null, updateCb: any = null) {
        let notifyVal: string | number = v;
        let number: string | number = v;
        let isValidNumber = true;

        if (typeof v !== 'number') {
            number = this.doParse(v, false);
            isValidNumber = !isNaN(number as unknown as number);
        }

        if (isValidNumber) {
            notifyVal = number;
        }

        this._commitNumberState(
            isValidNumber ? (number as unknown as number) : undefined,
            v,
            event,
            {
                notifyValue: notifyVal,
                updateCb,
                keepFocus: Boolean(this.getProp('keepFocus')),
            }
        );
    }

    _registerInterval(cb?: (...args: any) => void) {
        const pressInterval = this.getProp('pressInterval') || numbers.DEFAULT_PRESS_INTERVAL;
        this._intervalHasRegistered = true;
        this._interval = setInterval(() => {
            if (typeof cb === 'function' && this._intervalHasRegistered) {
                cb();
            }
        }, pressInterval);
    }

    _unregisterInterval() {
        if (this._interval) {
            this._intervalHasRegistered = false;
            clearInterval(this._interval);
            this._interval = null;
        }
    }

    _registerTimer(cb: (...args: any[]) => void) {
        const pressTimeout = this.getProp('pressTimeout') || numbers.DEFAULT_PRESS_TIMEOUT;
        this._timerHasRegistered = true;
        this._timer = setTimeout(() => {
            if (this._timerHasRegistered && typeof cb === 'function') {
                cb();
            }
        }, pressTimeout);
    }

    _unregisterTimer() {
        if (this._timer) {
            this._timerHasRegistered = false;
            clearTimeout(this._timer);
            this._timer = null;
        }
    }

    _setCurrencySymbol() {
        const { localeCode, currencyDisplay } = this.getProps();
        const parts = new Intl.NumberFormat(localeCode, {
            style: 'currency',
            currency: this._getFinalCurrency() || this.getCurrencyByLocaleCode(),
            currencyDisplay,
            // Zero-fraction currencies still need a decimal separator when parsing input.
            minimumFractionDigits: 1,
        }).formatToParts(1234.5);

        for (const part of parts) {
            if (part.type === 'decimal') {
                this._decimalPointSymbol = part.value;
                // console.log('this._decimalPointSymbol: ', this._decimalPointSymbol);
            }
            // if (part.type === 'group') {
            //     groupSeparator = part.value;
            // }
            if (part.type === 'currency') {
                this._currencySymbol = part.value;
            }
        }
    }

    handleInputFocus(e: any) {
        const value = this.getState('value');

        if (value !== '') {
            // When scientific notation is enabled, convert to full number on focus
            if (this._isScientificNotation() && !this._isCurrency()) {
                const number = this.getState('number');
                if (this.isValidNumber(number)) {
                    this._adapter.setValue(this.doFormat(number, true, false));
                }
            }
        }
        this._adapter.recordCursorPosition();
        this._adapter.setFocusing(true, null);
        this._adapter.setClickUpOrDown(false);
        this._adapter.notifyFocus(e);
    }

    /**
     * Input box content update processing
     * @param {String} value
     * @param {*} event
     */
    handleInputChange(value: string, event: any) {
        // Check accuracy, adjust accuracy, adjust maximum and minimum values, call parser to parse the number
        const parsedNum = this.doParse(value, true, true, true);
        // Parser parsed number, type Number (normal number or NaN)
        const toNum = this.doParse(value, false, false, false);
        // String converted from parser parsed numbers or directly converted without parser
        const valueAfterParser = this.afterParser(value);
        this._adapter.recordCursorPosition();

        let notifyVal;
        let num = toNum;
        // The formatted input value
        let formattedNum = value;
        if (value === '') {
            if (!this.isControlled()) {
                num = null;
            }
        } else if (this.isValidNumber(toNum) && this.isValidNumber(parsedNum)) {
            notifyVal = toNum;
            formattedNum = this.doFormat(toNum, false);
        } else {
            /**
             * This logic is used to solve the problem that parsedNum is not a valid number
             */
            if (typeof toNum === 'number' && !isNaN(toNum)) {
                formattedNum = this.doFormat(toNum, false);
                // console.log(`parsedStr: `, parsedStr, `toNum: `, toNum);
                const dotIndex = valueAfterParser.lastIndexOf('.');
                const lengthAfterDot = valueAfterParser.length - 1 - dotIndex;
                const precLength = this._getPrecLen(toNum);
                if (!precLength) {
                    const dotBeginStr = dotIndex > -1 ? valueAfterParser.slice(dotIndex) : '';
                    formattedNum += dotBeginStr;
                } else if (precLength < lengthAfterDot) {
                    for (let i = 0; i < lengthAfterDot - precLength; i++) {
                        formattedNum += '0';
                    }
                }
                // NOUSE:
                num = toNum;
            } else {
                /**
                 * When the user enters an illegal character, it needs to go through parser and format before displaying
                 * Ensure that all input is processed by parser and format
                 *
                 * 用户输入非法字符时，需要经过 parser 和 format 一下再显示
                 * 保证所有的输入都经过 parser 和 format 处理
                 */
                formattedNum = this.doFormat(valueAfterParser as unknown as number, false);
            }

            // Fix issue #2396: In controlled mode, when input is invalid, 
            // we should notify the filtered value instead of the raw invalid input.
            // This ensures formatter is applied consistently in both controlled and uncontrolled modes.
            // When notifyVal is the filtered value, parent component will receive the correct value.
            notifyVal = this.isControlled() ? formattedNum : valueAfterParser;
        }

        if (!this.isControlled() && (num === null || (typeof num === 'number' && !isNaN(num)))) {
            this._adapter.setNumber(num);
        }

        this._adapter.setValue(this.isControlled() && !this._isCurrency() ? formattedNum : this.doFormat(valueAfterParser as unknown as number, false), () => {
            this._adapter.restoreCursor();
        });

        this.notifyChange(notifyVal, event);
    }

    handleInputKeyDown(event: any) {
        const code = event.keyCode;

        if (code === keyCode.UP || code === keyCode.DOWN) {
            this._adapter.setClickUpOrDown(true);
            this._adapter.recordCursorPosition();
            const formattedVal = code === keyCode.UP ? this.add(null, event) : this.minus(null, event);

            this._doInput(formattedVal, event, () => {
                this._adapter.restoreCursor();
            });

            event.preventDefault();
        }

        this._adapter.notifyKeyDown(event);
    }

    handleInputBlur(e: any) {
        const currentValue = toString(this.getState('value'));
        let currentNumber = this.getState('number');

        if (currentNumber != null || (currentValue != null && currentValue !== '')) {
            const parsedNum = this.doParse(currentValue, false, true, true);

            let numHasChanged = false;
            let strHasChanged = false;
            let willSetNum, willSetVal;

            if (this.isValidNumber(parsedNum) && currentNumber !== parsedNum) {
                willSetNum = parsedNum;
                if (!this.isControlled()) {
                    currentNumber = willSetNum;
                }
                numHasChanged = true;
            }

            // Fix issue #38: When input contains non-numeric characters (e.g., "1000CNY"),
            // doParse returns NaN, but we should still apply max/min limit if a number
            // can be extracted from the input or if currentNumber is out of range.
            if (!this.isValidNumber(parsedNum)) {
                // Try to extract a number from the input using parseFloat
                // (parseFloat can extract numbers from strings like "1000CNY" -> 1000)
                const extractedNum = parseFloat(currentValue);
                if (!isNaN(extractedNum)) {
                    const limitedNum = this.fetchMinOrMax(extractedNum);
                    if (limitedNum !== currentNumber) {
                        willSetNum = limitedNum;
                        if (!this.isControlled()) {
                            currentNumber = willSetNum;
                        }
                        numHasChanged = true;
                    }
                } else if (typeof currentNumber === 'number' && !isNaN(currentNumber)) {
                    // If we can't extract a number but currentNumber exists and is out of range,
                    // apply the max/min limit to currentNumber
                    const limitedNum = this.fetchMinOrMax(currentNumber);
                    if (limitedNum !== currentNumber) {
                        willSetNum = limitedNum;
                        if (!this.isControlled()) {
                            currentNumber = willSetNum;
                        }
                        numHasChanged = true;
                    }
                }
            }

            const currentFormattedNum = this.doFormat(currentNumber, true, true);

            if (currentFormattedNum !== currentValue) {
                willSetVal = currentFormattedNum;
                strHasChanged = true;
            }

            if (strHasChanged || numHasChanged) {
                const notifyVal = willSetVal != null ?
                    (this._isScientificNotation() && !this._isCurrency() ? this.doFormat(currentNumber, true, false) : willSetVal) :
                    willSetNum;
                if (willSetVal != null) {
                    this._adapter.setValue(willSetVal);
                    // this.notifyChange(willSetVal);
                }

                if (willSetNum != null) {
                    if (!this._isControlledComponent('value')) {
                        this._adapter.setNumber(willSetNum);
                    }
                    // this.notifyChange(willSetNum);
                }

                this.notifyChange(notifyVal, e);
            }
        }
        this._adapter.setFocusing(false);
        this._adapter.notifyBlur(e);
    }

    handleInputMouseEnter(event?: any) {
        this._adapter.setHovering(true);
    }

    handleInputMouseLeave(event?: any) {
        this._adapter.setHovering(false);
    }

    handleInputMouseMove(event?: any) {
        this._adapter.setHovering(true);
    }

    handleMouseUp(e?: any) {
        this._unregisterInterval();
        this._unregisterTimer();
        this._adapter.unregisterGlobalEvent('mouseup');
    }

    handleUpClick(event: any) {
        const { readonly } = this.getProps();
        if (!this._isMouseButtonLeft(event) || readonly) {
            return;
        }
        this._adapter.setClickUpOrDown(true);
        if (event) {
            this._persistEvent(event);
            event.stopPropagation();
            // Prevent native blurring events
            this._preventDefault(event);
        }
        this.upClick(event);
        // Cannot access event objects asynchronously https://reactjs.org/docs/events.html#event-pooling
        this._registerTimer(() => {
            this._registerInterval(() => {
                this.upClick(event);
            });
        });
    }

    handleDownClick(event: any) {
        const { readonly } = this.getProps();
        if (!this._isMouseButtonLeft(event) || readonly) {
            return;
        }
        this._adapter.setClickUpOrDown(true);
        if (event) {
            this._persistEvent(event);
            event.stopPropagation();
            this._preventDefault(event);
        }
        this.downClick(event);
        this._registerTimer(() => {
            this._registerInterval(() => {
                this.downClick(event);
            });
        });
    }

    /**
     * Whether it is a left mouse button click
     * @see https://developer.mozilla.org/en-US/docs/Web/API/MouseEvent/button
     */
    _isMouseButtonLeft(event: any) {
        return get(event, 'button') === numbers.MOUSE_BUTTON_LEFT;
    }

    _preventDefault(event: any) {
        const keepFocus = this._adapter.getProp('keepFocus');
        const innerButtons = this._adapter.getProp('innerButtons');
        if (keepFocus || innerButtons) {
            event.preventDefault();
        }
    }

    handleMouseLeave(event: any) {
        this._adapter.registerGlobalEvent('mouseup', () => {
            this.handleMouseUp(event);
        });
    }

    upClick(event: any) {
        const value = this.add(null, event);
        this._doInput(value, event);
        this._adapter.notifyUpClick(value, event);
    }

    downClick(event: any) {
        const value = this.minus(null, event);
        this._doInput(value, event);
        this._adapter.notifyDownClick(value, event);
    }

    _setInitValue() {
        const { defaultValue, value } = this.getProps();

        const propsValue = this._isControlledComponent('value') ? value : defaultValue;

        // Align init logic with controlled update logic in semi-ui:
        // - When propsValue is a number, we should apply formatter first (doFormat)
        //   so that parser/formatter pairs like percentage (value=1 => display=100)
        //   work correctly on first mount.
        // - When propsValue is a string, keep original behavior.
        let valueStr: any = propsValue;
        // NOTE: Currency mode should keep the original behavior (number stays number) because
        // parseInternationalCurrency expects locale-formatted strings and relies on symbols
        // computed during init().
        if (typeof propsValue === 'number' && !this._isCurrency()) {
            valueStr = this.doFormat(propsValue);
        } else if (!this._isCurrency()) {
            valueStr = toString(propsValue);
        }

        const tmpNumber = this.doParse(valueStr, false, true, true);

        let number = null;
        if (typeof tmpNumber === 'number' && !isNaN(tmpNumber)) {
            number = tmpNumber;
        }

        const formattedValue = typeof number === 'number' ? this.doFormat(number, true, true) : '';

        this._adapter.setNumber(number);
        this._adapter.setValue(formattedValue);

        const notifyValue = number != null && this._isScientificNotation() && !this._isCurrency() ?
            this.doFormat(number, true, false) : formattedValue;
        if (isString(notifyValue) && notifyValue !== String(propsValue ?? '')) {
            this.notifyChange(notifyValue, null);
        }
    }

    add(step?: number, event?: any): string {
        const pressShift = event && event.shiftKey;
        const propStep = pressShift ? this.getProp('shiftStep') : this.getProp('step');
        step = step == null ? propStep : Number(step);
        const stepAbs = Math.abs(toNumber(step));
        const curVal = this.getState('number');
        let curNum = this.toNumber(curVal) || 0;
        const min = this.getProp('min');
        const max = this.getProp('max');
        const minPrecLen = this._getPrecLen(min);
        const maxPrecLen = this._getPrecLen(max);
        const curPrecLen = this._getPrecLen(curNum);
        const stepPrecLen = this._getPrecLen(step);
        const scale = Math.pow(10, Math.max(minPrecLen, maxPrecLen, curPrecLen, stepPrecLen));

        if (step < 0) {
            // Js accuracy problem
            if (Math.abs(numberMinus(min, curNum)) >= stepAbs) {
                curNum = Number.isFinite(scale) && Math.abs(curNum * scale) <= Number.MAX_SAFE_INTEGER && Math.abs(step * scale) <= Number.MAX_SAFE_INTEGER
                    ? (Math.round(curNum * scale + step * scale)) / scale
                    : numberPlus(curNum, step);
            }
        } else if (step > 0) {
            if (Math.abs(numberMinus(max, curNum)) >= stepAbs) {
                curNum = Number.isFinite(scale) && Math.abs(curNum * scale) <= Number.MAX_SAFE_INTEGER && Math.abs(step * scale) <= Number.MAX_SAFE_INTEGER
                    ? (Math.round(curNum * scale + step * scale)) / scale
                    : numberPlus(curNum, step);
            }
        }
        if (typeof min === 'number' && min > curNum) {
            curNum = min;
        }
        if (typeof max === 'number' && max < curNum) {
            curNum = max;
        }

        // console.log('scale: ', scale, 'curNum: ', curNum);

        // NOTE:
        // In non-currency mode, `needAdjustCurrency=true` is used by blur/init formatting paths.
        // Step operations often happen while focused, and should keep full-number display.
        // Currency mode still needs `needAdjustCurrency=true` to format currency strings.
        return this.doFormat(curNum, true, this._isCurrency());
    }

    minus(step?: number, event?: any): string {
        const pressShift = event && event.shiftKey;
        const propStep = pressShift ? this.getProp('shiftStep') : this.getProp('step');
        step = step == null ? propStep : Number(step);
        return this.add(-step, event);
    }

    /**
     * get decimal length
     * @param {number} num
     * @returns {number}
     */
    _getPrecLen(num: string | number) {
        if (typeof num !== 'string') {
            const n = Number(num || '');
            if (!isFinite(n) || n === 0) return 0;
            const s = Math.abs(n).toString();
            // Numbers with abs < 1e-6 are stringified in scientific notation by
            // `Number.prototype.toString` per ECMAScript spec — e.g. (1e-8).toString() === "1e-8".
            // Detect that explicitly so step values smaller than 1e-6 keep correct precision.
            if (/e/i.test(s)) {
                const [mantissa, exp] = s.split(/e/i);
                const mantissaDecimals = (mantissa.split('.')[1] || '').length;
                return Math.max(0, mantissaDecimals - parseInt(exp, 10));
            }
            num = s;
        }
        const idx = num.indexOf('.') + 1;
        return idx ? num.length - idx : 0;
    }

    _adjustPrec(num: string | number) {
        const precision = this.getProp('precision');
        if (typeof precision === 'number' && num !== '' && num !== null && !Number.isNaN(Number(num))) {
            num = Number(num).toFixed(precision);
        }
        return toString(num);
    }

    formatCurrency(value: number | string) {
        const { localeCode, minimumFractionDigits, precision, maximumFractionDigits, currencyDisplay, showCurrencySymbol } = this.getProps();

        let formattedValue = value;
        if (typeof value === 'string' && Number.isNaN(Number(value))) {
            formattedValue = this.parseInternationalCurrency(value);
        }

        // An explicitly provided 0 is a valid fraction-digit value, but the
        // historical `||` fallbacks treated it as "not configured" and fell
        // through to `precision` (or to the currency's default digits). Use
        // nullish fallbacks so precision={0} and explicit 0 bounds are honoured.
        const legacyMin = minimumFractionDigits || precision || undefined;
        const legacyMax = maximumFractionDigits || precision || undefined;
        const minFD = minimumFractionDigits ?? precision ?? undefined;
        const maxFD = maximumFractionDigits ?? precision ?? undefined;
        // Mixed `precision` + explicit bounds can produce min > max, which
        // Intl.NumberFormat rejects. Those combinations previously resolved
        // through the `||` chain; keep that result so this fix changes only
        // the explicit-zero cases and leaves mixed-option precedence intact.
        const keepLegacy = minFD !== undefined && maxFD !== undefined && maxFD < minFD;

        const formatter = new Intl.NumberFormat(localeCode, {
            style: 'currency',
            currency: this._getFinalCurrency() || this.getCurrencyByLocaleCode(),
            currencyDisplay: currencyDisplay,
            minimumFractionDigits: keepLegacy ? legacyMin : minFD,
            maximumFractionDigits: keepLegacy ? legacyMax : maxFD,
        });

        const formatted = formatter.format(Number(formattedValue)); 
        return showCurrencySymbol ? formatted : formatted.replace(this._currencySymbol, '').trim();
    }

    /**
     * Check if scientific notation is enabled
     */
    _isScientificNotation() {
        const { scientificNotation } = this.getProps();
        return scientificNotation === true || (typeof scientificNotation === 'object' && scientificNotation !== null);
    }

    /**
     * Get scientific notation threshold
     * @returns {number} threshold for digit count
     */
    _getScientificNotationThreshold() {
        const { scientificNotation } = this.getProps();
        if (typeof scientificNotation === 'object' && scientificNotation !== null) {
            const t = (scientificNotation as any).threshold;
            return typeof t === 'number' && Number.isFinite(t) && t >= 1 ? t : 15;
        }
        return 15; // Default threshold: 15 digits
    }

    /**
     * Convert number to scientific notation if exceeds threshold
     * @param {number} num 
     * @returns {string}
     */
    _toScientificNotation(num: number): string {
        const threshold = this._getScientificNotationThreshold();
        const absNum = Math.abs(num);
        const numStr = String(absNum);
        
        // Count significant digits (excluding decimal point, sign, exponent symbol and leading zeros)
        // If JS already stringifies it with exponent (contains e/E), it is eligible for scientific notation display.
        const hasExp = /e/i.test(numStr);
        const significantDigits = numStr.replace(/[.\-+eE]/g, '').replace(/^0+/, '');

        // Check if number exceeds threshold
        if ((hasExp || significantDigits.length >= threshold) && absNum !== 0) {
            // Prefer preserving coefficient digits up to threshold (total significant digits = fractionDigits + 1)
            const fractionDigits = Math.max(0, Math.min(100, Math.floor(threshold) - 1));
            const exp = num.toExponential(fractionDigits);
            // Remove trailing zeros in the coefficient
            return exp.replace(/(\.\d*?)0+e/, '$1e').replace(/\.e/, 'e');
        }
        
        return String(num);
    }

    /**
     * format number to string
     * @param {string|number} value
     * @param {boolean} needAdjustPrec
     * @returns {string}
     */
    doFormat(value: string | number = 0, needAdjustPrec = true, needAdjustCurrency = false): string {
        // if (typeof value === 'string') {
        //     return value;
        // }
        const { formatter } = this.getProps();
        let str;

        // AdjustCurrency conversion is done only in blur situation, otherwise it is just converted to normal string
        if (this._isCurrency() && needAdjustCurrency) {
            str = this.formatCurrency(value);
        } else if (needAdjustPrec) {
            str = this._adjustPrec(value);
        } else {
            str = toString(value);
        }
        
        // Apply scientific notation for long numbers in blur state
        // needAdjustCurrency indicates blur state (when true, we're formatting for display after blur)
        if (this._isScientificNotation() && needAdjustCurrency && !this._isCurrency()) {
            const numValue = typeof value === 'number' ? value : parseFloat(str);
            if (!isNaN(numValue) && isFinite(numValue)) {
                str = this._toScientificNotation(numValue);
            }
        }
        
        if (typeof formatter === 'function') {
            str = formatter(str);
        }
        return str;
    }

    /**
     *
     * @param {number} current
     * @returns {number}
     */
    fetchMinOrMax(current: number) {
        const { min, max } = this.getProps();

        if (current < min) {
            return min;
        } else if (current > max) {
            return max;
        }
        return current;
    }

    // 将货币模式的货币转化为纯数字
    // Convert currency in currency mode to pure numbers
    // eg：￥123456.78 to 123456.78
    // eg：123456.78 to 123456.78
    parseInternationalCurrency(currencyString: string) {
        let cleaned = currencyString
            .replace(this._currencySymbol, '')
            .replace(new RegExp(`[^\\d${this._decimalPointSymbol}\\-]`, 'g'), '');

        // Convert the localized decimal point to the standard decimal point
        if (this._decimalPointSymbol && this._decimalPointSymbol !== '.') {
            cleaned = cleaned.replace(this._decimalPointSymbol, '.');
        }
        return parseFloat(cleaned);
    }
      
    /**
     * parse to number
     * @param {string|number} value
     * @param {boolean} needCheckPrec
     * @param {boolean} needAdjustPrec
     * @param {boolean} needAdjustMaxMin
     * @returns {number}
     */
    doParse(value: string | number, needCheckPrec = true, needAdjustPrec = false, needAdjustMaxMin = false) {

        if (this._isCurrency() && typeof value === 'string') {
            value = this.parseInternationalCurrency(value);
        }

        if (typeof value === 'number') {
            if (needAdjustMaxMin) {
                value = this.fetchMinOrMax(value);
            }
            if (needAdjustPrec) {
                value = this._adjustPrec(value);
            }
            return toNumber(value);
        }

        const parser = this.getProp('parser');

        if (typeof parser === 'function') {
            const parsedValue = parser(value) as unknown;
            value = typeof parsedValue === 'number' ? toString(parsedValue) : parsedValue as string;
        }

        // Support scientific notation parsing (e.g., "1.23e+15", "1.23E-10", ".5e3", "1.e3")
        if (typeof value === 'string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)[eE][+-]?\d+$/.test(value.trim())) {
            const scientificNum = parseFloat(value.trim());
            if (!isNaN(scientificNum)) {
                // Same order as the plain number branch: clamp first, then round to precision
                const limitedNum = needAdjustMaxMin ? this.fetchMinOrMax(scientificNum) : scientificNum;
                return needAdjustPrec ? toNumber(this._adjustPrec(limitedNum)) : limitedNum;
            }
        }

        if (needCheckPrec && typeof value === 'string') {
            const zeroIsValid =
                value.indexOf('.') === -1 ||
                (value.indexOf('.') > -1 && (value === '0' || value.lastIndexOf('0') < value.length - 1));
            const dotIsValid =
                value.lastIndexOf('.') < value.length - 1 && value.split('').filter((v: string) => v === '.').length < 2;

            if (
                !zeroIsValid ||
                !dotIsValid
                // (this.getProp('precision') > 0 && this._getPrecLen(value) > this.getProp('precision'))
            ) {
                return NaN;
            }
        }

        if (needAdjustPrec) {
            value = this._adjustPrec(value);
        }

        if (typeof value === 'string' && value.length) {
            return needAdjustMaxMin ? this.fetchMinOrMax(toNumber(value)) : toNumber(value);
        }

        return NaN;
    }

    /**
     * Parsing the input value
     * @param {string} value
     * @returns {string}
     */
    afterParser(value: string) {
        const parser = this.getProp('parser');
        if (typeof value === 'string' && typeof parser === 'function') {
            return toString(parser(value));
        }
        return toString(value);
    }

    toNumber(value: number | string, needAdjustPrec = true) {
        if (typeof value === 'number') {
            return value;
        }
        if (typeof value === 'string') {
            const { parser } = this.getProps();

            if (this._isCurrency()) {
                value = this.parseInternationalCurrency(value);
            }

            if (typeof parser === 'function') {
                const parsedValue = parser(value) as unknown;
                value = typeof parsedValue === 'number' ? toString(parsedValue) : parsedValue as string;
            }
            if (needAdjustPrec) {
                value = this._adjustPrec(value);
            }
        }
        return toNumber(value);
    }

    /**
     * Returning true requires both:
     * 1.type is number and not equal to NaN
     * 2.min < = value < = max
     * 3.length after decimal point requires < = precision | | No precision
     * @param {*} um
     * @param {*} needCheckPrec
     * @returns
     */
    isValidNumber(num: number, needCheckPrec = true) {
        if (typeof num === 'number' && !isNaN(num)) {
            const { min, max, precision } = this.getProps();
            const numPrec = this._getPrecLen(num);
            const precIsValid = needCheckPrec ?
                (typeof precision === 'number' && numPrec <= precision) || typeof precision !== 'number' :
                true;

            if (num >= min && num <= max && precIsValid) {
                return true;
            }
        }
        return false;
    }

    isValidString(str: string) {
        if (typeof str === 'string' && str.length) {
            const parsedNum = this.doParse(str);

            return this.isValidNumber(parsedNum);
        }

        return false;
    }

    notifyChange(value: string | number, e: any, prevNumber: number = this.getState('number')) {
        if (value == null || value === '') {
            this._adapter.notifyChange('', e);
        } else {
            const parsedNum = this.toNumber(value, true);

            if (typeof parsedNum === 'number' && !isNaN(parsedNum)) {
                // this._adapter.notifyChange(typeof value === 'number' ? parsedNum : this.afterParser(value), e);
                this._adapter.notifyChange(parsedNum, e);
                this.notifyNumberChange(parsedNum, e, prevNumber);
            } else {
                this._adapter.notifyChange(this.afterParser(String(value)), e);
            }
        }
    }

    notifyNumberChange(value: number, e: any, prevNumber: number = this.getState('number')) {
        // Does not trigger numberChange if value is not a significant number
        if (this.isValidNumber(value) && value !== prevNumber) {
            this._adapter.notifyNumberChange(value, e);
        }
    }

    updateStates(states: BaseInputNumberState, callback?: () => void) {
        this._adapter.updateStates(states, callback);
    }

    /**
     * Get currency by locale code
     * @param {string} localeCode
     * @returns {string}
     */
    getCurrencyByLocaleCode() {
        const { localeCode } = this.getProps();

        // Mapping table of region codes to currency codes
        const localeToCurrency: Record<string, string> = {
            // Asia
            'zh-CN': 'CNY', // China
            'zh-HK': 'HKD', // Hong Kong
            'zh-TW': 'TWD', // Taiwan
            'ja-JP': 'JPY', // Japan
            'ko-KR': 'KRW', // Korea
            'th-TH': 'THB', // Thailand
            'vi-VN': 'VND', // Vietnam
            'ms-MY': 'MYR', // Malaysia
            'id-ID': 'IDR', // Indonesia
            'hi-IN': 'INR', // India
            'ar-SA': 'SAR', // Saudi Arabia
        
            // Europe
            'en-GB': 'GBP', // United Kingdom
            'de-DE': 'EUR', // Germany
            'fr-FR': 'EUR', // France
            'it-IT': 'EUR', // Italy
            'es-ES': 'EUR', // Spain
            'pt-PT': 'EUR', // Portugal
            'ru-RU': 'RUB', // 俄罗斯
        
            // North America
            'en-US': 'USD', // United States
            'en-CA': 'CAD', // Canada
            'es-MX': 'MXN', // Mexico
        
            // South America
            'pt-BR': 'BRL', // Brazil
            'es-AR': 'ARS', // Argentina
        
            // Oceania
            'en-AU': 'AUD', // Australia
            'en-NZ': 'NZD', // New Zealand
        
            // Africa
            'en-ZA': 'ZAR', // South Africa
            'ar-EG': 'EGP', // Egypt
        };
    
        // Try to match the full region code directly
        if (localeToCurrency[localeCode]) {
            return localeToCurrency[localeCode];
        }
    
        // If no direct match, try to match the language part (the first two characters)
        const languageCode = localeCode.split('-')[0];
        const fallbackMap: Record<string, string> = {
            'en': 'USD', // English defaults to USD
            'zh': 'CNY', // Chinese defaults to CNY
            'es': 'EUR', // Spanish defaults to EUR
            'fr': 'EUR', // French defaults to EUR
            'de': 'EUR', // German defaults to EUR
            'it': 'EUR', // Italian defaults to EUR
            'ja': 'JPY', // Japanese defaults to JPY
            'ko': 'KRW', // Korean defaults to KRW
            'ru': 'RUB', // Russian defaults to RUB
            'ar': 'SAR', // Arabic defaults to SAR
        };
    
        if (fallbackMap[languageCode]) {
            return fallbackMap[languageCode];
        }
    
        // If no match, return USD as the default value
        return 'USD';
    }
}

export default InputNumberFoundation;
