import React from 'react';
import PropTypes from 'prop-types';
import classnames from 'classnames';
import { checkboxGroupClasses as css, strings } from '@douyinfe/semi-foundation/checkbox/constants';
import CheckboxGroupFoundation, { CheckboxGroupAdapter } from '@douyinfe/semi-foundation/checkbox/checkboxGroupFoundation';
import BaseComponent from '../_base/baseComponent';
import { Context } from './context';
import { isEqual } from 'lodash';
import Checkbox, { CheckboxEvent } from './checkbox';
import { AgentComponent } from '@ui-connect/core';
import { extractAgentText, resolveAgentOption } from '../_utils/agent';

export type CheckboxDirection = 'horizontal' | 'vertical';
export type CheckboxType = 'default' | 'card' | 'pureCard';

export type CheckboxGroupProps = {
    'aria-describedby'?: React.AriaAttributes['aria-describedby'];
    'aria-errormessage'?: React.AriaAttributes['aria-errormessage'];
    'aria-invalid'?: React.AriaAttributes['aria-invalid'];
    'aria-labelledby'?: React.AriaAttributes['aria-labelledby'];
    'aria-required'?: React.AriaAttributes['aria-required'];
    defaultValue?: any[];
    disabled?: boolean;
    name?: string;
    options?: any[];
    value?: any[];
    onChange?: (value: any[]) => void;
    onBlur?: React.FocusEventHandler<HTMLDivElement>;
    children?: React.ReactNode;
    prefixCls?: string;
    direction?: CheckboxDirection;
    style?: React.CSSProperties;
    className?: string;
    type?: CheckboxType;
    id?: string;
    'aria-label'?: React.AriaAttributes['aria-label']
};

export type CheckboxGroupState = {
    value?: any[]
};
class CheckboxGroup extends BaseComponent<CheckboxGroupProps, CheckboxGroupState> {

    static propTypes = {
        'aria-describedby': PropTypes.string,
        'aria-errormessage': PropTypes.string,
        'aria-invalid': PropTypes.bool,
        'aria-labelledby': PropTypes.string,
        'aria-required': PropTypes.bool,
        defaultValue: PropTypes.array,
        disabled: PropTypes.bool,
        name: PropTypes.string,
        options: PropTypes.array,
        value: PropTypes.array,
        onChange: PropTypes.func,
        onBlur: PropTypes.func,
        children: PropTypes.node,
        prefixCls: PropTypes.string,
        direction: PropTypes.oneOf<CheckboxGroupProps['direction']>(strings.DIRECTION_SET),
        className: PropTypes.string,
        type: PropTypes.oneOf([strings.TYPE_DEFAULT, strings.TYPE_CARD, strings.TYPE_PURECARD]),
        style: PropTypes.object,
    };

    static defaultProps: Partial<CheckboxGroupProps> = {
        disabled: false,
        onChange: () => {},
        type: strings.TYPE_DEFAULT,
        defaultValue: [] as any,
        direction: strings.DEFAULT_DIRECTION,
    };

    get adapter(): CheckboxGroupAdapter {
        return {
            ...super.adapter,
            updateGroupValue: value => {
                this.setState({ value });
            },
            notifyChange: value => {
                this.props.onChange && this.props.onChange(value);
            },
        };
    }

    foundation: CheckboxGroupFoundation;
    wrapperRef: React.RefObject<HTMLDivElement>;
    constructor(props: CheckboxGroupProps) {
        super(props);
        this.state = {
            value: props.value || props.defaultValue,
        };
        this.wrapperRef = React.createRef();
        this.foundation = new CheckboxGroupFoundation(this.adapter);
        this.onChange = this.onChange.bind(this);
    }

    componentDidMount() {
        this.foundation.init();
    }

    componentDidUpdate(prevProps: CheckboxGroupProps) {
        if (!isEqual(prevProps.value, this.props.value)) {
            this.foundation.handlePropValueChange(this.props.value);
        }
    }

    componentWillUnmount() {
        this.foundation.destroy();
    }

    onChange(evt: CheckboxEvent) {
        this.foundation.handleChange(evt);
    }

