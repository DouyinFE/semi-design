import React from 'react';
import ReactDOM from 'react-dom';
import { renderToString } from 'react-dom/server';
import { act } from 'react-dom/test-utils';
import Avatar from '../index';

function avatars() {
    return <div>
        <Avatar topSlot={{ text: 'Live' }}>A</Avatar>
        <Avatar topSlot={{ text: 'Live', gradientStart: 'red', gradientEnd: 'rgb(0, 0, 255)' }}>B</Avatar>
    </div>;
}
function checkGradients(root) {
    const svgs = [...root.querySelectorAll('.semi-avatar-top_slot-bg-svg svg')];
    const ids = svgs.map(svg => svg.querySelector('linearGradient').id);
    svgs.forEach((svg, index) => expect(svg.querySelector('path').getAttribute('fill')).toBe(`url(#${ids[index]})`));
    expect(new Set(ids).size).toBe(2);
}
describe('Avatar topSlot SSR', () => {
    it('renders the same gradient ids on every server render', () => {
        const first = renderToString(avatars());
        expect(first).toBe(renderToString(avatars()));
        const container = document.createElement('div');
        container.innerHTML = first;
        checkGradients(container);
    });
    it('hydrates without an attribute mismatch', () => {
        const container = document.createElement('div');
        document.body.appendChild(container);
        container.innerHTML = renderToString(avatars());
        const errors = rs.spyOn(console, 'error');
        try {
            act(() => {
                ReactDOM.hydrate(avatars(), container);
            });
            expect(errors.mock.calls.filter(args => /did not match|hydration/i.test(args.join(' ')))).toHaveLength(0);
            checkGradients(container);
        } finally {
            errors.mockRestore();
            ReactDOM.unmountComponentAtNode(container);
            container.remove();
        }
    });
});
