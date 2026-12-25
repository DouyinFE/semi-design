import React, { ReactNode } from 'react';
import cls from 'classnames';
import PropTypes from 'prop-types';
import { cssClasses, strings } from '@douyinfe/semi-foundation/anchor/constants';
import AnchorFoundation, { AnchorAdapter } from '@douyinfe/semi-foundation/anchor/foundation';
import BaseComponent from '../_base/baseComponent';
import Link from './link';
import AnchorContext from './anchor-context';
import '@douyinfe/semi-foundation/anchor/anchor.scss';
import { noop, debounce, throttle } from 'lodash';
import getUuid from '@douyinfe/semi-foundation/utils/uuid';
import { ArrayElement } from '../_base/base';
import ConfigContext, { ContextValue } from '../configProvider/context';
import { ShowTooltip } from '../typography/interface';
import { AgentComponent } from '@ui-connect/core';
import { createSyntheticAgentEvent } from '../_utils/agent';

const prefixCls = cssClasses.PREFIX;

export type { LinkProps } from './link';

export interface AnchorProps {
    autoCollapse?: boolean;
    className?: string;
    children?: ReactNode;
    defaultAnchor?: string;
    getContainer?: () => HTMLElement | Window;
    maxHeight?: string | number;
    maxWidth?: string | number;
    offsetTop?: number;
    position?: ArrayElement<typeof strings.POSITION_SET>;
    railTheme?: ArrayElement<typeof strings.SLIDE_COLOR>;
    scrollMotion?: boolean;
    showTooltip?: boolean | ShowTooltip;
    size?: ArrayElement<typeof strings.SIZE>;
    style?: React.CSSProperties;
    targetOffset?: number;
    onChange?: (currentLink: string, previousLink: string) => void;
    onClick?: (e: React.MouseEvent<HTMLElement>, currentLink: string) => void;
    'aria-label'?: React.AriaAttributes['aria-label']
}

export interface AnchorState {
    activeLink: string;
    links: string[];
    clickLink: boolean;
    scrollHeight: string;
    slideBarTop: string
}

class Anchor extends BaseComponent<AnchorProps, AnchorState> {
    static contextType = ConfigContext;
    static Link = Link;
    static PropTypes = {
        size: PropTypes.oneOf(strings.SIZE),
        railTheme: PropTypes.oneOf(strings.SLIDE_COLOR),
        className: PropTypes.string,
        style: PropTypes.object,
        scrollMotion: PropTypes.bool,
        autoCollapse: PropTypes.bool,
        offsetTop: PropTypes.number,
        targetOffset: PropTypes.number,
        showTooltip: PropTypes.bool,
        position: PropTypes.oneOf(strings.POSITION_SET),
        maxWidth: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
        maxHeight: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
        getContainer: PropTypes.func,
        onChange: PropTypes.func,
        onClick: PropTypes.func,
        defaultAnchor: PropTypes.string,
        'aria-label': PropTypes.string,
    };

    static defaultProps = {
        size: 'default',
        railTheme: 'primary',
        className: '',
        scrollMotion: false,
        autoCollapse: false,
        offsetTop: 0,
        targetOffset: 0,
        showTooltip: false,
        maxWidth: strings.MAX_WIDTH,
        maxHeight: strings.MAX_HEIGHT,
        getContainer: noop,
        onChange: noop,
        onClick: noop,
        defaultAnchor: '',
    };

    foundation: AnchorFoundation;
    anchorID: string;
    scrollContainer: HTMLElement | Window;
    childMap: Record<string, Set<string>>;
    handler: ReturnType<typeof throttle>;
    clickHandler: ReturnType<typeof debounce>;
    context: ContextValue;
    linkWrapperRef: React.RefObject<HTMLDivElement>;
    rootRef: React.RefObject<HTMLDivElement>;
    resizeObserver: ResizeObserver | null;

    constructor(props: AnchorProps) {
        super(props);
        this.rootRef = React.createRef();
        this.state = {
            activeLink: '',
            links: [],
            clickLink: false,
            scrollHeight: '100%',
            slideBarTop: '0',
        };

        this.foundation = new AnchorFoundation(this.adapter);
        this.childMap = {};
        this.linkWrapperRef = React.createRef();
        this.resizeObserver = null;
    }

