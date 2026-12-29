import CSSAnimation from '../index';
import Modal from '../../modal';
import Tooltip from '../../tooltip';
import { act } from 'react-dom/test-utils';

describe('CSS animation event targets', () => {
    let wrapper;
    afterEach(() => wrapper?.unmount());
    it('keeps animating when a descendant animation ends', () => {
        const onAnimationEnd = sinon.spy();
        wrapper = mount(<CSSAnimation animationState="leave" startClassName="leaving" onAnimationEnd={onAnimationEnd}>
            {({ animationEventsNeedBind }) => <div className="animated-parent" {...animationEventsNeedBind}><span className="animated-child">Child</span></div>}
        </CSSAnimation>);
        wrapper.find('.animated-child').simulate('animationEnd');
        expect(onAnimationEnd.callCount).toBe(0);
        expect(wrapper.state('isAnimating')).toBe(true);
        wrapper.find('.animated-parent').simulate('animationEnd');
        expect(onAnimationEnd.callCount).toBe(1);
        expect(wrapper.state('isAnimating')).toBe(false);
    });
    it('ignores descendant animation start events', () => {
        const onAnimationStart = sinon.spy();
        wrapper = mount(<CSSAnimation animationState="enter" startClassName="entering" onAnimationStart={onAnimationStart}>
            {({ animationEventsNeedBind }) => <div className="animated-parent" {...animationEventsNeedBind}><span className="animated-child">Child</span></div>}
        </CSSAnimation>);
        onAnimationStart.resetHistory();
        wrapper.find('.animated-child').simulate('animationStart');
        expect(onAnimationStart.callCount).toBe(0);
        wrapper.find('.animated-parent').simulate('animationStart');
        expect(onAnimationStart.callCount).toBe(1);
    });
    it('does not leave a Tooltip animating after a descendant animation starts', () => {
        wrapper = mount(<Tooltip visible motion trigger="custom" content={<span className="tooltip-child">Child</span>}><button>Trigger</button></Tooltip>);
        const tooltip = wrapper.find(Tooltip).instance();
        // The entry animation only runs once the popup is positioned, which needs a real layout
        act(() => { tooltip.setState({ isPositionUpdated: true }); });
        wrapper.update();
        expect(tooltip.isAnimating).toBe(true);
        wrapper.find('.semi-tooltip-wrapper').last().simulate('animationEnd');
        expect(tooltip.isAnimating).toBe(false);
        wrapper.find('.tooltip-child').simulate('animationStart');
        expect(tooltip.isAnimating).toBe(false);
    });
    [['mask', 'content'], ['content', 'mask']].forEach(([first, last]) => {
        it(`keeps the Modal ${first} hidden until the ${last} animation ends`, () => {
            const afterClose = sinon.spy();
            wrapper = mount(<Modal visible motion afterClose={afterClose}>Content</Modal>);
            const part = name => wrapper.find(`.semi-modal-${name}`).hostNodes();
            part('content').simulate('animationEnd');
            part('mask').simulate('animationEnd');
            wrapper.setProps({ visible: false });
            const animation = { animationName: 'slow', playState: 'running', effect: { getComputedTiming: () => ({ endTime: 2000 }) }, finished: new Promise(() => {}) };
            part(last).getDOMNode().getAnimations = () => [animation];
            part(first).simulate('animationEnd');
            expect(afterClose.callCount).toBe(0);
            expect(part(first).getDOMNode().classList.contains(`semi-modal-${first}-animate-hide`)).toBe(true);
            animation.playState = 'finished';
            part(last).simulate('animationEnd');
            expect(afterClose.callCount).toBe(1);
        });
    });
    it('replays the Modal entry animation when reopened with keepDOM', () => {
        wrapper = mount(<Modal visible motion keepDOM>Content</Modal>);
        const classes = name => wrapper.find(`.semi-modal-${name}`).hostNodes().getDOMNode().className;
        const end = name => wrapper.find(`.semi-modal-${name}`).hostNodes().simulate('animationEnd');
        ['content', 'mask'].forEach(end);
        wrapper.setProps({ visible: false });
        ['content', 'mask'].forEach(end);
        wrapper.setProps({ visible: true });
        ['content', 'mask'].forEach(name => {
            expect(classes(name)).toContain(`semi-modal-${name}-animate-show`);
            expect(classes(name)).not.toContain('animate-hide');
        });
    });
    it('waits for other finite animations on the same element', () => {
        const onAnimationEnd = sinon.spy();
        wrapper = mount(<CSSAnimation animationState="leave" startClassName="leaving" onAnimationEnd={onAnimationEnd}>
            {({ animationEventsNeedBind }) => <div className="animated-parent" {...animationEventsNeedBind} />}
        </CSSAnimation>);
        const node = wrapper.find('.animated-parent').getDOMNode();
        const animation = { animationName: 'slow', playState: 'running', effect: { getComputedTiming: () => ({ endTime: 2000 }) }, finished: new Promise(() => {}) };
        node.getAnimations = () => [animation];
        wrapper.find('.animated-parent').simulate('animationEnd');
        expect(onAnimationEnd.callCount).toBe(0);
        expect(wrapper.state('isAnimating')).toBe(true);
        animation.playState = 'finished';
        wrapper.find('.animated-parent').simulate('animationEnd');
        expect(onAnimationEnd.callCount).toBe(1);
        expect(wrapper.state('isAnimating')).toBe(false);
    });
    it('finishes if the remaining animation is cancelled', async () => {
        const onAnimationEnd = sinon.spy();
        wrapper = mount(<CSSAnimation animationState="leave" startClassName="leaving" onAnimationEnd={onAnimationEnd}>
            {({ animationEventsNeedBind }) => <div className="animated-parent" {...animationEventsNeedBind} />}
        </CSSAnimation>);
        const node = wrapper.find('.animated-parent').getDOMNode();
        let cancel;
        const animation = { animationName: 'slow', playState: 'running', effect: { getComputedTiming: () => ({ endTime: 2000 }) }, finished: new Promise((resolve, reject) => { cancel = reject; }) };
        node.getAnimations = () => [animation];
        wrapper.find('.animated-parent').simulate('animationEnd');
        await act(async () => { animation.playState = 'idle'; cancel(new Error('cancelled')); await Promise.resolve(); });
        expect(onAnimationEnd.callCount).toBe(1);
    });
    it('ignores cancellation from an earlier animation after reopening', async () => {
        const onAnimationEnd = sinon.spy();
        wrapper = mount(<CSSAnimation animationState="leave" startClassName="leaving" onAnimationEnd={onAnimationEnd}>
            {({ animationEventsNeedBind }) => <div className="animated-parent" {...animationEventsNeedBind} />}
        </CSSAnimation>);
        const node = wrapper.find('.animated-parent').getDOMNode();
        let cancel;
        const animation = { animationName: 'slow', playState: 'running', effect: { getComputedTiming: () => ({ endTime: 2000 }) }, finished: new Promise((resolve, reject) => { cancel = reject; }) };
        node.getAnimations = () => [animation];
        wrapper.find('.animated-parent').simulate('animationEnd');
        wrapper.setProps({ animationState: 'enter', startClassName: 'entering' });
        await act(async () => { animation.playState = 'idle'; cancel(new Error('cancelled')); await Promise.resolve(); });
        expect(onAnimationEnd.callCount).toBe(0);
    });
    it('does not wait for infinite animations or CSS transitions', () => {
        const onAnimationEnd = sinon.spy();
        wrapper = mount(<CSSAnimation animationState="leave" startClassName="leaving" onAnimationEnd={onAnimationEnd}>
            {({ animationEventsNeedBind }) => <div className="animated-parent" {...animationEventsNeedBind} />}
        </CSSAnimation>);
        const node = wrapper.find('.animated-parent').getDOMNode();
        node.getAnimations = () => [
            { animationName: 'infinite', playState: 'running', effect: { getComputedTiming: () => ({ endTime: Infinity }) } },
            { playState: 'running', effect: { getComputedTiming: () => ({ endTime: 2000 }) } },
        ];
        wrapper.find('.animated-parent').simulate('animationEnd');
        expect(onAnimationEnd.callCount).toBe(1);
    });
    it('does not remain open when only an infinite animation is present', () => {
        const onAnimationEnd = sinon.spy();
        wrapper = mount(<CSSAnimation animationState="leave" startClassName="leaving" onAnimationEnd={onAnimationEnd}>
            {({ animationEventsNeedBind }) => <div className="animated-parent" {...animationEventsNeedBind} />}
        </CSSAnimation>);
        const node = wrapper.find('.animated-parent').getDOMNode();
        node.getAnimations = () => [{ animationName: 'infinite', playState: 'running', effect: { getComputedTiming: () => ({ endTime: Infinity }) } }];
        wrapper.find('.animated-parent').simulate('animationStart');
        expect(onAnimationEnd.callCount).toBe(1);
    });
    it('keeps an infinite entry animation running', () => {
        const onAnimationEnd = sinon.spy();
        wrapper = mount(<CSSAnimation animationState="enter" startClassName="entering" onAnimationEnd={onAnimationEnd}>
            {({ animationEventsNeedBind }) => <div className="animated-parent" {...animationEventsNeedBind} />}
        </CSSAnimation>);
        const node = wrapper.find('.animated-parent').getDOMNode();
        node.getAnimations = () => [{ animationName: 'infinite', playState: 'running', effect: { getComputedTiming: () => ({ endTime: Infinity }) } }];
        wrapper.find('.animated-parent').simulate('animationStart');
        expect(onAnimationEnd.callCount).toBe(0);
        expect(wrapper.state('isAnimating')).toBe(true);
    });
    it('waits for the Modal content animation rather than a child animation', () => {
        const afterClose = sinon.spy();
        wrapper = mount(<Modal visible motion mask={false} afterClose={afterClose}><span className="modal-child">Child</span></Modal>);
        wrapper.find('.semi-modal-content').simulate('animationEnd');
        wrapper.setProps({ visible: false });
        wrapper.find('.modal-child').simulate('animationEnd');
        expect(afterClose.callCount).toBe(0);
        expect(document.querySelector('.semi-modal-content')).not.toBe(null);
        wrapper.find('.semi-modal-content').simulate('animationEnd');
        expect(afterClose.callCount).toBe(1);
    });
    it('does not close a masked Modal while its content animation is still running', () => {
        const afterClose = sinon.spy();
        wrapper = mount(<Modal visible motion afterClose={afterClose}>Content</Modal>);
        wrapper.find('.semi-modal-content').simulate('animationEnd');
        wrapper.find('.semi-modal-mask').simulate('animationEnd');
        wrapper.setProps({ visible: false });
        const content = wrapper.find('.semi-modal-content').getDOMNode();
        const animation = { animationName: 'slow', playState: 'running', effect: { getComputedTiming: () => ({ endTime: 2000 }) }, finished: new Promise(() => {}) };
        content.getAnimations = () => [animation];
        wrapper.find('.semi-modal-mask').simulate('animationEnd');
        expect(afterClose.callCount).toBe(0);
        animation.playState = 'finished';
        wrapper.find('.semi-modal-content').simulate('animationEnd');
        expect(afterClose.callCount).toBe(1);
    });
});
