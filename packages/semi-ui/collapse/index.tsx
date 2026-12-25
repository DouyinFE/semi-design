import React, { CSSProperties } from 'react';
import cls from 'classnames';
import PropTypes from 'prop-types';
import { cssClasses, strings } from '@douyinfe/semi-foundation/collapse/constants';
import CollapseFoundation, {
    ArgsType,
    CollapseAdapter,
    CollapseProps,
    CollapseState,
} from '@douyinfe/semi-foundation/collapse/foundation';
import BaseComponent from '../_base/baseComponent';
import CollapsePanel from './item';
import '@douyinfe/semi-foundation/collapse/collapse.scss';
import { noop } from '@douyinfe/semi-foundation/utils/function';
import { isEqual } from 'lodash';
import CollapseContext from './collapse-context';
import { getDefaultPropsFromGlobalConfig } from '../_utils';
import { AgentComponent } from '@ui-connect/core';
import { createSyntheticAgentEvent, extractAgentText } from '../_utils/agent';

export type { CollapsePanelProps } from './item';

export interface CollapseReactProps extends CollapseProps {
    expandIcon?: React.ReactNode;
    collapseIcon?: React.ReactNode;
    children?: React.ReactNode;
    style?: CSSProperties;
    onChange?: (activeKey: CollapseProps['activeKey'], e: React.MouseEvent) => void;
    lazyRender?: boolean
}


export type { CollapseState };

class Collapse extends BaseComponent<CollapseReactProps, CollapseState> {
    static Panel = CollapsePanel;

    static propTypes = {
        activeKey: PropTypes.oneOfType([PropTypes.string, PropTypes.array]),
        defaultActiveKey: PropTypes.oneOfType([PropTypes.string, PropTypes.array]),
        accordion: PropTypes.bool,
        clickHeaderToExpand: PropTypes.bool,
        onChange: PropTypes.func,
        expandIcon: PropTypes.node,
        collapseIcon: PropTypes.node,
        style: PropTypes.object,
        className: PropTypes.string,
        keepDOM: PropTypes.bool,
        motion: PropTypes.oneOfType([PropTypes.bool, PropTypes.func, PropTypes.object]),
        expandIconPosition: PropTypes.oneOf(strings.iconPosition),
        lazyRender: PropTypes.bool,
    };

    static __SemiComponentName__ = 'Collapse';

    static defaultProps = getDefaultPropsFromGlobalConfig(Collapse.__SemiComponentName__, {
        defaultActiveKey: '',
        clickHeaderToExpand: true,
        onChange: noop,
        expandIconPosition: 'right',
        lazyRender: false,
    });

    constructor(props: CollapseReactProps) {
        super(props);
        this.foundation = new CollapseFoundation(this.adapter);
        const initKeys = this.foundation.initActiveKey();
        this.state = {
            activeSet: new Set(initKeys),
        };
        this.onChange = this.onChange.bind(this);
    }

    get adapter(): CollapseAdapter {
        return {
            ...super.adapter,
            handleChange: (activeKey: CollapseProps['activeKey'], e: React.MouseEvent) => this.props.onChange(activeKey, e),
            addActiveKey: (activeSet: CollapseState['activeSet']) => this.setState({ activeSet }),
        };
    }

    static getDerivedStateFromProps(props: CollapseReactProps, state: CollapseState) {
        if (props.activeKey) {
            const keys = Array.isArray(props.activeKey) ? props.activeKey : [props.activeKey];
            const newSet = new Set(keys);
            if (!isEqual(newSet, state.activeSet)) {
                return {
                    ...state,
                    activeSet: newSet,
                };
            }
            return state;
        }
        return state;
    }

    componentWillUnmount() {
        this.foundation.destroy();
    }

    wrapperRef = React.createRef<HTMLDivElement>();

    onChange = (activeKey: string, e: React.MouseEvent) => {
        this.foundation.handleChange(activeKey, e);
    };

    render() {
        const {
            defaultActiveKey,
            lazyRender,
            accordion,
            style,
            motion,
            className,
            keepDOM,
            expandIconPosition,
            expandIcon,
            collapseIcon,
            children,
            clickHeaderToExpand,
            ...rest
        } = this.props;
        const clsPrefix = cls(cssClasses.PREFIX, className);
        const { activeSet } = this.state;
        const collectPanelItems = (): Record<string, unknown>[] => {
            const items: Record<string, unknown>[] = [];
            React.Children.forEach(children, child => {
                if (React.isValidElement(child)) {
                    const p = child.props as { itemKey?: string; header?: React.ReactNode; disabled?: boolean };
                    if (p.itemKey !== undefined) {
                        items.push({
                            key: p.itemKey,
                            label: extractAgentText(p.header) ?? String(p.itemKey),
                            expanded: activeSet.has(p.itemKey),
                            ...(p.disabled ? { disabled: true } : {}),
                        });
                    }
                }
            });
            return items;
        };

        return (
            <div ref={this.wrapperRef} className={clsPrefix} style={style} {...this.getDataAttr(this.props)}>
                <CollapseContext.Provider
                    value={{
                        activeSet,
                        expandIcon,
                        collapseIcon,
                        clickHeaderToExpand,
                        keepDOM,
                        expandIconPosition,
                        onClick: this.onChange,
                        motion,
                        lazyRender,
                    }}
                >
                    {children}
                </CollapseContext.Provider>
                <AgentComponent
                    adapter={{
                        type: 'collapse',
                        getElement: () => this.wrapperRef.current,
                        getState: () => ({
                            activeKeys: Array.from(this.state.activeSet),
                        }),
                        getItems: collectPanelItems,
                        actions: {
                            toggle: {
                                description: 'Expand or collapse a panel by key',
                                inputSchema: {
                                    type: 'object',
                                    properties: {
                                        key: { type: 'string' },
                                    },
                                    required: ['key'],
                                },
                                execute: input => {
                                    const targetKey = String(input.key ?? '');
                                    const items = collectPanelItems();
                                    const matched = items.find(
                                        item => item.key === targetKey || item.label === targetKey
                                    );
                                    const resolvedKey = matched ? String(matched.key) : targetKey;
                                    if (matched?.disabled) {
                                        throw new Error(`Collapse panel "${targetKey}" is disabled.`);
                                    }
                                    this.foundation.handleChange(resolvedKey, createSyntheticAgentEvent(this.wrapperRef.current));
                                },
                            },
                        },
                    }}
                />
            </div>
        );
    }
}

export default Collapse;