    get adapter(): AnchorAdapter<AnchorProps, AnchorState> {
        return {
            ...super.adapter,
            addLink: value => {
                this.setState(prevState => ({ links: [...prevState.links, value] }));
            },
            removeLink: link => {
                this.setState(prevState => {
                    const links = prevState.links.slice();
                    const index = links.indexOf(link);
                    if (index !== -1) {
                        links.splice(index, 1);
                        return { links };
                    }
                    return undefined;
                });
            },
            setChildMap: value => {
                this.childMap = value;
            },
            setScrollHeight: height => {
                this.setState({ scrollHeight: height });
            },
            setSlideBarTop: height => {
                this.setState({ slideBarTop: `${height}px` });
            },
            setClickLink: value => {
                this.setState({ clickLink: value });
            },
            setActiveLink: (link, cb) => {
                this.setState({ activeLink: link }, () => {
                    cb();
                });
            },
            setClickLinkWithCallBack: (value, link, cb) => {
                this.setState({ clickLink: value }, () => {
                    cb(link);
                });
            },
            getContainer: () => {
                const { getContainer } = this.props;
                const container = getContainer();
                return container ? container : window;
            },
            getContainerBoundingTop: () => {
                const container = this.adapter.getContainer();
                if ('getBoundingClientRect' in container) {
                    return container.getBoundingClientRect().top;
                }
                return 0;
            },
            getLinksBoundingTop: () => {
                const { links } = this.state;
                const { offsetTop } = this.props;
                const containerTop = this.adapter.getContainerBoundingTop();
                const elTop = links.map(link => {
                    let node = null;
                    try {
                        // Get links from containers
                        node = document.querySelector(link);
                    } catch (e) {}
                    return (node && node.getBoundingClientRect().top - containerTop - offsetTop) || -Infinity;
                });
                return elTop;
            },
            getAnchorNode: selector => {
                const selectors = `#${this.anchorID} ${selector}`;
                return document.querySelector(selectors);
            },
            getContentNode: selector => document.querySelector(selector),
            notifyChange: (currentLink, previousLink) => this.props.onChange(currentLink, previousLink),
            notifyClick: (e, link) => this.props.onClick(e, link),
            canSmoothScroll: () => 'scrollBehavior' in document.body.style,
        };
    }

    addLink = (link: string) => {
        this.foundation.addLink(link);
    };

    removeLink = (link: string) => {
        this.foundation.removeLink(link);
    };

    handleScroll = () => {
        this.foundation.handleScroll();
    };

    handleClick = (e: React.MouseEvent<HTMLElement>, link: string) => {
        this.foundation.handleClick(e, link);
    };

    // Set click to false after scrolling
    handleClickLink = () => {
        this.foundation.handleClickLink();
    };

    handleResize = (entries: ResizeObserverEntry[]) => {
        const entry = entries[0];
        if (entry) {
            // Check if the element is visible (not display: none)
            let isVisible = false;
            if (entry.borderBoxSize) {
                isVisible = !(entry.borderBoxSize[0].blockSize === 0 && entry.borderBoxSize[0].inlineSize === 0);
            } else {
                isVisible = !(entry.contentRect.height === 0 && entry.contentRect.width === 0);
            }
            
            // If the element becomes visible, recalculate scroll height
            if (isVisible) {
                this.setScrollHeight();
            }
        }
    };

    setChildMap = () => {
        this.foundation.setChildMap();
    };

    setScrollHeight = () => {
        this.foundation.setScrollHeight();
    };

    updateScrollHeight = (prevState: AnchorState, state: AnchorState) => {
        this.foundation.updateScrollHeight(prevState, state);
    };

    updateChildMap = (prevState: AnchorState, state: AnchorState) => {
        this.foundation.updateChildMap(prevState, state);
    };

    renderChildren = () => {
        const loop = (children, level = 1): React.ReactElement[] => {
            return React.Children.map(children, child => {
                if (React.isValidElement(child)) {
                    if (child.type === React.Fragment) {
                        return React.cloneElement(child, {}, loop((child.props as any).children, level));
                    }
                    const childProps = {
                        direction: this.context.direction,
                        level,
                        children: [],
                    };
                    const { children } = child.props as any;
                    const hasChildren = children && React.Children.count(children) > 0;
                    if (hasChildren) {
                        childProps.children = loop(children, level + 1);
                    }
                    return React.cloneElement(child, childProps);
                }
                return null;
            });
        };
        return loop(this.props.children);
    };

