import React, { CSSProperties } from 'react';
import { render as reactRender, unmount as reactUnmount } from '../_utils/reactRender';
import PropTypes from 'prop-types';
import ToastListFoundation, {
    ToastListProps,
    ToastListState
} from '@douyinfe/semi-foundation/toast/toastListFoundation';
import { cssClasses, strings } from '@douyinfe/semi-foundation/toast/constants';
import BaseComponent from '../_base/baseComponent';
import Toast from './toast';
import '@douyinfe/semi-foundation/toast/toast.scss';
import getUuid, { getUuidShort } from '@douyinfe/semi-foundation/utils/uuid';
import useToast from './useToast';
import { ConfigProps, ToastInstance, ToastProps, ToastState } from '@douyinfe/semi-foundation/toast/toastFoundation';
import CSSAnimation from '../_cssAnimation';
import cls from 'classnames';
import semiGlobal from '../_utils/semi-global';


export interface ToastReactProps extends ToastProps{
    id?: string;
    style?: CSSProperties;
    icon?: React.ReactNode;
    content: React.ReactNode
}

export type {
    ConfigProps,
    ToastListProps,
    ToastListState,
    ToastState
};

interface ToastListReactState extends ToastListState {
    orderedIds: ToastInstance['id'][]
}

const createBaseToast = () => class ToastList extends BaseComponent<ToastListProps, ToastListReactState> {
    static ref: ToastList;
    static useToast: typeof useToast;
    static defaultOpts: ToastReactProps & { motion: boolean } = {
        motion: true,
        zIndex: 1010,
        content: '',
    };

    static propTypes = {
        content: PropTypes.node,
        duration: PropTypes.number,
        onClose: PropTypes.func,
        icon: PropTypes.node,
        direction: PropTypes.oneOf(strings.directions),
        stack: PropTypes.bool,
    };

    static defaultProps = {};
    static wrapperId: null | string;
    // TS4094: a private static on an exported class expression breaks declaration emit
    static wrapper: HTMLDivElement | null = null;
    static pendingToasts = new Map<string, ToastReactProps>();
    stack: boolean = false;
    appliedUpdates = new WeakSet<ToastInstance>();
    leaveFallbackTimers = new Map<string, ReturnType<typeof setTimeout>>();

    innerWrapperRef: React.RefObject<HTMLDivElement> = React.createRef();

    componentWillUnmount(): void {
        this.leaveFallbackTimers.forEach(timer => clearTimeout(timer));
        this.leaveFallbackTimers.clear();
    }

    evictRemovedToast = (id: string) => {
        const timer = this.leaveFallbackTimers.get(id);
        if (timer) {
            clearTimeout(timer);
            this.leaveFallbackTimers.delete(id);
        }
        this.setState(prev => {
            if (!prev.removedItems?.some(removed => removed.id === id)) {
                return null;
            }
            return {
                ...prev,
                removedItems: prev.removedItems.filter(removed => removed.id !== id),
                orderedIds: prev.orderedIds.filter(itemId => itemId !== id),
            };
        });
    };

    constructor(props: ToastListProps) {
        super(props);
        this.state = {
            list: [],
            removedItems: [],
            updatedItems: [],
            mouseInSide: false,
            orderedIds: []
        };
        this.foundation = new ToastListFoundation(this.adapter);
    }

    get adapter() {
        return {
            ...super.adapter,
            updateToast: (list: ToastInstance[], removedItems: ToastInstance[], updatedItems: ToastInstance[]) => {
                this.setState(prev => {
                    const pending = new Map<string, ToastInstance>([...prev.removedItems, ...removedItems].map(item => [item.id, item]));
                    list.forEach(item => pending.delete(item.id));
                    const pendingItems = [...pending.values()];
                    const ids = [...list, ...pendingItems].map(item => item.id);
                    const orderedIds = [
                        ...prev.orderedIds.filter(id => ids.includes(id)),
                        ...ids.filter(id => !prev.orderedIds.includes(id))
                    ];
                    return { list, removedItems: pendingItems, updatedItems, orderedIds };
                });
            },
            handleMouseInSideChange: (mouseInSide: boolean) => {
                this.setState({ mouseInSide });
            },
            getInputWrapperRect: () => {
                return this.innerWrapperRef.current?.getBoundingClientRect();
            }
        };
    }

    handleMouseEnter = (e: React.MouseEvent) => {
        if (this.stack) {
            this.foundation.handleMouseInSideChange(true);
        } 
    }

    handleMouseLeave = (e: React.MouseEvent) => {
        if (this.stack) {
            const height = this.foundation.getInputWrapperRect()?.height;
            if (height) {
                this.foundation.handleMouseInSideChange(false);
            } 
        }
    }

    static create(opts: ToastReactProps) {
        const id = opts.id ?? getUuid('toast');
        // this.id = id;
        
        // Get global config for Toast
        const globalConfig = semiGlobal?.config?.overrideDefaultProps?.Toast || {};
        
        // Merge configs with priority: opts > globalConfig > defaultOpts
        const mergedOpts = { ...ToastList.defaultOpts, ...globalConfig, ...opts };
        
        if (!ToastList.ref) {
            this.pendingToasts.set(id, { ...this.pendingToasts.get(id), ...mergedOpts, id });
            if (this.wrapper) {
                ['top', 'left', 'bottom', 'right'].forEach(pos => {
                    if (pos in mergedOpts) {
                        this.wrapper.style[pos] = typeof mergedOpts[pos] === 'number' ? `${mergedOpts[pos]}px` : mergedOpts[pos];
                    }
                });
                return id;
            }
            const div = document.createElement('div');
            if (!this.wrapperId) {
                this.wrapperId = getUuidShort({ prefix: 'toast-wrapper' });
            }
            div.className = cssClasses.WRAPPER;
            div.id = this.wrapperId;
            div.style.zIndex = String(typeof opts.zIndex === 'number' ?
                opts.zIndex : mergedOpts.zIndex);
            ['top', 'left', 'bottom', 'right'].map(pos => {
                if (pos in mergedOpts) {
                    const val = mergedOpts[pos];
                    div.style[pos] = typeof val === 'number' ? `${val}px` : val;
                }
            });
            // document.body.appendChild(div);
            if (mergedOpts.getPopupContainer) {
                const container = mergedOpts.getPopupContainer() ?? document.body;
                container.appendChild(div);
            } else {
                document.body.appendChild(div);
            }
            this.wrapper = div;
            reactRender(React.createElement(
                ToastList,
                { ref: (instance: ToastList) => {
                    if (instance && this.wrapper === div) {
                        ToastList.ref = instance;
                        this.pendingToasts.forEach(toast => {
                            instance.add(toast);
                            instance.stack = Boolean(toast.stack);
                        });
                        this.pendingToasts.clear();
                    }
                } }
            ), div);
        } else {
            const node = document.querySelector(`#${this.wrapperId}`) as HTMLElement;
            ['top', 'left', 'bottom', 'right'].map(pos => {
                if (pos in mergedOpts) {
                    node.style[pos] = typeof mergedOpts[pos] === 'number' ? `${mergedOpts[pos]}px` : mergedOpts[pos];
                }
            });
            if (Boolean(mergedOpts.stack) !== ToastList.ref.stack) {
                ToastList.ref.stack = Boolean(mergedOpts.stack);
            }
            if (ToastList.ref.has(id)) {
                ToastList.ref.update(id, { ...mergedOpts, id });
            } else {
                ToastList.ref.add({ ...mergedOpts, id });
            }
        }
        return id;
    }

    static close(id: string) {
        this.pendingToasts.delete(id);
        if (ToastList.ref) {
            ToastList.ref.remove(id);
        }
    }

    static destroyAll() {
        if (this.wrapper) {
            const instance = ToastList.ref;
            const wrapper = this.wrapper;
            wrapper?.removeAttribute('id');
            ToastList.ref = null;
            this.wrapper = null;
            this.pendingToasts.clear();
            this.wrapperId = null;

            Promise.resolve().then(() => {
                instance?.destroyAll();
                if (wrapper) {
                    reactUnmount(wrapper);
                    wrapper.parentNode?.removeChild(wrapper);
                }
            });
        }
    }
    static getWrapperId() {
        return this.wrapperId;
    }
    static info(opts: Omit<ToastReactProps, 'type'> | string) {
        if (typeof opts === 'string') {
            opts = { content: opts };
        }
        // Merge with global config
        const globalConfig = semiGlobal?.config?.overrideDefaultProps?.Toast || {};
        return this.create({ ...ToastList.defaultOpts, ...globalConfig, ...opts, type: 'info' });
    }

    static warning(opts: Omit<ToastReactProps, 'type'> | string) {
        if (typeof opts === 'string') {
            opts = { content: opts };
        }
        // Merge with global config
        const globalConfig = semiGlobal?.config?.overrideDefaultProps?.Toast || {};
        return this.create({ ...ToastList.defaultOpts, ...globalConfig, ...opts, type: 'warning' });
    }

    static error(opts: Omit<ToastReactProps, 'type'> | string) {
        if (typeof opts === 'string') {
            opts = { content: opts };
        }
        // Merge with global config
        const globalConfig = semiGlobal?.config?.overrideDefaultProps?.Toast || {};
        return this.create({ ...ToastList.defaultOpts, ...globalConfig, ...opts, type: 'error' });
    }

    static success(opts: Omit<ToastReactProps, 'type'> | string) {
        if (typeof opts === 'string') {
            opts = { content: opts };
        }
        // Merge with global config
        const globalConfig = semiGlobal?.config?.overrideDefaultProps?.Toast || {};
        return this.create({ ...ToastList.defaultOpts, ...globalConfig, ...opts, type: 'success' });
    }

    static config(opts: ConfigProps) {
        ['top', 'left', 'bottom', 'right'].forEach(pos => {
            if (pos in opts) {
                ToastList.defaultOpts[pos] = opts[pos];
            }
        });

        if (typeof opts.theme === 'string' && strings.themes.includes(opts.theme)) {
            ToastList.defaultOpts.theme = opts.theme;
        }
        if (typeof opts.zIndex === 'number') {
            ToastList.defaultOpts.zIndex = opts.zIndex;
        }
        if (typeof opts.duration === 'number') {
            ToastList.defaultOpts.duration = opts.duration;
        }
        if (typeof opts.getPopupContainer === 'function') {
            ToastList.defaultOpts.getPopupContainer = opts.getPopupContainer;
        }
    }

    has(id: string) {
        return this.foundation.hasToast(id);
    }

    add(opts: ToastInstance) {
        return this.foundation.addToast(opts);
    }

    update(id: string, opts: ToastInstance) {
        return this.foundation.updateToast(id, opts);
    }

    remove(id: string) {
        return this.foundation.removeToast(id);
    }

    destroyAll() {
        return this.foundation.destroyAll();
    }

    render() {
        let { list } = this.state;
        const { removedItems, updatedItems } = this.state;
        list = Array.from(new Set([...list, ...removedItems]));
        list.sort((a, b) => this.state.orderedIds.indexOf(a.id) - this.state.orderedIds.indexOf(b.id));
        const refFn: React.LegacyRef<Toast> = (toast) => {
            // A toast removed through Toast.close stays mounted while leaving, so it must not fire close.
            if (toast && removedItems.some(item => item.id === toast.foundation._id)) {
                const id = toast.foundation._id;
                toast.foundation.markClosed();
                const el = (toast as any).toastEle?.current ?? document.querySelector(`[data-toast-id="${id}"]`);
                if (typeof window !== 'undefined' && el instanceof Element) {
                    const style = window.getComputedStyle(el);
                    const noAnimation = style.animationName === 'none' || (style.animationDuration !== '' && parseFloat(style.animationDuration) === 0 && parseFloat(style.animationDelay || '0') === 0);
                    if (noAnimation && !this.leaveFallbackTimers.has(id)) {
                        this.leaveFallbackTimers.set(id, setTimeout(() => this.evictRemovedToast(id), 0));
                    }
                }
            } else if (toast && this.leaveFallbackTimers.has(toast.foundation._id)) {
                clearTimeout(this.leaveFallbackTimers.get(toast.foundation._id));
                this.leaveFallbackTimers.delete(toast.foundation._id);
            }
            const update = toast && updatedItems.find(item => item.id === toast.foundation._id);
            if (update && !this.appliedUpdates.has(update)) {
                this.appliedUpdates.add(update);
                toast.foundation.restartCloseTimer();
            }
        };

        return (
            <React.Fragment>
                <div className={cls({
                    [`${cssClasses.PREFIX}-innerWrapper`]: true,
                    [`${cssClasses.PREFIX}-innerWrapper-hover`]: this.state.mouseInSide
                })} ref={this.innerWrapperRef} onMouseEnter={this.handleMouseEnter} onMouseLeave={this.handleMouseLeave}>
                    {list.map((item, index) => {
                        const isRemoved = removedItems.find(removedItem => removedItem.id === item.id) !== undefined;
                        const animationState = isRemoved ? "leave" : "enter";
                        return <CSSAnimation
                            key={item.id}
                            motion={item.motion}
                            animationState={animationState}
                            startClassName={isRemoved ? `${cssClasses.PREFIX}-animation-hide` : `${cssClasses.PREFIX}-animation-show`}
                            onAnimationEnd={(_stoppedByAnother: boolean) => {
                                // Only act on the leave animation end.
                                // Guarding by the animationState captured at render time prevents:
                                // - enter animation end firing after the toast is later marked removed (would otherwise remove too early)
                                if (animationState !== 'leave') {
                                    return;
                                }
                                this.evictRemovedToast(item.id);
                            }}
                        >
                            {
                                ({ animationClassName, animationEventsNeedBind, isAnimating }) => {
                                    // Keep Toast component instance during leave animation to avoid re-mount.
                                    // Final unmount is triggered by onAnimationEnd above (removing from removedItems).
                                    return <Toast {...item} stack={this.stack} stackExpanded={this.state.mouseInSide} positionInList={{ length: list.length, index }} className={cls({
                                        [item.className]: Boolean(item.className),
                                        [animationClassName]: true
                                    })} {...animationEventsNeedBind} style={{ ...item.style }} close={id => this.remove(id)} ref={refFn} />;
                                }
                            }
                        </CSSAnimation>;
                    }
                    )}
                </div>
            </React.Fragment>
        );
    }


};


export class ToastFactory {
    static create(config?: ConfigProps): ReturnType<typeof createBaseToast> {
        const newToast = createBaseToast();
        newToast.useToast = useToast;
        config && newToast.config(config);
        return newToast;

    }
}
export default ToastFactory.create();
