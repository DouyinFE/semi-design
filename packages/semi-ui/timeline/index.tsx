import React, { PureComponent } from 'react';
import cls from 'classnames';
import PropTypes from 'prop-types';
import '@douyinfe/semi-foundation/timeline/timeline.scss';
import { cssClasses, strings } from '@douyinfe/semi-foundation/timeline/constants';
import getDataAttr from '@douyinfe/semi-foundation/utils/getDataAttr';
import ConfigContext from '../configProvider/context';
import Item, { TimelineItemProps } from './item';
import { AgentComponent } from '@ui-connect/core';
import { extractAgentText } from '../_utils/agent';

export type { TimelineItemProps } from './item';

export interface Data extends TimelineItemProps {
    content: React.ReactNode
}

export interface TimelineProps extends Pick<React.AriaAttributes, 'aria-label'> {
    mode?: 'left' | 'right' | 'center' | 'alternate';
    className?: string;
    style?: React.CSSProperties;
    dataSource?: Data[];
    children?: React.ReactNode
}

const prefixCls = cssClasses.PREFIX;

class Timeline extends PureComponent<TimelineProps> {
    static contextType = ConfigContext;
    static Item = Item;
    static propTypes = {
        mode: PropTypes.oneOf(strings.MODE),
        className: PropTypes.string,
        style: PropTypes.object,
        dataSource: PropTypes.array,
    };
    static defaultProps = {
        mode: 'left',
    };

    rootRef = React.createRef<HTMLUListElement>();

    getPosCls = (ele: React.ReactElement, idx: number) => {
        const { mode } = this.props;
        if (mode === 'alternate') {
            if (ele.props.position) {
                return `${prefixCls}-item-${ele.props.position}`;
            }
            return idx % 2 === 0 ? `${prefixCls}-item-left` : `${prefixCls}-item-right`;
        }
        if (mode === 'center') {
            if (ele.props.position) {
                return `${prefixCls}-item-${ele.props.position}`;
            }
            return `${prefixCls}-item-left`;
        }
        if (mode === 'left' || mode === 'right') {
            return `${prefixCls}-item-${mode}`;
        }
        if (ele.props.position) {
            return `${prefixCls}-item-${ele.props.position}`;
        }
        return '';
    };

    addClassName = (items: React.ReactNode) => React.Children.map(items, (ele, idx) => {
        if (React.isValidElement(ele)) {
            return React.cloneElement(ele, {
                // @ts-ignore
                className: cls(
                    ele.props.className,
                    this.getPosCls(ele, idx)
                ),
            });
        }
        return ele;
    });

    render() {
        const { children, className, style, mode, dataSource, ...rest } = this.props;
        const classString = cls(
            prefixCls,
            className,
            { [`${prefixCls}-${mode}`]: mode }
        );
        let childrenList;
        if (dataSource && dataSource.length) {
            const items = dataSource.map(
                (item, index) => <Item key={`timeline-item-${index}`} {...item}>{item.content}</Item>
            );
            childrenList = this.addClassName(items);
        }
        const items = childrenList || this.addClassName(children);

        return (
            <ul ref={this.rootRef} aria-label={this.props['aria-label']} style={style} className={classString} {...getDataAttr(rest)}>
                {items}
                <AgentComponent
                    adapter={{
                        type: 'timeline',
                        getElement: () => this.rootRef.current,
                        getMeta: () => ({
                            label: this.props['aria-label'] || undefined,
                        }),
                        getState: () => ({
                            mode: this.props.mode,
                            count: Array.isArray(this.props.dataSource) && this.props.dataSource.length > 0
                                ? this.props.dataSource.length
                                : React.Children.count(this.props.children),
                        }),
                        getItems: () => {
                            if (Array.isArray(this.props.dataSource) && this.props.dataSource.length > 0) {
                                return this.props.dataSource.map((item, index) => ({
                                    index,
                                    time: extractAgentText(item.time),
                                    content: extractAgentText(item.content),
                                    type: item.type,
                                }));
                            }
                            return React.Children.toArray(this.props.children).map((child: any, index) => ({
                                index,
                                time: React.isValidElement(child) ? extractAgentText((child.props as any)?.time) : undefined,
                                content: React.isValidElement(child)
                                    ? extractAgentText((child.props as any)?.children)
                                    : extractAgentText(child),
                                type: React.isValidElement(child) ? (child.props as any)?.type : undefined,
                            }));
                        },
                    }}
                />
            </ul>
        );
    }
}

export default Timeline;