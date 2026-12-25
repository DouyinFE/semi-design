import React, { CSSProperties, ReactElement } from 'react';
import PropTypes from 'prop-types';
import cls from 'classnames';
import PinCodeFoundation, {
    PinCodeAdapter,
    PinCodeBaseProps,
    PinCodeBaseState,
} from '@douyinfe/semi-foundation/pincode/foundation';
import { cssClasses } from '@douyinfe/semi-foundation/pincode/constants';
import BaseComponent from '../_base/baseComponent';
import { getDefaultPropsFromGlobalConfig } from '../_utils';
import Input, { InputProps } from '../input';
import { AgentComponent } from '@ui-connect/core';
import "@douyinfe/semi-foundation/pincode/pincode.scss";

export interface PinCodeProps extends PinCodeBaseProps, Pick<InputProps,
'id' | 'tabIndex' | 'validateStatus' | 'aria-label' | 'aria-labelledby' |
'aria-describedby' | 'aria-errormessage' | 'aria-invalid' | 'aria-required'> {
    className?: string;
    style?: CSSProperties;
    onBlur?: React.FocusEventHandler<HTMLDivElement>;
    size?: InputProps['size']
}

export interface PinCodeState extends PinCodeBaseState {

}

class PinCode extends BaseComponent<PinCodeProps, PinCodeState> {

    static __SemiComponentName__ = "PinCode";

    static propTypes = {
        value: PropTypes.string,
        format: PropTypes.oneOfType([PropTypes.string, PropTypes.object, PropTypes.func]),
        onChange: PropTypes.func,
        onBlur: PropTypes.func,
        defaultValue: PropTypes.string,
        count: PropTypes.number,
        className: PropTypes.string,
        style: PropTypes.object,
        autoFocus: PropTypes.bool,
        onComplete: PropTypes.func,
    };

    static defaultProps = getDefaultPropsFromGlobalConfig(PinCode.__SemiComponentName__, {
        count: 6,
        format: "number",
        autoFocus: true,
    })

    inputDOMList: HTMLInputElement[] = []
    wrapperRef = React.createRef<HTMLDivElement>();
    foundation: PinCodeFoundation

    constructor(props: PinCodeProps) {
        super(props);
        this.foundation = new PinCodeFoundation(this.adapter);
        this.state = {
            valueList: (this.props.value || this.props.defaultValue) && (this.props.value || this.props.defaultValue).split("") || [],
            currentActiveIndex: 0
        };
    }

    componentDidUpdate(prevProps: Readonly<PinCodeProps>, prevState: Readonly<PinCodeState>, snapshot?: any) {

        if (prevProps.value !== this.props.value) {
            this.foundation.updateValueList((this.props.value || '').split(""));
        }
    }

    get adapter(): PinCodeAdapter<PinCodeProps, PinCodeState> {
        return {
            ...super.adapter,
            onCurrentActiveIndexChange: async (i) => {
                await this.setStateAsync({ currentActiveIndex: i });
            },
            notifyValueChange: (values: string[]) => {
                this.props.onChange?.(values.join(""));
            },

            changeSpecificInputFocusState: (index, state) => {
                if (state === "focus") {
                    this.inputDOMList[index]?.focus?.();
                } else if (state === "blur") {
                    this.inputDOMList[index]?.blur?.();
                }
            },
            updateValueList: async (valueList: PinCodeState['valueList']) => {
                await this.setStateAsync({ valueList });
            }
        };
    }


    focus = (index: number) => {
        const inputDOM = this.inputDOMList[index];
        inputDOM?.focus();
        inputDOM?.setSelectionRange(1, 1);
    }

    blur = (index: number) => {
        this.inputDOMList[index]?.blur();
    }


