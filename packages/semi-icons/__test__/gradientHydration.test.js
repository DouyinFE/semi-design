import React from 'react';
import ReactDOM from 'react-dom';
import { renderToString } from 'react-dom/server';
import { act } from 'react-dom/test-utils';
import IconAILoading from '../src/icons/IconAILoading';
import IconAIBellLevel3 from '../src/icons/IconAIBellLevel3';
import IconAIEditLevel3 from '../src/icons/IconAIEditLevel3';
import IconAIFileLevel3 from '../src/icons/IconAIFileLevel3';
import IconAIFilledLevel3 from '../src/icons/IconAIFilledLevel3';
import IconAIImageLevel3 from '../src/icons/IconAIImageLevel3';
import IconAISearchLevel3 from '../src/icons/IconAISearchLevel3';
import IconAIStrokedLevel3 from '../src/icons/IconAIStrokedLevel3';
import IconAIWandLevel3 from '../src/icons/IconAIWandLevel3';

const icons = {
    IconAILoading,
    IconAIBellLevel3,
    IconAIEditLevel3,
    IconAIFileLevel3,
    IconAIFilledLevel3,
    IconAIImageLevel3,
    IconAISearchLevel3,
    IconAIStrokedLevel3,
    IconAIWandLevel3,
};

function gradientIds(root) {
    return [...root.querySelectorAll('linearGradient')].map(node => node.id);
}

function checkReferences(root) {
    root.querySelectorAll('svg').forEach(svg => {
        const id = svg.querySelector('linearGradient').id;
        const path = svg.querySelector('path');
        expect([path.getAttribute('fill'), path.getAttribute('stroke')]).toContain(`url(#${id})`);
    });
}

describe('gradient icon SSR', () => {
    it.each(Object.keys(icons))('%s renders the same markup on every server render', name => {
        const Icon = icons[name];
        expect(renderToString(<Icon />)).toBe(renderToString(<Icon />));
    });

    it.each(Object.keys(icons))('%s hydrates without an attribute mismatch', name => {
        const Icon = icons[name];
        const app = <div><Icon /><Icon /></div>;
        const container = document.createElement('div');
        document.body.appendChild(container);
        container.innerHTML = renderToString(app);
        const errors = rs.spyOn(console, 'error');
        try {
            act(() => {
                ReactDOM.hydrate(app, container);
            });
            expect(errors.mock.calls.filter(args => /did not match|hydration/i.test(args.join(' ')))).toHaveLength(0);
            checkReferences(container);
            expect(new Set(gradientIds(container)).size).toBe(2);
        } finally {
            errors.mockRestore();
            ReactDOM.unmountComponentAtNode(container);
            container.remove();
        }
    });

    it('keeps differently colored icons apart in server markup', () => {
        const container = document.createElement('div');
        container.innerHTML = renderToString(<div><IconAILoading /><IconAILoading fill={['red', 'rgba(0,0,255)']} /></div>);
        checkReferences(container);
        expect(new Set(gradientIds(container)).size).toBe(2);
    });
});
