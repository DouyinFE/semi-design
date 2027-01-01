import BaseFoundation, { DefaultAdapter } from '../base/foundation';


export interface PinCodeBaseProps {
    disabled?: boolean;
    value?: string;
    format?: "number" | "mixed" | RegExp | ((value: string) => boolean);
    onChange?: (value: string) => void;
    defaultValue?: string;
    count?: number;
    autoFocus?: boolean;
    onComplete?: (value: string) => void
}

export interface PinCodeBaseState {
    valueList: string[];
    currentActiveIndex: number
}

export interface PinCodeAdapter<P = Record<string, any>, S = Record<string, any>> extends DefaultAdapter<P, S> {
    onCurrentActiveIndexChange: (index: number) => Promise<void>|void;
    notifyValueChange: (values: string[]) => void;
    changeSpecificInputFocusState: (index: number, state: "blur" | "focus") => void;
    updateValueList: (newValueList: PinCodeBaseState['valueList']) => Promise<void>|void
}


class PinCodeFoundation<P = Record<string, any>, S = Record<string, any>> extends BaseFoundation<PinCodeAdapter<P, S>, P, S> {

    constructor(adapter: PinCodeAdapter<P, S>) {
        super({ ...adapter });
    }

    static numberReg = /^\d*$/;
    static mixedReg = /^[0-9a-zA-Z]$/;


    handleCurrentActiveIndexChange = (index: number, state: "focus"|"blur") => {
        if (state === "focus") {
            this._adapter.onCurrentActiveIndexChange(index);
        }
    }

    completeSingleInput = async (i: number, singleInputValue: string) => {
        const valueList = await this._fillSingleInput(i, singleInputValue);
        this._notifyComplete(valueList);
    }

    _fillSingleInput = async (i: number, singleInputValue: string) => {
        const isControlledComponent = this._isInProps("value");
        await this._adapter.onCurrentActiveIndexChange(i + 1);
        const valueList = [...this.getState("valueList")];
        valueList[i] = singleInputValue;
        this._adapter.notifyValueChange(valueList);
        if (!isControlledComponent) {
            await this.updateValueList(valueList);
        }

        const count = this.getProp('count');
        if (i + 1 > count - 1) {
            this._adapter.changeSpecificInputFocusState(i, "blur");
        } else {
            this._adapter.changeSpecificInputFocusState(i + 1, "focus");
        }
        return valueList;
    }

    /**
     * Any input can be the one that completes the code, so check all of them and not only the last one
     */
    _notifyComplete = (valueList: PinCodeBaseState['valueList']) => {
        const value = valueList.join("");
        if (value.length >= this.getProp("count")) {
            this.getProp("onComplete")?.(value);
        }
    }

    validateValue = (value: string = "") => {
        const format = this.getProp("format") as PinCodeBaseProps['format'];
        let validateFunction = (value: string) => true;
        if (typeof format === "string") {
            if (format === "number") {
                validateFunction = (value) => value.length === 0 || PinCodeFoundation.numberReg.test(value);
            } else if (format === "mixed") {
                validateFunction = (value: string) => value.length === 0 || PinCodeFoundation.mixedReg.test(value);
            }
        } else if (format instanceof RegExp) {
            validateFunction = (value: string) => (format as RegExp).test(value);
        } else if (typeof format === "function") {
            validateFunction = format;
        }
        return validateFunction(value);
    }

    updateValueList = async (newValueList: PinCodeBaseState['valueList']) => {
        this._adapter.updateValueList(newValueList);
    }

    handlePaste = async (e: ClipboardEvent, startInputIndex: number) => {
        // 在 Firefox 中，需要在函数开始时立即阻止默认粘贴行为
        // 否则 Firefox 可能在 preventDefault 调用前就执行默认粘贴，导致双重写入
        e.preventDefault();

        const textWillPaste = e.clipboardData.getData("text");
        const count = this.getProp("count");
        let valueList: PinCodeBaseState['valueList'];
        for (let i = startInputIndex, charIndex = 0;i < count && charIndex < textWillPaste.length;i++, charIndex++) {
            const currentChar = textWillPaste[charIndex];
            if (this.validateValue(currentChar)) {
                valueList = await this._fillSingleInput(i, currentChar);
            } else {
                break;
            }
        }
        // Once per paste: when pasting over a filled code, it stays filled after every single character
        valueList && this._notifyComplete(valueList);
    }

    handleKeyDownOnSingleInput = (e: KeyboardEvent, index: number) => {
        const valueList = [...this.getState("valueList")];
        const isControlledComponent = this._isInProps("value");
        if (e.key === "Backspace") {
            if (valueList[index]) {
                valueList[index] = "";
                if (!isControlledComponent) {
                    this.updateValueList(valueList);
                }
                this._adapter.notifyValueChange(valueList);
            }
            this._adapter.changeSpecificInputFocusState(Math.max(0, index - 1), "focus");
            e.preventDefault();
        } else if (e.key === "Delete") {
            if (valueList[index]) {
                valueList[index] = "";
                if (!isControlledComponent) {
                    this.updateValueList(valueList);
                }
                this._adapter.notifyValueChange(valueList);
            }
            this._adapter.changeSpecificInputFocusState(Math.min(this.getProp("count") - 1, index + 1), "focus");
            e.preventDefault();
        } else if (e.key === "ArrowLeft") {
            this._adapter.changeSpecificInputFocusState(Math.max(0, index - 1), "focus");
            e.preventDefault();
        } else if (e.key === "ArrowRight") {
            this._adapter.changeSpecificInputFocusState(Math.min(this.getProp("count") - 1, index + 1), "focus");
            e.preventDefault();
        }

    }


}


export default PinCodeFoundation;
