import Animation from '../../../semi-animation/src/Animation';
import Event from '../../../semi-animation/src/utils/Event';

describe('Animation lifecycle events', () => {
    it('delivers the final state to listeners after a once listener', () => {
        const animation = new Animation({ from: { opacity: 0 }, to: { opacity: 1 } });
        const calls = [];
        animation.once('rest', state => calls.push(['once', state]));
        animation.on('rest', state => calls.push(['on', state]));

        animation.end();

        expect(calls).toEqual([['once', { opacity: 1 }], ['on', { opacity: 1 }]]);
    });

    it('delivers an event to consecutive once listeners in registration order', () => {
        const events = new Event();
        const calls = [];
        events.once('rest', state => calls.push(['first', state]));
        events.once('rest', state => calls.push(['second', state]));

        events.emit('rest', { opacity: 1 });
        events.emit('rest', { opacity: 2 });

        expect(calls).toEqual([['first', { opacity: 1 }], ['second', { opacity: 1 }]]);
    });

    it('keeps later listeners when a listener unsubscribes itself', () => {
        const events = new Event();
        const calls = [];
        const first = value => {
            calls.push(['first', value]);
            events.off('frame', first);
        };
        events.on('frame', first);
        events.on('frame', value => calls.push(['second', value]));

        events.emit('frame', 1);
        events.emit('frame', 2);

        expect(calls).toEqual([['first', 1], ['second', 1], ['second', 2]]);
    });

    it('defers a newly registered listener until the next event', () => {
        const events = new Event();
        const calls = [];
        const late = value => calls.push(['late', value]);
        const first = value => {
            calls.push(['first', value]);
            events.off('frame', first);
            events.on('frame', late);
        };
        events.on('frame', first);
        events.on('frame', value => calls.push(['second', value]));

        events.emit('frame', 1);
        events.emit('frame', 2);

        expect(calls).toEqual([['first', 1], ['second', 1], ['second', 2], ['late', 2]]);
    });

    it('preserves ordinary listener order and all event arguments', () => {
        const events = new Event();
        const calls = [];
        events.on('frame', (...args) => calls.push(['first', ...args]));
        events.on('frame', (...args) => calls.push(['second', ...args]));
        events.on('rest', () => calls.push(['rest']));

        expect(events.emit('frame', 1, 'value')).toBe(true);

        expect(calls).toEqual([['first', 1, 'value'], ['second', 1, 'value']]);
        expect(events.emit('missing')).toBe(false);
    });

    it('does not invoke listeners removed before the event', () => {
        const events = new Event();
        const calls = [];
        const removed = () => calls.push('removed');
        events.on('rest', removed);
        events.on('rest', () => calls.push('remaining'));
        events.off('rest', removed);

        events.emit('rest');

        expect(calls).toEqual(['remaining']);
    });

    it('removes once listeners before a later independent emission', () => {
        const events = new Event();
        const calls = [];
        events.on('rest', value => calls.push(['on', value]));
        events.once('rest', value => calls.push(['once', value]));

        events.emit('rest', 1);
        events.emit('rest', 2);

        expect(calls).toEqual([['on', 1], ['once', 1], ['on', 2]]);
    });
});
