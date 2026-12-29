import BaseFoundation, { DefaultAdapter } from '../base/foundation';
import keyCode from '../utils/keyCode';
import {
    isString,
    isNumber,
    isFunction,
    isUndefined
} from 'lodash';
import getSplitedArray from './utils/getSplitedArray';
import isEnterPress from '../utils/isEnterPress';
import arrayMove from '../utils/arrayMove';

export type TagInputChangeEvent = any;
export type TagInputCursorEvent = any;
export type TagInputKeyboardEvent = any;
export type TagInputMouseEvent = any;

export interface OnSortEndProps {
    oldIndex: number;
    newIndex: number
}

export interface TagInputAdapter extends DefaultAdapter {
    setInputValue: (inputValue: string) => void;
    setTagsArray: (tagsArray: string[]) => void;
    setFocusing: (focusing: boolean) => void;
    toggleFocusing(focused: boolean): void;
    setHovering: (hovering: boolean) => void;
    setActive: (active: boolean) => void;
    setEntering: (entering: boolean) => void;
    getClickOutsideHandler: () => any;
    registerClickOutsideHandler: (cb: any) => void;
    unregisterClickOutsideHandler: () => void;
    notifyBlur: (e: TagInputCursorEvent) => void;
    notifyFocus: (e: TagInputCursorEvent) => void;
    notifyInputChange: (v: string, e: TagInputChangeEvent) => void;
    notifyTagChange: (v: string[]) => void;
    notifyTagAdd: (v: string[]) => void;
    notifyTagRemove: (v: string, idx: number) => void;
    notifyKeyDown: (e: TagInputMouseEvent) => void
}

class TagInputFoundation extends BaseFoundation<TagInputAdapter> {
    constructor(adapter: TagInputAdapter) {
        super({ ...adapter });
    }

    destroy() {
        this._adapter.unregisterClickOutsideHandler();
    }

    /**
     * handler of input change
     */
    handleInputChange = (e: TagInputChangeEvent) => {
        const { value } = e.target;
        const { entering } = this.getStates();
        if (entering) {
            // 如果处于输入法输入中，则先不检查输入是否有效，直接更新到inputValue，
            // 因为对于输入法输入中而言，此时更新到 inputValue 的不是最后的结果，比如对于中文，此时 inputValue 中的内容是拼音
            // 当输入法输入结束后，将在 handleInputCompositionEnd 中判断输入是否有效，处理结果
            // If it is composition session, it does not check whether the input is valid, and directly updates to inputValue,
            // Because for composition input, what is updated to inputValue at this time is not the final result.
            // For example, for Chinese, the content in inputValue is pinyin at this time
            // When the composition input is finished, it will be judged whether the input is valid in handleInputCompositionEnd and the result will be processed
            this._onInputChange(value, e);
        } else {
            this._checkInputChangeValid(value) && this._onInputChange(value, e);
        }
    };

    handleInputCompositionStart = (e: any) => {
        const { maxLength } = this.getProps();
        if (!isNumber(maxLength)) {
            return;
        }
        this._adapter.setEntering(true);
    }

    _splitArray = (originString: string, separators: string | string[] | null) => {
        const { split } = this.getProps();
        if (isFunction(split)) {
            return split(originString, separators);
        }
        return getSplitedArray(originString, separators);
    }

    handleInputCompositionEnd = (e: any) => {
        const { value } = e.target;
        const {
            maxLength, 
            onInputExceed,
            separator
        } = this.getProps();
        if (!isNumber(maxLength)) {
            return;
        }
        this._adapter.setEntering(false);
        let allowChange = true;
        const inputArr = this._splitArray(value, separator);
        let index = 0;
        for (; index < inputArr.length; index++) {
            if (inputArr[index].length > maxLength) {
                allowChange = false;
                this.notifyInputExceed(value);
                break;
            }
        }
        if (!allowChange) {
            const newInputArr = inputArr.slice(0, index);
            if (index < inputArr.length) {
                newInputArr.push(inputArr[index].slice(0, maxLength));
            }
            this._adapter.setInputValue(newInputArr.join(separator));
        } else {
            // Why does it need to be updated here instead of in onChange when the value meets the maxLength limit?
            // Because in firefox, the state change in InputCompositionEnd causes onChange to not be triggered after 
            // the composition input completes input.
            this._adapter.setInputValue(value);
        }
    }

    /**
     * check whether the input change is legal
     */
    _checkInputChangeValid = (value: string) => {
        // e.target.value legitimacy judgment needs to be based on this.state.input Value
        const {
            maxLength,
            onInputExceed,
            separator
        } = this._adapter.getProps();
        const { inputValue } = this._adapter.getStates();
        let allowChange = true;
        if (isNumber(maxLength)) {
            const valueArr = this._splitArray(value, separator);
            const inputArr = this._splitArray(inputValue, separator);
            const maxLen = Math.max(valueArr.length, inputArr.length);
            for (let i = 0; i < maxLen; i++) {
                // When the input length is increasing
                if (!isUndefined(valueArr[i]) && (isUndefined(inputArr[i]) || valueArr[i].length > inputArr[i].length)) {
                    // When the input length exceeds maxLength
                    if (valueArr[i].length > maxLength) {
                        allowChange = false;
                        this.notifyInputExceed(value);
                        break;
                    }
                }
            }
        }
        return allowChange;
    };

