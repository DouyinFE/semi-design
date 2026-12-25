import React from 'react';
import BaseComponent from '../_base/baseComponent';
import cls from 'classnames';
import PropTypes from 'prop-types';
import { throttle } from 'lodash';
import { cssClasses } from '@douyinfe/semi-foundation/backtop/constants';
import BackTopFoundation, { BackTopAdapter } from '@douyinfe/semi-foundation/backtop/foundation';

import '@douyinfe/semi-foundation/backtop/backtop.scss';
import IconButton from '../iconButton';
import { IconChevronUp } from '@douyinfe/semi-icons';
import { getDefaultPropsFromGlobalConfig } from "../_utils";
import { AgentComponent } from "@ui-connect/core";
import { createSyntheticAgentEvent } from "../_utils/agent";

const prefixCls = cssClasses.PREFIX;

const getDefaultTarget = () => window;

export interface BackTopProps {
    target?: () => any;
    visibilityHeight?: number;
    duration?: number;
    onClick?: (e: React.MouseEvent) => void;
    style?: React.CSSProperties;
    className?: string;
    children?: React.ReactNode | undefined
}

export interface BackTopState {
    visible?: boolean
}


export default class BackTop extends BaseComponent<BackTopProps, BackTopState> {

    static __SemiComponentName__ = "BackTop";

    static defaultProps = getDefaultPropsFromGlobalConfig(BackTop.__SemiComponentName__, {
        visibilityHeight: 400,
        target: getDefaultTarget,
        duration: 450,
    })

    static propTypes = {
        target: PropTypes.func,
        visibilityHeight: PropTypes.number,
        duration: PropTypes.number,
        onClick: PropTypes.func,
        style: PropTypes.object,
        className: PropTypes.string,
    };

    handler: ReturnType<typeof throttle>;
    rootRef = React.createRef<HTMLDivElement>();

    constructor(props: BackTopProps) {
        super(props);
        this.state = {
            visible: false
        };
        this.foundation = new BackTopFoundation(this.adapter);
    }

    componentDidMount() {
        this.foundation.init();
        this.handler = throttle(this.handleClick, this.props.duration ?? BackTop.defaultProps.duration);
    }

    componentDidUpdate(prevProps: BackTopProps) {
        this.foundation.updateTarget();
        if (prevProps.visibilityHeight !== this.props.visibilityHeight) {
            this.foundation.handleScroll();
        }
    }

    componentWillUnmount() {
        this.handler.cancel();
        this.foundation.destroy();
    }

    get adapter(): BackTopAdapter {
        return {
            ...super.adapter,
            updateVisible: (visible: boolean) => {
                this.setState({ visible });
            },
            notifyClick: (e: React.MouseEvent) => {
                this.props.onClick && this.props.onClick(e);
            },
            targetIsWindow: (target: any) => target === window,
            isWindowUndefined: () => window === undefined,
            targetScrollToTop: (targetNode: any, scrollTop: number) => {
                if (targetNode === window) {
                    document.body.scrollTop = scrollTop;
                    document.documentElement.scrollTop = scrollTop;
                } else {
                    targetNode.scrollTop = scrollTop;
                }
            }
        };
    }

    handleClick(e: React.MouseEvent<HTMLDivElement>) {
        this.foundation.onClick(e);
    }

    renderDefault() {
        return <IconButton theme="light" icon={<IconChevronUp />} data-agent-ignore="true" />;
    }

    render() {
        const { children, className, style, onClick, visibilityHeight, target, duration, ...others } = this.props;
        const { visible } = this.state;
        const preCls = cls(
            prefixCls,
            className
        );
        const backtopBtn = children ? children : this.renderDefault();
        const content = visible ? (
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
            <div
                ref={this.rootRef}
                {...others}
                className={preCls}
                style={style}
                onClick={e => this.handler(e)}
                x-semi-prop="children"
            >
                {backtopBtn}
                <AgentComponent
                    adapter={{
                        type: 'back-top',
                        getElement: () => this.rootRef.current,
                        getMeta: () => ({ label: 'Back to top' }),
                        actions: {
                            click: {
                                description: 'Scroll back to top',
                                execute: () => {
                                    this.handleClick(createSyntheticAgentEvent(this.rootRef.current) as any);
                                },
                            },
                        },
                    }}
                />
            </div>
        ) : null;
        return content;
    }
}
