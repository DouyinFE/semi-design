import React, { isValidElement, MouseEvent, ReactNode } from 'react';
import cls from 'classnames';
import PropTypes from 'prop-types';
import { cssClasses, strings } from '@douyinfe/semi-foundation/tabs/constants';
import isNullOrUndefined from '@douyinfe/semi-foundation/utils/isNullOrUndefined';
import { getUuidShort } from '@douyinfe/semi-foundation/utils/uuid';
import TabsFoundation, { TabsAdapter } from '@douyinfe/semi-foundation/tabs/foundation';
import { isEqual, pick } from 'lodash';
import BaseComponent from '../_base/baseComponent';
import '@douyinfe/semi-foundation/tabs/tabs.scss';

import TabBar from './TabBar';
import TabPane from './TabPane';
import TabItem from './TabItem';
import TabsContext from './tabs-context';
import { PlainTab, TabBarProps, TabsProps } from './interface';
import { getDefaultPropsFromGlobalConfig } from "../_utils";
import { AgentComponent } from '@ui-connect/core';
import { createSyntheticAgentEvent, extractAgentText } from '../_utils/agent';

const panePickKeys = ['className', 'style', 'disabled', 'itemKey', 'tab', 'icon', 'closable'];

export * from './interface';

export interface TabsState {
    tabsId?: string;
    activeKey: string;
    panes: Array<PlainTab>;
    prevActiveKey: string | null;
    forceDisableMotion: boolean
}

class Tabs extends BaseComponent<TabsProps, TabsState> {
    static TabPane = TabPane;
    static TabItem = TabItem;

    static propTypes = {
        activeKey: PropTypes.string,
        className: PropTypes.string,
        collapsible: PropTypes.oneOfType([PropTypes.bool, PropTypes.oneOf(['auto'])]),
        contentStyle: PropTypes.oneOfType([PropTypes.object]),
        defaultActiveKey: PropTypes.string,
        keepDOM: PropTypes.bool,
        lazyRender: PropTypes.bool,
        onChange: PropTypes.func,
        onTabClick: PropTypes.func,
        renderTabBar: PropTypes.func,
        showRestInDropdown: PropTypes.bool,
        size: PropTypes.oneOf(strings.SIZE),
        style: PropTypes.object,
        tabBarClassName: PropTypes.string,
        tabBarExtraContent: PropTypes.node,
        tabBarStyle: PropTypes.object,
        tabList: PropTypes.array,
        tabPaneMotion: PropTypes.bool,
        tabPosition: PropTypes.oneOf(strings.POSITION_MAP),
        type: PropTypes.oneOf(strings.TYPE_MAP),
        onTabClose: PropTypes.func,
        preventScroll: PropTypes.bool,
        more: PropTypes.oneOfType([PropTypes.number, PropTypes.object]),
        arrowPosition: PropTypes.string,
        renderArrow: PropTypes.func,
        dropdownProps: PropTypes.object,
    };
    static __SemiComponentName__ = "Tabs";
    static defaultProps: TabsProps = getDefaultPropsFromGlobalConfig(Tabs.__SemiComponentName__, {
        children: [],
        collapsible: false,
        keepDOM: true,
        lazyRender: false,
        onChange: () => undefined,
        onTabClick: () => undefined,
        size: 'large',
        tabPaneMotion: true,
        tabPosition: 'top',
        type: 'line',
        onTabClose: () => undefined,
        showRestInDropdown: true,
        arrowPosition: "both",
    });

    foundation: TabsFoundation;

    constructor(props: TabsProps) {
        super(props);
        this.foundation = new TabsFoundation(this.adapter);
        this.state = {
            activeKey: this.foundation.getDefaultActiveKey(),
            panes: this.getPanes(),
            prevActiveKey: null,
            forceDisableMotion: false
        };
    }

    componentDidMount(): void {
        super.componentDidMount();
        // Generate IDs after hydration so server and initial client markup match.
        this.setState({ tabsId: getUuidShort({ prefix: 'semi-tabs' }) });
    }

