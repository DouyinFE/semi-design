import BaseFoundation, { DefaultAdapter } from '../base/foundation';
import KeyCode from '../utils/keyCode';

export interface ContainerProps {
    title?: any;
    resizable?: boolean;
    style?: Record<string, any>;
    className?: string;
    closeOnEsc?: boolean;
    defaultSize?: { width?: number | string; height?: number | string };
    onCancel?: (e: any) => void;
    children?: any;
    visible?: boolean;
    motion?: boolean;
    afterVisibleChange?: (isVisible: boolean) => void;
    minWidth?: string | number;
    maxWidth?: string | number;
    showClose?: boolean
}

export interface ContainerState {
    displayNone: boolean;
    onCancelReturnPromiseStatus?: "pending"|"fulfilled"|"rejected"
}

export interface ContainerAdapter extends DefaultAdapter<ContainerProps, ContainerState> {
    notifyCancel: (e: any) => void;
    notifyVisibleChange: (visible: boolean) => void;
    setOnKeyDownListener: () => void;
    removeKeyDownListener: () => void;
    toggleDisplayNone: (displayNone: boolean, callback?: () => void) => void
}

export default class ContainerFoundation extends BaseFoundation<ContainerAdapter> {
    private _lastVisible = false;
    constructor(adapter: ContainerAdapter) {
        super({ ...ContainerFoundation.defaultAdapter, ...adapter });
    }

    init = () => {
        this._lastVisible = Boolean(this.getProp('visible'));
    };

    destroy = () => {
        this.afterHide();
    };

    handleCancel(e: any) {
        this._adapter.notifyCancel(e);
    }

    beforeShow() {
        this._adapter.setOnKeyDownListener();
    }

    afterHide() {
        this._adapter.removeKeyDownListener();
    }

    handleKeyDown(e: any) {
        const { closeOnEsc } = this.getProps();
        if (closeOnEsc && e.keyCode === KeyCode.ESC) {
            e.stopPropagation();
            this.handleCancel(e);
            return;
        }
    }

    onVisibleChange(visible: boolean) {
        this._adapter.notifyVisibleChange(visible);
    }

    toggleDisplayNone = (displayNone: boolean, callback?: () => void) => {
        this._adapter.toggleDisplayNone(displayNone, callback);
    }

    handleAnimationEnd = () => {
        const { visible } = this.getProps();
        const nextVisible = Boolean(visible);
        const shouldNotify = nextVisible !== this._lastVisible;
        if (shouldNotify) {
            this._lastVisible = nextVisible;
        }
        this.toggleDisplayNone(!visible, () => {
            if (shouldNotify) {
                this.onVisibleChange(nextVisible);
            }
        });
    }
}