    handleBlur = (event: React.FocusEvent<HTMLDivElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) {
            this.props.onBlur?.(event);
        }
    }

    renderSingleInput = (index: number) => {
        return <Input
            data-agent-ignore="true"
            ref={dom => this.inputDOMList[index] = dom}
            key={`input-${index}`}
            autoFocus={this.props.autoFocus && index === 0}
            inputMode={this.props.format === "number" ? "numeric" : "text"}
            value={this.state.valueList[index]}
            size={this.props.size}
            disabled={this.props.disabled}
            id={index === 0 ? this.props.id : undefined}
            tabIndex={this.props.tabIndex}
            validateStatus={this.props.validateStatus}
            aria-label={this.props['aria-label']}
            aria-labelledby={this.props['aria-labelledby']}
            aria-describedby={this.props['aria-describedby']}
            aria-errormessage={this.props['aria-errormessage']}
            aria-invalid={this.props['aria-invalid']}
            aria-required={this.props['aria-required']}
            onBlur={() => this.foundation.handleCurrentActiveIndexChange(index, "blur")}
            onFocus={() => this.foundation.handleCurrentActiveIndexChange(index, "focus")}
            onPaste={e => this.foundation.handlePaste(e.nativeEvent, index)}
            onKeyDown={e => {
                this.foundation.handleKeyDownOnSingleInput(e.nativeEvent, index);
            }}
            onChange={(v, e) => {
                // 检查是否在输入法组合状态（中文输入法等）
                // 原生 InputEvent 有 isComposing 属性，表示是否处于组合输入中
                const nativeEvent = e.nativeEvent;
                if (nativeEvent && 'isComposing' in nativeEvent && (nativeEvent as InputEvent).isComposing) {
                    return;
                }
                const userInputChar = v[v.length - 1];
                if (this.foundation.validateValue(userInputChar)) {
                    this.foundation.completeSingleInput(index, userInputChar);
                }
            }}/>;
    }


    render() {
        const inputElements: ReactElement<any>[] = [];
        for (let i = 0; i < this.props.count; i++) {
            inputElements.push(this.renderSingleInput(i));
        }
        return <div ref={this.wrapperRef} className={cls(`${cssClasses.PREFIX}-wrapper`, this.props.className)} style={this.props.style} onBlur={this.handleBlur}>
            {inputElements}
            <AgentComponent
                adapter={{
                    type: 'pin-code',
                    getElement: () => this.wrapperRef.current,
                    getMeta: () => ({
                        label: this.props['aria-label'] || undefined,
                        secret: true,
                        disabled: Boolean(this.props.disabled),
                    }),
                    getState: () => ({
                        value: this.state.valueList.join(''),
                        count: this.props.count,
                    }),
                    actions: {
                        setValue: {
                            description: 'Fill pin code digits/characters',
                            inputSchema: {
                                type: 'object',
                                properties: { value: { type: 'string' } },
                                required: ['value'],
                            },
                            execute: input => {
                                if (this.props.disabled) {
                                    throw new Error('PinCode is disabled.');
                                }
                                const raw = String(input.value ?? '');
                                const count = this.props.count ?? 6;
                                const chars = raw.slice(0, count).split('');
                                for (const ch of chars) {
                                    if (!this.foundation.validateValue(ch)) {
                                        throw new Error(`Invalid PinCode character "${ch}".`);
                                    }
                                }
                                if (!('value' in this.props)) {
                                    this.foundation.updateValueList(chars);
                                }
                                const joined = chars.join('');
                                this.props.onChange?.(joined);
                                if (chars.length >= count) {
                                    this.props.onComplete?.(joined);
                                }
                            },
                        },
                        clear: {
                            description: 'Clear pin code',
                            execute: () => {
                                if (this.props.disabled) {
                                    throw new Error('PinCode is disabled.');
                                }
                                if (!('value' in this.props)) {
                                    this.foundation.updateValueList([]);
                                }
                                this.props.onChange?.('');
                            },
                        },
                    },
                }}
            />
        </div>;
    }


}

export default PinCode;