    get adapter(): TabsAdapter<TabsProps, TabsState> {
        return {
            ...super.adapter,
            collectPane: (): void => {
                const panes = this.getPanes();
                this.setState({ panes });
            },
            collectActiveKey: (): void => {
                const { tabList, children, activeKey: propsActiveKey } = this.props;
                if (typeof propsActiveKey !== 'undefined') {
                    return;
                }
                const { activeKey } = this.state;
                const panes = this.getPanes();
                if (panes.findIndex(p => p.itemKey === activeKey) === -1) {
                    if (panes.length > 0) {
                        this.setState({ activeKey: panes.find(pane => !pane.disabled)?.itemKey ?? '' });
                    } else {
                        this.setState({ activeKey: '' });
                    }
                }

            },
            notifyTabClick: (activeKey: string, event: MouseEvent<HTMLDivElement>): void => {
                this.props.onTabClick(activeKey, event);
            },
            notifyChange: (activeKey: string): void => {
                this.props.onChange(activeKey);
            },
            setNewActiveKey: (activeKey: string): void => {
                this.setState({ activeKey });
            },
            getDefaultActiveKeyFromChildren: (): string => {
                const { tabList, children } = this.props;
                let activeKey = '';
                const list = tabList ? tabList : React.Children.toArray(children).map((child) => isValidElement(child) ? child.props : null);
                list.forEach(item => {
                    if (item && !activeKey && !item.disabled) {
                        activeKey = item.itemKey;
                    }
                });
                return activeKey;
            },
            notifyTabDelete: (tabKey: string) => {
                this.props.onTabClose && this.props.onTabClose(tabKey);
            }
        };
    }

    static getDerivedStateFromProps(props: TabsProps, state: TabsState): Partial<TabsState> {
        const states: Partial<TabsState> = {};
        if (!isNullOrUndefined(props.activeKey) && props.activeKey !== state.activeKey) {
            state.prevActiveKey = state.activeKey;
            states.activeKey = props.activeKey;
        }
        return states;
    }


    componentDidUpdate(prevProps: TabsProps, prevState: TabsState): void {
        // Panes state acts on tab bar, no need to compare TabPane children
        const prevChildrenProps = React.Children.toArray(prevProps.children).map((child) =>
            pick(isValidElement(child) ? child.props : null, panePickKeys)
        );
        const nowChildrenProps = React.Children.toArray(this.props.children).map((child) =>
            pick(isValidElement(child) ? child.props : null, panePickKeys)
        );

        const isTabListType = this.props.tabList || prevProps.tabList;

        if (!isEqual(this.props.tabList, prevProps.tabList)) {
            this.foundation.handleTabListChange();
        }

        if (prevState.activeKey !== this.state.activeKey && prevState.activeKey !== this.state.prevActiveKey) {
            this.setState({ prevActiveKey: prevState.activeKey });
        }

        if (prevProps.activeKey !== this.props.activeKey) {
            const newAddedPanelItemKey = (() => {
                const prevItemKeys = new Set(prevChildrenProps.map(p => p.itemKey));
                return nowChildrenProps.map(p => p.itemKey).filter(itemKey => !prevItemKeys.has(itemKey));
            })();
            this.setState({ forceDisableMotion: newAddedPanelItemKey.includes(this.props.activeKey) });
        }


        // children变化，tabList方式使用时，啥也不用做
        // children变化，非tabList方式使用，需要重新取activeKey。TabPane可能是异步更新的，若不重新取，未设activeKey时，第一个不会自动激活
        // children changed: do nothing in tabList case
        // children changed: recalc activeKey. TabPane could be updated async. If not recalc the first panel will not be activated
        if (!isEqual(prevChildrenProps, nowChildrenProps) && !isTabListType) {
            this.foundation.handleTabPanesChange();
        }
    }

    wrapperRef = React.createRef<HTMLDivElement>();

    getPanes = (): PlainTab[] => {
        const { tabList, children } = this.props;
        if (Array.isArray(tabList) && tabList.length) {
            return tabList;
        }
        return React.Children.map(children, (child: any) => {
            if (child) {
                const { tab, icon, disabled, itemKey, closable } = child.props;
                return { tab, icon, disabled, itemKey, closable };
            }
            return undefined;
        });
    };

    onTabClick = (activeKey: string, event: MouseEvent<HTMLDivElement>): void => {
        this.foundation.handleTabClick(activeKey, event);
    };

    getActiveItem = (): ReactNode | ReactNode[] => {
        const { activeKey } = this.state;
        const { children, tabList } = this.props;
        if (tabList || !Array.isArray(children)) {
            return children;
        }
        return React.Children.toArray(children).filter((pane) => {
            if (isValidElement(pane) && pane.type && (pane.type as any).isTabPane) {
                return pane.props.itemKey === activeKey;
            }
            return true;
        });
    };