    componentDidMount() {
        const { defaultAnchor = '' } = this.props;
        this.anchorID = getUuid('semi-anchor').replace('.', '');
        this.handler = throttle(this.handleScroll, 100);
        this.clickHandler = debounce(this.handleClickLink, 100);
        this.bindScrollContainer();
        this.setScrollHeight();
        this.setChildMap();
        Boolean(defaultAnchor) && this.foundation.handleClick(null, defaultAnchor, false);

        // Set up ResizeObserver to detect when anchor becomes visible
        if (this.linkWrapperRef.current) {
            this.resizeObserver = new ResizeObserver(this.handleResize);
            this.resizeObserver.observe(this.linkWrapperRef.current);
        }
    }

    componentDidUpdate(prevProps: AnchorProps, prevState: AnchorState) {
        this.bindScrollContainer();
        this.updateScrollHeight(prevState, this.state);
        this.updateChildMap(prevState, this.state);
    }

    componentWillUnmount() {
        this.scrollContainer.removeEventListener('scroll', this.handler);
        this.scrollContainer.removeEventListener('scroll', this.clickHandler);
        this.handler.cancel();
        this.clickHandler.cancel();
        this.scrollContainer = null;
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
        }
    }

    bindScrollContainer = () => {
        const container = this.adapter.getContainer();
        if (container === this.scrollContainer) {
            return;
        }
        if (this.scrollContainer) {
            this.scrollContainer.removeEventListener('scroll', this.handler);
            this.scrollContainer.removeEventListener('scroll', this.clickHandler);
            this.handler.cancel();
            this.clickHandler.cancel();
        }
        this.scrollContainer = container;
        container.addEventListener('scroll', this.handler);
        container.addEventListener('scroll', this.clickHandler);
    };

    render() {
        const {
            size,
            railTheme,
            style,
            className,
            children,
            maxWidth,
            maxHeight,
            showTooltip,
            position,
            autoCollapse,
        } = this.props;
        const ariaLabel = this.props['aria-label'];
        const { activeLink, scrollHeight, slideBarTop } = this.state;
        const wrapperCls = cls(prefixCls, className, {
            [`${prefixCls}-size-${size}`]: size,
        });
        const slideCls = cls(`${prefixCls}-slide`, `${prefixCls}-slide-${railTheme}`);
        const slideBarCls = cls(`${prefixCls}-slide-bar`, {
            [`${prefixCls}-slide-bar-${size}`]: size,
            [`${prefixCls}-slide-bar-${railTheme}`]: railTheme,
            [`${prefixCls}-slide-bar-active`]: activeLink,
        });
        const anchorWrapper = `${prefixCls}-link-wrapper`;
        const wrapperStyle = {
            ...style,
            maxWidth,
            maxHeight,
        };

        return (
            <AnchorContext.Provider
                value={{
                    activeLink,
                    showTooltip,
                    position,
                    childMap: this.childMap,
                    autoCollapse,
                    size,
                    onClick: (e, link) => this.handleClick(e, link),
                    addLink: this.addLink,
                    removeLink: this.removeLink,
                }}
            >
                <div
                    ref={this.rootRef}
                    role="navigation"
                    aria-label={ariaLabel || 'Side navigation'}
                    className={wrapperCls}
                    style={wrapperStyle}
                    id={this.anchorID}
                    {...this.getDataAttr(this.props)}
                >
                    <div aria-hidden className={slideCls} style={{ height: scrollHeight }}>
                        <span className={slideBarCls} style={{ top: slideBarTop }} />
                    </div>
                    <div className={anchorWrapper} role="list" ref={this.linkWrapperRef}>
                        {this.renderChildren()}
                    </div>
                    <AgentComponent
                        adapter={{
                            type: 'anchor',
                            getElement: () => this.rootRef.current,
                            getMeta: () => ({
                                label: this.props['aria-label'] || 'Side navigation',
                            }),
                            getState: () => ({
                                activeLink: this.state.activeLink || null,
                                count: this.state.links.length,
                            }),
                            getItems: () =>
                                this.state.links.map(href => ({
                                    href,
                                    active: href === this.state.activeLink,
                                })),
                            actions: {
                                scrollTo: {
                                    description: 'Scroll to an anchor target by href',
                                    execute: (params?: Record<string, any>) => {
                                        const href = String(params?.href ?? params?.link ?? '').trim();
                                        if (!href) {
                                            throw new Error('Anchor scrollTo requires href');
                                        }
                                        this.handleClick(createSyntheticAgentEvent(this.rootRef.current) as any, href);
                                    },
                                },
                            },
                        }}
                    />
                </div>
            </AnchorContext.Provider>
        );
    }
}

export default Anchor;
