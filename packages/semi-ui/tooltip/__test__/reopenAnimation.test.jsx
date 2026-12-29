import React from 'react';
import { mount, genBeforeEach, genAfterEach } from '../../_test_/utils/tooltip';
import Tooltip from '../index';
import Dropdown from '../../dropdown';

['Tooltip', 'Dropdown'].forEach(kind => {
    describe(`${kind} reopening during animation`, () => {
        let wrapper;
        const instance = () => kind === 'Tooltip' ? wrapper.instance() : wrapper.instance().tooltipRef.current;
        const finishAnimation = () => instance().renderPortal().props.children.props.children.props.onAnimationEnd();
        const settle = () => new Promise(resolve => setTimeout(resolve, 100));

        beforeEach(genBeforeEach());
        afterEach(genAfterEach());

        const render = async props => {
            wrapper = mount(kind === 'Tooltip'
                ? <Tooltip visible trigger="custom" content="tip" {...props}><button>target</button></Tooltip>
                : <Dropdown visible trigger="custom" render={<Dropdown.Menu><Dropdown.Item>item</Dropdown.Item></Dropdown.Menu>} {...props}><button>target</button></Dropdown>);
            await settle();
            finishAnimation();
        };

        afterEach(() => wrapper && wrapper.unmount());

        [false, true].forEach(keepDOM => {
            it(`replays a show requested during leave with keepDOM=${keepDOM}`, async () => {
                await render({ keepDOM });
                wrapper.setProps({ visible: false });
                expect(instance().isAnimating).toBe(true);
                wrapper.setProps({ visible: true });
                finishAnimation();
                await settle();
                expect(instance().state.visible).toBe(true);
                expect(instance().state.displayNone).toBe(false);
            });
        });

        it('keeps a later hide as the final request', async () => {
            await render({});
            wrapper.setProps({ visible: false });
            wrapper.setProps({ visible: true });
            wrapper.setProps({ visible: false });
            finishAnimation();
            await settle();
            expect(instance().state.visible).toBe(false);
        });

        describe('with trigger="hover"', () => {
            const button = () => wrapper.find('button').first();
            const leaveAndStartClosing = async () => {
                button().simulate('mouseLeave');
                await settle();
                expect(instance().isAnimating).toBe(true);
            };
            const renderHovered = async props => {
                const Component = kind === 'Tooltip' ? Tooltip : Dropdown;
                wrapper = mount(<Component trigger="hover" content="tip" render={<span>menu</span>} {...props}><button>target</button></Component>);
                // jsdom does not track the pointer, so report the trigger as hovered
                button().getDOMNode().matches = () => true;
                button().simulate('mouseEnter');
                await settle();
                await settle();
                finishAnimation();
                expect(instance().state.visible).toBe(true);
            };

            [false, true].forEach(keepDOM => {
                it(`reopens when the pointer returns right before the leave motion ends with keepDOM=${keepDOM}`, async () => {
                    await renderHovered({ keepDOM });
                    await leaveAndStartClosing();
                    button().simulate('mouseEnter');
                    finishAnimation();
                    await settle();
                    await settle();
                    expect(instance().state.visible).toBe(true);
                    expect(instance().state.isInsert).toBe(true);
                    expect(instance().state.displayNone).toBe(false);
                });
            });

            it('stays closed when the pointer returns and leaves again', async () => {
                await renderHovered({});
                await leaveAndStartClosing();
                button().simulate('mouseEnter');
                button().simulate('mouseLeave');
                finishAnimation();
                await settle();
                await settle();
                expect(instance().state.visible).toBe(false);
                expect(instance().state.isInsert).toBe(false);
            });

            it('cancels the delayed show on unmount', async () => {
                await renderHovered({});
                await leaveAndStartClosing();
                button().simulate('mouseEnter');
                const show = sinon.spy(instance().foundation, 'show');
                wrapper.unmount();
                wrapper = null;
                await settle();
                expect(show.callCount).toBe(0);
            });
        });

        it('still reopens immediately with motion disabled', async () => {
            await render({ motion: false });
            wrapper.setProps({ visible: false });
            wrapper.setProps({ visible: true });
            await settle();
            expect(instance().state.visible).toBe(true);
        });
    });
});