    handleBlur = (event: React.FocusEvent<HTMLDivElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) {
            this.props.onBlur?.(event);
        }
    };

    render() {
        const { children, options, prefixCls, direction, className, id, style, type, disabled } = this.props;

        const isPureCardType = type === strings.TYPE_PURECARD;
        const isCardType = type === strings.TYPE_CARD || isPureCardType;

        const prefix = prefixCls || css.PREFIX;
        const prefixClsDisplay = classnames({
            [prefix as string]: true,
            [`${prefix }-wrapper`]: true,
            [`${prefix }-${ direction}`]: direction,
            [`${prefix}-${direction}-cardType`]: direction && isCardType,
            [`${prefix}-${direction}-pureCardType`]: direction && isPureCardType,
        }, className);

        const realValue = this.state.value.slice();

        let inner;

        if (options) {
            inner = (options || []).map((option, index) => {
                if (typeof option === 'string') {
                    return (
                        <Checkbox
                            role="listitem"
                            key={index}
                            disabled={this.props.disabled}
                            value={option}
                            prefixCls={prefixCls}
                        >
                            {option}
                        </Checkbox>
                    );
                } else {
                    return (
                        <Checkbox
                            role="listitem"
                            key={index}
                            disabled={option.disabled || this.props.disabled}
                            value={option.value}
                            prefixCls={prefixCls}
                            extra={option.extra}
                            className={option.className}
                            style={option.style}
                            onChange={option.onChange}
                        >
                            {option.label}
                        </Checkbox>
                    );
                }
            });
        } else if (children) {
            inner = (React.Children.toArray(children) as React.ReactElement<any>[]).map(itm => React.cloneElement(itm, { role: 'listitem' }));
        }

        return (
            <Context.Provider
                value={{
                    checkboxGroup: {
                        onChange: this.onChange,
                        value: realValue,
                        disabled: this.props.disabled,
                        name: this.foundation.getFormatName(),
                        isCardType,
                        isPureCardType,
                    },
                }}
            >
                <div
                    ref={this.wrapperRef}
                    id={id}
                    // Keep option-text clicks inside the group before Checkbox focuses its input.
                    tabIndex={this.props.disabled ? undefined : -1}
                    onBlur={this.handleBlur}
                    role="list"
                    aria-label={this.props['aria-label']}
                    className={prefixClsDisplay}
                    style={style}
                    aria-labelledby={this.props['aria-labelledby']}
                    aria-describedby={this.props['aria-describedby']}
                    {...this.getDataAttr(this.props)}
                    // aria-errormessage={this.props['aria-errormessage']}
                    // aria-invalid={this.props['aria-invalid']}
                    // aria-required={this.props['aria-required']}
                >
                    {inner}
                </div>
                <AgentComponent getAdapter={this.getAgentAdapter} />
            </Context.Provider>
        );
    }

    collectAgentItems = (): Array<{ value: unknown; label: string; disabled?: boolean }> => {
        const { options, children } = this.props;
        if (Array.isArray(options)) {
            return options.map(opt => {
                if (typeof opt === 'string') {
                    return { value: opt, label: opt };
                }
                return {
                    value: opt.value,
                    label: extractAgentText(opt.label) ?? String(opt.value ?? ''),
                    ...(opt.disabled ? { disabled: true } : {}),
                };
            });
        }
        const items: Array<{ value: unknown; label: string; disabled?: boolean }> = [];
        const walk = (nodes: React.ReactNode): void => {
            React.Children.forEach(nodes, child => {
                if (!React.isValidElement(child)) {
                    return;
                }
                const p = child.props as { value?: unknown; children?: React.ReactNode; disabled?: boolean };
                const innerType = (child.type as any)?.type ?? child.type;
                const isCheckbox =
                    child.type === Checkbox ||
                    innerType === Checkbox ||
                    (child.type as any)?.elementType === 'Checkbox' ||
                    innerType?.elementType === 'Checkbox';
                if (isCheckbox && 'value' in p) {
                    items.push({
                        value: p.value,
                        label: extractAgentText(p.children) ?? String(p.value ?? ''),
                        ...(p.disabled ? { disabled: true } : {}),
                    });
                    return;
                }
                if (p?.children) {
                    walk(p.children);
                }
            });
        };
        walk(children);
        return items;
    };

    getAgentAdapter = () => ({
        type: 'checkbox-group',
        getElement: () => this.wrapperRef.current,
        getMeta: () => ({
            label: this.props['aria-label'],
            disabled: Boolean(this.props.disabled),
        }),
        getState: () => ({
            value: Array.isArray(this.state.value) ? [...this.state.value] : [],
        }),
        getItems: this.collectAgentItems,
        actions: {
            setValue: {
                description: 'Set the selected values for this checkbox group',
                inputSchema: {
                    type: 'object' as const,
                    properties: {
                        value: {
                            type: 'array' as const,
                            items: {
                                type: ['string', 'number'] as const,
                                description: 'Option value (string or number) or label',
                            },
                        },
                    },
                    required: ['value'],
                },
                execute: (input: Record<string, unknown>) => {
                    if (this.props.disabled) {
                        throw new Error('CheckboxGroup is disabled.');
                    }
                    if (!Array.isArray(input.value)) {
                        throw new Error('value must be an array.');
                    }
                    const items = this.collectAgentItems();
                    const currentValues = Array.isArray(this.state.value) ? this.state.value : [];
                    const nextValues: unknown[] = [];
                    for (const target of input.value) {
                        const matched = resolveAgentOption(
                            items,
                            target,
                            item => item.value,
                            item => item.label,
                            'Checkbox option'
                        );
                        if (!matched) {
                            throw new Error(`Checkbox option "${String(target)}" not found.`);
                        }
                        if (matched.disabled && !currentValues.includes(matched.value)) {
                            throw new Error(`Checkbox option "${matched.label}" is disabled.`);
                        }
                        if (!nextValues.includes(matched.value)) {
                            nextValues.push(matched.value);
                        }
                    }
                    for (const item of items) {
                        if (item.disabled && currentValues.includes(item.value) && !nextValues.includes(item.value)) {
                            throw new Error(`Checkbox option "${item.label}" is disabled and cannot be unchecked.`);
                        }
                    }
                    if (!('value' in this.props)) {
                        this.setState({ value: nextValues });
                    }
                    this.props.onChange?.(nextValues);
                },
            },
        },
    });
}

export default CheckboxGroup;
