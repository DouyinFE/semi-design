import { clear } from 'jest-date-mock';
import * as _ from 'lodash';

import Tooltip from '../index';
import Button from '../../button';
import Select from '../../select';
import { BASE_CLASS_PREFIX } from '../../../semi-foundation/base/constants';
import { strings } from '../../../semi-foundation/tooltip/constants';
import TooltipFoundation from '../../../semi-foundation/tooltip/foundation';

import { genAfterEach, genBeforeEach, mount, sleep } from '../../_test_/utils';

describe(`Tooltip`, () => {
    beforeEach(() => {
        clear();
        genBeforeEach()();
    });

    afterEach(genAfterEach());

    it(`test appearance`, async () => {
        const containerId = `container`;
        const scrollItemId = `scroll-item`;
        const scrollContainerId = `scroll-container`;
        const triggerId = `trigger`;

        const demo = mount(
            <div
                style={{
                    height: 320,
                    width: 320,
                    display: 'inline-block',
                    overflow: 'auto',
                    padding: 50,
                    marginTop: 100,
                }}
                id={scrollContainerId}
            >
                <div style={{ height: 480, width: 320 }} id={scrollItemId}>
                    <div id={containerId}></div>
                    <Tooltip
                        motion={false}
                        content={'Content'}
                        visible={true}
                        trigger={'click'}
                        getPopupContainer={() => document.getElementById(containerId)}
                    >
                        <Button id={triggerId}>Click here</Button>
                    </Tooltip>
                </div>
            </div>
        );

        const elem = demo.find(Tooltip);
        const tooltipOuter = document.querySelector(`.${BASE_CLASS_PREFIX}-portal-inner`);

        // check if rendered
        expect(document.querySelectorAll(`.${BASE_CLASS_PREFIX}-tooltip-wrapper`).length).toBe(1);

        // scroll
        await sleep(100);
        const deltaY = 50;
        const scrollContainer = demo.find(`#${scrollContainerId}`);
        const oldTop = window.getComputedStyle(tooltipOuter).top;
        scrollContainer.getDOMNode().scrollTop += deltaY;
        scrollContainer.simulate('scroll');
        await sleep(100);
        const curTop = window.getComputedStyle(tooltipOuter).top;
        expect(oldTop).toBe(curTop);

        // click inside
        document.querySelector(`.${BASE_CLASS_PREFIX}-tooltip-wrapper`).click();
        await sleep(100);
        expect(elem.state(`visible`)).toBe(true);

        // click outside
        // document.body.click();
        document.dispatchEvent(new Event('mousedown', { bubbles: true, cancelable: true }));
        // demo.find(`#${triggerId}`)
        //     .at(0)
        //     .simulate(`mouseDown`);
        await sleep(100);
        expect(elem.state('visible')).toBe(false);

        // click button to show tooltip
        document.getElementById(triggerId).click();
        await sleep(100);
        expect(elem.state('visible')).toBe(true);

        // unmount elem
        demo.unmount();
        await sleep(100);
        // document.body.click();
        document.dispatchEvent(new Event('mousedown', { bubbles: true, cancelable: true }));
        expect(document.getElementsByClassName(`${BASE_CLASS_PREFIX}-tooltip-wrapper`).length).toBe(0);
    });

    test(`test appearance with motion`, async () => {
        const containerId = 'container';
        const scrollItemId = `scroll-item`;
        const scrollContainerId = `scroll-container`;
        const triggerId = `trigger`;

        const refObj = { current: null };
        const refFn = sinon.spy();

        const demo = mount(
            <div style={{ height: 2000 }}>
                <div
                    style={{
                        height: 320,
                        width: 320,
                        display: 'inline-block',
                        overflow: 'auto',
                        padding: 50,
                        marginTop: 100,
                    }}
                    id={scrollContainerId}
                >
                    <div style={{ height: 480, width: 320 }} id={scrollItemId}>
                        <div id={containerId}></div>
                        <Tooltip
                            motion={true}
                            showArrow={true}
                            content={'Content'}
                            visible={true}
                            trigger={'click'}
                            getPopupContainer={() => document.getElementById(containerId)}
                        >
                            <Button ref={refObj} id={triggerId}>
                                Click here
                            </Button>
                        </Tooltip>
                        {/* <Tooltip
                            disabled={true}
                            motion={true}
                            showArrow={true}
                            content={'Content'}
                            visible={true}
                            trigger={'click'}
                            getPopupContainer={() => document.getElementById(containerId)}
                        >
                            <Button disabled block>
                                Click here
                            </Button>
                        </Tooltip> */}
                        <Tooltip
                            motion={true}
                            showArrow={true}
                            content={'Content'}
                            visible={true}
                            trigger={'click'}
                            // getPopupContainer={() => document.getElementById(containerId)}
                            wrapWhenSpecial={false}
                        >
                            <Button ref={refFn}>Click here</Button>
                        </Tooltip>
                    </div>
                </div>
            </div>
        );

        await sleep(100);
        const portalInners = document.querySelectorAll(`.${BASE_CLASS_PREFIX}-portal-inner`);
        expect(portalInners.length).toBe(2);

        expect(refObj.current).not.toBeNull();
        expect(refFn.called).toBeTruthy();

        // click outside
        // document.body.click();
        document.dispatchEvent(new Event('mousedown', { bubbles: true, cancelable: true }));
        await sleep(100);
        expect(
            demo
                .find(Tooltip)
                .map(el => el.state('visible'))
                .reduce((count, v) => (v ? count + 1 : count), 0)
        ).toBe(0);
    });

    test(`test special appearance`, async () => {
        const containerId = 'container';
        const scrollItemId = `scroll-item`;
        const scrollContainerId = `scroll-container`;

        const demo = mount(
            <div style={{ height: 2000 }}>
                <div
                    style={{
                        height: 320,
                        width: 320,
                        display: 'inline-block',
                        overflow: 'auto',
                        padding: 50,
                        marginTop: 100,
                    }}
                    id={scrollContainerId}
                >
                    <div style={{ height: 480, width: 320 }} id={scrollItemId}>
                        <div id={containerId}></div>
                        <Tooltip motion={true} showArrow={true} content={'Content'} visible={true} trigger={'click'}>
                            <span style={{ display: 'block' }}>Click here</span>
                        </Tooltip>
                        <Tooltip motion={true} showArrow={true} content={'Content'} visible={true} trigger={'click'}>
                            <Button block>Click here</Button>
                        </Tooltip>
                        <Tooltip motion={true} showArrow={true} content={'Content'} visible={true} trigger={'click'}>
                            Click Me
                        </Tooltip>
                    </div>
                </div>
            </div>
        );

        await sleep(100);
        expect(document.querySelectorAll(`.${BASE_CLASS_PREFIX}-portal-inner`).length).toBe(3);
        // expect(document.querySelectorAll(`.${BASE_CLASS_PREFIX}-icons-triangle_arrow`).length).toBe(3);
    });

    test(`test events`, async () => {
        const close = sinon.spy(() => {
            demo.setProps({ visible: false });
        });

        const demo = mount(
            <Tooltip
                motion={true}
                showArrow={true}
                content={
                    <article>
                        <Button onClick={close} />
                    </article>
                }
                visible={true}
                trigger={'click'}
            >
                <span style={{ display: 'block' }}>Click here</span>
            </Tooltip>
        );

        await sleep(100);
        expect(document.querySelectorAll(`.${BASE_CLASS_PREFIX}-portal-inner`).length).toBe(1);

        document.querySelector(`.${BASE_CLASS_PREFIX}-portal-inner .${BASE_CLASS_PREFIX}-button`).click();
        await sleep(100);
        expect(demo.state('visible')).toBe(false);
    });

    test(`vertical position: `, async () => {
        const close = sinon.spy(() => {
            demo.setProps({ visible: false });
        });

        const demo = mount(
            <Tooltip
                position="left"
                motion={true}
                showArrow={true}
                content={
                    <article>
                        <Button onClick={close} />
                    </article>
                }
                visible={true}
                trigger={'click'}
                motion={() => false}
            >
                <span style={{ display: 'block' }}>Click here</span>
            </Tooltip>
        );

        await sleep(100);
        expect(document.querySelector(`.${BASE_CLASS_PREFIX}-portal-inner svg path`).getAttribute('d')).toBe('M0 0L1 0C1 4, 2 5.5, 4 7.5S7,10 7,12S6 14.5, 4 16.5S1,20 1,24L0 24L0 0z');

    });
    test(`test position: `, async () => {
        const positionList = strings.POSITION_SET
        for (const position of positionList) {
            const demo = mount(
                <Tooltip
                    position={position}
                    content={
                        <article>
                            1
                        </article>
                    }
                    visible={true}
                >
                    <span style={{ display: 'block' }}>Click here</span>
                </Tooltip>
            );
            await sleep(100);
            expect(document.querySelector(`.${BASE_CLASS_PREFIX}-tooltip-wrapper`).getAttribute('x-placement')).toBe(position);
        }
    });

  it(`test click outside handler`, async () => {
    const containerId = `container`
    const demo = mount(
      <div style={{ height: 480, width: 320 }}>
        <div id={containerId}>Hello Semi</div>
        <Tooltip
          content='Content'
          trigger='click'
          motion={false}
        >
          <Button >Click here</Button>
        </Tooltip>
      </div>
    );

    const toolTipElem = demo.find(Tooltip);
    const buttonElem = demo.find(Button);
    // click inside
    buttonElem.simulate('click');
    toolTipElem.update();
    await sleep(100);
    expect(toolTipElem.state(`visible`)).toBe(true);

    // click outside
    // document.body.click();
    document.dispatchEvent(new Event('mousedown', { bubbles: true, cancelable: true }));
    toolTipElem.update();
    await sleep(100);
    expect(toolTipElem.state('visible')).toBe(false);

    // click button to show tooltip
    buttonElem.simulate('click');
    toolTipElem.update();
    await sleep(100);
    expect(toolTipElem.state('visible')).toBe(true);

    document.getElementById(containerId).dispatchEvent(new Event('mousedown', { bubbles: true, cancelable: true }));
    toolTipElem.update();
    await sleep(100);
    expect(toolTipElem.state('visible')).toBe(false);
  });

  // https://github.com/DouyinFE/semi-design/issues/3310
  // https://github.com/DouyinFE/semi-design/issues/3329
  // When portal-inner is only partially laid out at mount time, positioning must wait
  // for ResizeObserver to report both real dimensions before emitting 'portalInserted',
  // otherwise calcPosition reads a zero-sized axis and the flip logic is silently skipped.
  it(`waits for both popup dimensions before positioning`, async () => {
    const realResizeObserver = global.ResizeObserver;
    const offsetWidthDesc = Object.getOwnPropertyDescriptor(global.HTMLElement.prototype, 'offsetWidth');
    const offsetHeightDesc = Object.getOwnPropertyDescriptor(global.HTMLElement.prototype, 'offsetHeight');

    const observers = [];
    let laidOut = false;
    global.ResizeObserver = class {
      constructor(cb) { this.cb = cb; observers.push(this); }
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    // Simulate a portal whose width is ready before its height. The old fast-path
    // treated either non-zero axis as fully laid out and positioned too early.
    Object.defineProperty(global.HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { return 120; } });
    Object.defineProperty(global.HTMLElement.prototype, 'offsetHeight', { configurable: true, get() { return laidOut ? 32 : 0; } });

    try {
      const demo = mount(
        <Tooltip motion={false} content={'Content'} visible={true} trigger={'custom'} position="top">
          <Button>trigger</Button>
        </Tooltip>
      );
      await sleep(10);

      // Because the portal height was still 0 at mount, the slow path must observe it.
      expect(observers.length).toBeGreaterThan(0);

      const instance = demo.find(Tooltip).instance();
      const calcSpy = sinon.spy(instance.foundation, 'calcPosition');

      // Browser lays out portal-inner, then ResizeObserver fires
      laidOut = true;
      observers.forEach(o => o.cb && o.cb());
      // #3354: 首次定位会等待尺寸稳定（32ms 稳定窗口）后再执行
      await sleep(60);

      // The layout-driven ResizeObserver callback should have triggered positioning
      expect(calcSpy.called).toBe(true);
      calcSpy.restore();
      demo.unmount();
    } finally {
      global.ResizeObserver = realResizeObserver;
      Object.defineProperty(global.HTMLElement.prototype, 'offsetWidth', offsetWidthDesc);
      Object.defineProperty(global.HTMLElement.prototype, 'offsetHeight', offsetHeightDesc);
    }
  });

  it(`repositions when popup content grows after its initial layout`, async () => {
    const realResizeObserver = global.ResizeObserver;
    const offsetWidthDesc = Object.getOwnPropertyDescriptor(global.HTMLElement.prototype, 'offsetWidth');
    const offsetHeightDesc = Object.getOwnPropertyDescriptor(global.HTMLElement.prototype, 'offsetHeight');

    const observers = [];
    let popupHeight = 32;
    global.ResizeObserver = class {
      constructor(cb) { this.cb = cb; observers.push(this); }
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    Object.defineProperty(global.HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { return 120; } });
    Object.defineProperty(global.HTMLElement.prototype, 'offsetHeight', { configurable: true, get() { return popupHeight; } });

    try {
      const demo = mount(
        <Tooltip motion={false} content={'Content'} visible={true} trigger={'custom'} position="bottom">
          <Button>trigger</Button>
        </Tooltip>
      );
      // #3354: 等待首次定位完成（尺寸稳定窗口 32ms）后再制造内容增长
      await sleep(60);

      const instance = demo.find(Tooltip).instance();
      const calcSpy = sinon.spy(instance.foundation, 'calcPosition');

      // DatePicker-like content can grow after Tooltip has already positioned
      // against a valid, but incomplete, initial size.
      popupHeight = 342;
      observers.forEach(o => o.cb && o.cb());
      await sleep(30);

      expect(calcSpy.calledOnce).toBe(true);
      calcSpy.restore();
      demo.unmount();
    } finally {
      global.ResizeObserver = realResizeObserver;
      Object.defineProperty(global.HTMLElement.prototype, 'offsetWidth', offsetWidthDesc);
      Object.defineProperty(global.HTMLElement.prototype, 'offsetHeight', offsetHeightDesc);
    }
  });

  it(`positions once after popup size stabilizes to avoid flicker (#3354)`, async () => {
    const realResizeObserver = global.ResizeObserver;
    const offsetWidthDesc = Object.getOwnPropertyDescriptor(global.HTMLElement.prototype, 'offsetWidth');
    const offsetHeightDesc = Object.getOwnPropertyDescriptor(global.HTMLElement.prototype, 'offsetHeight');

    const observers = [];
    // DatePicker-like popup: a small non-zero size first, then it grows.
    // Positioning against that intermediate size causes a flip/jump once the
    // final size arrives, which is visible as flickering.
    let popupHeight = 32;
    global.ResizeObserver = class {
      constructor(cb) { this.cb = cb; observers.push(this); }
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    Object.defineProperty(global.HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { return 120; } });
    Object.defineProperty(global.HTMLElement.prototype, 'offsetHeight', { configurable: true, get() { return popupHeight; } });

    try {
      const demo = mount(
        <Tooltip motion={false} content={'Content'} visible={true} trigger={'custom'} position="bottom">
          <Button>trigger</Button>
        </Tooltip>
      );
      await sleep(10);

      const instance = demo.find(Tooltip).instance();
      const calcSpy = sinon.spy(instance.foundation, 'calcPosition');

      // The popup grows before the size-stabilize window elapses
      popupHeight = 342;
      observers.forEach(o => o.cb && o.cb());
      await sleep(10);

      // Must not position against the unstable intermediate size
      expect(calcSpy.called).toBe(false);

      // After the size stabilizes, positioning runs exactly once
      await sleep(60);
      expect(calcSpy.calledOnce).toBe(true);

      calcSpy.restore();
      demo.unmount();
    } finally {
      global.ResizeObserver = realResizeObserver;
      Object.defineProperty(global.HTMLElement.prototype, 'offsetWidth', offsetWidthDesc);
      Object.defineProperty(global.HTMLElement.prototype, 'offsetHeight', offsetHeightDesc);
    }
  });

  describe(`cross-axis fallback`, () => {
    const containerRect = {
      left: 0,
      top: 0,
      right: 1200,
      bottom: 635,
      width: 1200,
      height: 635,
      scrollLeft: 0,
      scrollTop: 0,
    };
    const props = { margin: 0, spacing: 8 };
    const foundation = new TooltipFoundation({
      getProp: key => props[key],
      getProps: () => props,
    });

    beforeEach(() => {
      sinon.stub(window, 'innerWidth').value(1200);
      sinon.stub(window, 'innerHeight').value(635);
    });

    afterEach(() => {
      sinon.restore();
    });

    it(`falls back to the side when neither top nor bottom can fit`, () => {
      const result = foundation.adjustPosIfNeed(
        'bottomLeft',
        {},
        { left: 360, top: 290, right: 440, bottom: 326, width: 80, height: 36 },
        { left: 0, top: 0, right: 320, bottom: 342, width: 320, height: 342 },
        containerRect
      );

      expect(result.position).toBe('right');
    });

    it(`falls back vertically when neither left nor right can fit`, () => {
      const result = foundation.adjustPosIfNeed(
        'left',
        {},
        { left: 360, top: 290, right: 440, bottom: 326, width: 80, height: 36 },
        { left: 0, top: 0, right: 800, bottom: 120, width: 800, height: 120 },
        containerRect
      );

      expect(result.position).toBe('bottom');
    });

    it(`uses combined viewport and container bounds for fallback`, () => {
      const tallContainerRect = {
        ...containerRect,
        bottom: 2000,
        height: 2000,
      };
      const result = foundation.adjustPosIfNeed(
        'bottomLeft',
        {},
        { left: 360, top: 290, right: 440, bottom: 326, width: 80, height: 36 },
        { left: 0, top: 0, right: 320, bottom: 342, width: 320, height: 342 },
        tallContainerRect
      );

      expect(result.position).toBe('right');
    });

    it(`does not offset the cross axis with numeric spacing`, () => {
      const result = foundation.adjustPosIfNeed(
        'bottomLeft',
        {},
        { left: 360, top: 362, right: 440, bottom: 398, width: 80, height: 36 },
        { left: 0, top: 0, right: 320, bottom: 500, width: 320, height: 500 },
        containerRect
      );

      expect(result.position).toBe('right');
      expect(result.isHeightOverFlow).toBe(false);
    });

    it(`does not pin a viewport-only overflow on a scrolled page`, () => {
      const scrolledContainerRect = {
        ...containerRect,
        top: -1000,
        bottom: 1000,
        height: 2000,
      };
      const result = foundation.adjustPosIfNeed(
        'bottomLeft',
        {},
        { left: 360, top: 290, right: 440, bottom: 326, width: 80, height: 36 },
        { left: 0, top: 0, right: 320, bottom: 640, width: 320, height: 640 },
        scrolledContainerRect
      );

      expect(result.position).toBe('right');
      expect(result.isHeightOverFlow).toBe(false);
      expect(result.isWidthOverFlow).toBe(false);
    });

    it(`falls back to a side-aligned placement on a scrolled page`, () => {
      const scrolledContainerRect = {
        ...containerRect,
        top: -1000,
        bottom: 1000,
        height: 2000,
      };
      const result = foundation.adjustPosIfNeed(
        'bottomLeft',
        {},
        { left: 360, top: 30, right: 440, bottom: 66, width: 80, height: 36 },
        { left: 0, top: 0, right: 320, bottom: 600, width: 320, height: 600 },
        scrolledContainerRect
      );

      expect(result.position).toBe('rightTop');
      expect(result.isHeightOverFlow).toBe(false);
      expect(result.isWidthOverFlow).toBe(false);
    });

    it(`keeps the resolved placement within bounds with unequal spacing`, () => {
      const triggerRect = {
        left: 360,
        top: 290,
        right: 440,
        bottom: 326,
        width: 80,
        height: 36,
      };
      const wrapperRect = {
        left: 0,
        top: 0,
        right: 320,
        bottom: 342,
        width: 320,
        height: 342,
      };
      const spacing = { x: 8, y: 200 };
      const calcFoundation = new TooltipFoundation({
        getProp: key => ({
          position: 'bottomLeft',
          autoAdjustOverflow: true,
          spacing,
          transformFromCenter: true,
          showArrow: false,
        })[key],
        getProps: () => ({
          margin: 0,
          spacing,
          arrowPointAtCenter: false,
          showArrow: false,
          arrowBounding: { width: 24, height: 7, offsetY: 0 },
        }),
        getTriggerBounding: () => triggerRect,
        getWrapperBounding: () => wrapperRect,
        getPopupContainerRect: () => containerRect,
        getContainer: () => ({ clientWidth: 320, clientHeight: 342 }),
        containerIsBody: () => false,
        containerIsRelativeOrAbsolute: () => false,
      });

      const style = calcFoundation.calcPosition();
      const popupLeft = style.left + (style.translateX ?? 0) * wrapperRect.width;
      const popupTop = style.top + (style.translateY ?? 0) * wrapperRect.height;

      expect(popupLeft).toBeGreaterThanOrEqual(containerRect.left);
      expect(popupTop).toBeGreaterThanOrEqual(containerRect.top);
      expect(popupLeft + wrapperRect.width).toBeLessThanOrEqual(containerRect.right);
      expect(popupTop + wrapperRect.height).toBeLessThanOrEqual(containerRect.bottom);
    });
  });
});

it('wrapperClassName', () => {
    const wrapperWithMultipleChildren = mount(
        <Tooltip wrapperClassName='test' content={'hi bytedance'}>
            <Button>正常的多个按钮</Button>
            <Button>正常的多个按钮</Button>
        </Tooltip>
    );
    expect(wrapperWithMultipleChildren.exists('.test')).toEqual(true);
    const wrapperWithDisabledButton = mount(
        <Tooltip wrapperClassName='test' content={'hi bytedance'}>
            <Button disabled>正常的多个按钮</Button>
        </Tooltip>
    );
    expect(wrapperWithDisabledButton.exists('.test')).toEqual(true);
    const wrapperWithDisabledSelect = mount(
        <Tooltip wrapperClassName='test' content={'hi bytedance'}>
            <Select disabled placeholder='请选择业务线' style={{ width: 120 }}>
                <Select.Option value='abc'>抖音</Select.Option>
                <Select.Option value='hotsoon'>火山</Select.Option>
                <Select.Option value='jianying' disabled>剪映</Select.Option>
                <Select.Option value='xigua'>西瓜视频</Select.Option>
            </Select>
        </Tooltip>
    );
    expect(wrapperWithDisabledSelect.exists('.test')).toEqual(true);
});