    /**
     * Input event handler when onKeyDown is triggered
     */
    handleKeyDown = (e: TagInputKeyboardEvent) => {
        const {
            inputValue,
            tagsArray
        } = this._adapter.getStates();
        const code = e.keyCode;
        if (code === keyCode.ENTER) {
            e.preventDefault(); // prevent trigger submit when using in form
            if (inputValue !== '') {
                this._handleAddTags(e);
            }
        }
        const { length } = tagsArray;
        if (code === keyCode.BACKSPACE && inputValue === '' && length > 0) {
            const newTagList = tagsArray.slice(0, length - 1);
            const removedTag = tagsArray[length - 1];
            this._onRemove(newTagList, removedTag, length - 1);
        }
        this._adapter.notifyKeyDown(e);
    };

    _handleAddTags(e: TagInputChangeEvent) {
        const {
            separator,
            max,
            onExceed,
            allowDuplicates
        } = this._adapter.getProps();
        const {
            inputValue,
            tagsArray
        } = this._adapter.getStates();
        let addTags = this._splitArray(inputValue, separator);

        addTags = addTags.filter((item, idx) => {
            // If allowDuplicates is false, then filter duplicates
            if (!allowDuplicates) {
                if (tagsArray.includes(item) || addTags.indexOf(item) !== idx) {
                    return false;
                }
            }
            // Filter empty strings and pure space strings in new items
            return isString(item) && item.trim() !== '';
        });
        let newTagList = tagsArray.concat(addTags);
        if (isNumber(max) && newTagList.length > max) {
            this.notifyExceed(newTagList);
            newTagList = newTagList.slice(0, max);
            addTags = addTags.slice(0, max - tagsArray.length);
        }
        if (addTags.length > 0) {
            this._onAdd(newTagList, addTags);
        }
        this._onInputChange('', e);
    }

    handleInputBlur(e: TagInputCursorEvent) {
        const { addOnBlur } = this._adapter.getProps();
        if (addOnBlur === true) {
            this._handleAddTags(e);
        }
        this._adapter.setFocusing(false);
        this._adapter.notifyBlur(e);
    }

    handleInputFocus(e: TagInputCursorEvent) {
        this._adapter.setFocusing(true);
        this._adapter.notifyFocus(e);
    }

    /**
     * A11y: simulate clear button click
     */
    /* istanbul ignore next */
    handleClearEnterPress(e: TagInputKeyboardEvent) {
        if (isEnterPress(e)) {
            this.handleClearBtn(e);
        }
    }

    handleClearBtn(e: TagInputMouseEvent) {
        const { inputValue, tagsArray } = this._adapter.getStates();
        if (tagsArray.length > 0) {
            this._adapter.setTagsArray([]);
            this._adapter.notifyTagChange([]);
        }
        if (inputValue.length > 0) {
            this._onInputChange('', e);
        }
        // Prevent event propagate to TagInput outermost div
        e.stopPropagation();
    }

    handleTagClose(index: number) {
        const { tagsArray } = this._adapter.getStates();
        const newTagList = [...tagsArray];
        newTagList.splice(index, 1);
        const removedTag = tagsArray[index];
        this._onRemove(newTagList, removedTag, index);
    }

    handleInputMouseEnter() {
        this._adapter.setHovering(true);
    }

    handleInputMouseLeave() {
        this._adapter.setHovering(false);
    }

    handleClick(e?: any) {
        const { disabled } = this.getProps();
        if (disabled) {
            return;
        }
        const clickOutsideHandler = this._adapter.getClickOutsideHandler();
        if (!clickOutsideHandler) {
            this._adapter.setActive(true);
            this._adapter.registerClickOutsideHandler(e => this.clickOutsideCallBack());
        } 
    }

    clickOutsideCallBack() {
        this._adapter.unregisterClickOutsideHandler();
        this._adapter.setActive(false);
    }

    handleClickPrefixOrSuffix(e: any) {
        const { disabled } = this._adapter.getProps();
        const { isFocus } = this._adapter.getStates();
        if (!disabled && !isFocus) {
            this._adapter.toggleFocusing(true);
        }
    }

    handlePreventMouseDown(e: any) {
        if (e && isFunction(e.preventDefault)) {
            e.preventDefault();
        }
    }
    notifyInputExceed(value: string) {
        const { onInputExceed } = this.getProps();
        isFunction(onInputExceed) && onInputExceed(value);
    }

    notifyExceed(tags: string[]) {
        const { onExceed } = this.getProps();
        isFunction(onExceed) && onExceed(tags);
    }

    _commitTags(newTagList: string[], clearInput = false) {
        if (!this._isControlledComponent()) {
            this._adapter.setTagsArray(newTagList);
            if (clearInput) {
                this._adapter.setInputValue('');
            }
        }
        this._adapter.notifyTagChange(newTagList);
    }

    addTags(tags: string[]) {
        const { tagsArray } = this._adapter.getStates();
        const next = tagsArray.concat(tags);
        this._onAdd(next, tags, true);
    }

    setTags(nextTags: string[]) {
        this._commitTags(nextTags, true);
    }

    /**
     * handler of delete tag
     */
    _onRemove(newTagList: string[], removedTags: string, index: number) {
        this._commitTags(newTagList);
        this._adapter.notifyTagRemove(removedTags, index);
    }

    /**
     * handler of add tag
     */
    _onAdd(newTagList: string[], addTags: string[], clearInput = false) {
        this._commitTags(newTagList, clearInput);
        this._adapter.notifyTagAdd(addTags);
    }

    /**
     * handler of input change
     */
    _onInputChange(value: string, e: TagInputChangeEvent) {
        this._adapter.setInputValue(value);
        this._adapter.notifyInputChange(value, e);
    }

    handleSortEnd(callbackProps: OnSortEndProps) {
        const { oldIndex, newIndex } = callbackProps;
        const { tagsArray } = this.getStates();
        const newTagsArray = arrayMove(tagsArray, oldIndex, newIndex);
        this._commitTags(newTagsArray);
    }
}

export default TagInputFoundation;