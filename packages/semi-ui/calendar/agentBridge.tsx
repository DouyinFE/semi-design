import React from 'react';
import { useAgentComponent } from '@ui-connect/core';
import { createSyntheticAgentEvent, extractAgentText, parseAgentDate } from '../_utils/agent';
import type { EventObject } from '@douyinfe/semi-foundation/calendar/foundation';

interface CalendarAgentBridgeProps {
    getElement: () => HTMLElement | null;
    mode?: string;
    displayValue?: Date;
    events?: EventObject[];
    header?: React.ReactNode;
    onClick?: (e: React.MouseEvent, value: Date) => void
}

export function CalendarAgentBridge({
    getElement,
    mode,
    displayValue,
    events,
    header,
    onClick,
}: CalendarAgentBridgeProps): React.ReactElement | null {
    useAgentComponent(() => ({
        type: 'calendar',
        getElement,
        getMeta: () => ({
            label: extractAgentText(header) || undefined,
        }),
        getState: () => ({
            mode: mode || 'week',
            displayValue: displayValue instanceof Date ? displayValue.toISOString() : undefined,
            eventCount: Array.isArray(events) ? events.length : 0,
        }),
        getItems: () =>
            (events || []).map(ev => ({
                key: ev.key,
                allDay: Boolean(ev.allDay),
                start: ev.start instanceof Date ? ev.start.toISOString() : undefined,
                end: ev.end instanceof Date ? ev.end.toISOString() : undefined,
                text: extractAgentText(ev.children),
            })),
        actions:
            typeof onClick === 'function'
                ? {
                    clickDate: {
                        description: 'Trigger calendar date click handler with an ISO date string',
                        inputSchema: {
                            type: 'object' as const,
                            properties: {
                                date: {
                                    type: 'string' as const,
                                    description: 'ISO date string (e.g. YYYY-MM-DD)',
                                },
                            },
                        },
                        execute: (params?: Record<string, any>) => {
                            const targetDate = params?.date
                                ? parseAgentDate(String(params.date))
                                : (displayValue || new Date());
                            if (!targetDate || Number.isNaN(targetDate.getTime())) {
                                throw new Error(`Invalid calendar date: ${String(params?.date)}`);
                            }
                            onClick(createSyntheticAgentEvent(getElement()) as any, targetDate);
                        },
                    },
                }
                : undefined,
    }));
    return null;
}
