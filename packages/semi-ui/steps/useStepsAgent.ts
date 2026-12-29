import React, { Children, isValidElement, useRef } from 'react';
import { useAgentComponent } from '@ui-connect/core';
import { extractAgentText } from '../_utils/agent';

export function useStepsAgent(props: {
    current?: number;
    initial?: number;
    status?: string;
    children?: React.ReactNode;
    onChange?: (current: number) => void;
    'aria-label'?: string
}) {
    const rootRef = useRef<HTMLDivElement>(null);
    const current = props.current ?? 0;
    const initial = props.initial ?? 0;
    const status = props.status ?? 'process';

    const resolveSteps = () => {
        const filtered = Children.toArray(props.children).filter(c => isValidElement(c)) as Array<React.ReactElement<any>>;
        return filtered.map((child, idx) => {
            const stepNumber = initial + idx;
            const itemStatus =
                child.props.status ||
                (stepNumber === current ? status : stepNumber < current ? 'finish' : 'wait');
            return {
                index: stepNumber,
                title: extractAgentText(child.props.title),
                description: extractAgentText(child.props.description),
                status: itemStatus,
                active: stepNumber === current,
            };
        });
    };

    useAgentComponent(() => ({
        type: 'steps',
        getElement: () => rootRef.current,
        getMeta: () => ({
            label: props['aria-label'] || undefined,
        }),
        getState: () => ({
            current,
            status,
            count: resolveSteps().length,
        }),
        getItems: resolveSteps,
        actions:
            typeof props.onChange === 'function'
                ? {
                    setCurrent: {
                        description: 'Switch active step by index or title',
                        inputSchema: {
                            type: 'object' as const,
                            properties: {
                                index: { type: 'number' as const },
                                step: { type: 'number' as const },
                                title: { type: 'string' as const },
                            },
                        },
                        execute: (params?: Record<string, any>) => {
                            const items = resolveSteps();
                            let target = items.find(
                                item =>
                                    item.index === params?.index ||
                                    (params?.title != null && item.title === String(params.title))
                            );
                            if (!target && typeof params?.step === 'number') {
                                target = items[params.step];
                            }
                            if (!target) {
                                throw new Error(`Step not found: ${JSON.stringify(params)}`);
                            }
                            if (target.index !== current) {
                                props.onChange?.(target.index);
                            }
                        },
                    },
                }
                : undefined,
    }));

    return rootRef;
}