    deleteTabItem = (tabKey: string, event: MouseEvent<HTMLDivElement>) => {
        event.stopPropagation();
        this.foundation.handleTabDelete(tabKey);
    }

    render(): ReactNode {
        const {
            children,
            className,
            collapsible,
            contentStyle,
            keepDOM,
            lazyRender,
            renderTabBar,
            showRestInDropdown,
            size,
            style,
            tabBarClassName,
            tabBarExtraContent,
            tabBarStyle,
            tabPaneMotion,
            tabPosition,
            type,
            more,
            onVisibleTabsChange,
            visibleTabsStyle,
            arrowPosition,
            renderArrow,
            dropdownProps,
            tabList,
            ...restProps
        } = this.props;
        const { panes, activeKey, tabsId } = this.state;
        const tabWrapperCls = cls(className, {
            [cssClasses.TABS]: true,
            [`${cssClasses.TABS}-${tabPosition}`]: tabPosition,
        });

        const tabContentCls = cls({
            [cssClasses.TABS_CONTENT]: true,
            [`${cssClasses.TABS_CONTENT}-${tabPosition}`]: tabPosition,
        });

        const tabBarProps = {
            activeKey,
            className: tabBarClassName,
            collapsible,
            list: panes,
            onTabClick: this.onTabClick,
            showRestInDropdown,
            size,
            style: tabBarStyle,
            tabBarExtraContent,
            tabPosition,
            type,
            deleteTabItem: this.deleteTabItem,
            handleKeyDown: this.foundation.handleKeyDown,
            more,
            onVisibleTabsChange,
            visibleTabsStyle,
            arrowPosition,
            renderArrow,
            dropdownProps,
        } as TabBarProps;

        const tabBar = renderTabBar ? renderTabBar(tabBarProps, TabBar) : <TabBar {...tabBarProps} />;
        const content = keepDOM ? children : this.getActiveItem();

        return (
            <div ref={this.wrapperRef} className={tabWrapperCls} style={style} {...this.getDataAttr(restProps)}>
                <TabsContext.Provider
                    value={{
                        tabsId,
                        keepDOM,
                        isTabList: Boolean(tabList),
                        activeKey,
                        lazyRender,
                        panes,
                        tabPaneMotion,
                        tabPosition,
                        prevActiveKey: this.state.prevActiveKey,
                        forceDisableMotion: this.state.forceDisableMotion
                    }}
                >
                    {tabBar}
                    <div
                        role={tabList ? 'tabpanel' : undefined}
                        id={tabList && tabsId ? `${tabsId}-panel-${activeKey}` : undefined}
                        aria-labelledby={tabList && tabsId ? `${tabsId}-tab-${activeKey}` : undefined}
                        className={tabContentCls}
                        style={{ ...contentStyle }}
                    >
                        {content}
                    </div>
                </TabsContext.Provider>
                <AgentComponent
                    adapter={{
                        type: 'tabs',
                        getElement: () => this.wrapperRef.current,
                        getState: () => ({
                            activeKey: this.state.activeKey,
                        }),
                        getItems: () =>
                            (this.state.panes || []).map(pane => ({
                                key: pane.itemKey,
                                label: extractAgentText(pane.tab) ?? String(pane.itemKey ?? ''),
                                ...(pane.disabled ? { disabled: true } : {}),
                            })),
                        actions: {
                            setActiveKey: {
                                description: 'Switch to a tab by its key',
                                inputSchema: {
                                    type: 'object',
                                    properties: {
                                        key: { type: 'string' },
                                    },
                                    required: ['key'],
                                },
                                execute: input => {
                                    const targetKey = String(input.key ?? '');
                                    const matched = (this.state.panes || []).find(
                                        pane =>
                                            pane.itemKey === targetKey ||
                                            extractAgentText(pane.tab) === targetKey
                                    );
                                    if (!matched) {
                                        throw new Error(`Tab "${targetKey}" not found.`);
                                    }
                                    if (matched.disabled) {
                                        throw new Error(`Tab "${targetKey}" is disabled.`);
                                    }
                                    this.foundation.handleTabClick(matched.itemKey, createSyntheticAgentEvent(this.wrapperRef.current));
                                },
                            },
                        },
                    }}
                />
            </div>
        );
    }
}

export default Tabs;
