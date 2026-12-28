import React from 'react';

/**
 * Returns true when a direct `data-agent-secret` prop value opts into secret redaction.
 * Explicit falsy values (`false`, `'false'`, `null`, `undefined`) do not mark the field secret.
 */
export function isAgentSecretProp(value: unknown): boolean {
    return (
        value !== undefined &&
        value !== null &&
        value !== false &&
        String(value).trim().toLowerCase() !== 'false'
    );
}

/**
 * Builds a minimal safe synthetic event fallback for Semi Foundation handlers
 * that expect an event object with stopPropagation/preventDefault/target.
 */
export function createSyntheticAgentEvent(target?: Element | null): any {
    const resolvedTarget = target ?? undefined;
    return {
        target: resolvedTarget,
        currentTarget: resolvedTarget,
        preventDefault: () => {},
        stopPropagation: () => {},
        persist: () => {},
        nativeEvent: {
            target: resolvedTarget,
            preventDefault: () => {},
            stopPropagation: () => {},
            stopImmediatePropagation: () => {},
        },
    };
}

/**
 * Extracts readable plain text from a ReactNode (for Semi title/label/children props).
 */
export function extractAgentText(node: React.ReactNode): string | undefined {
    const parts: string[] = [];
    const walk = (item: React.ReactNode): void => {
        if (item === null || item === undefined || typeof item === 'boolean') {
            return;
        }
        if (typeof item === 'string' || typeof item === 'number') {
            const text = String(item).trim();
            if (text) {
                parts.push(text);
            }
            return;
        }
        if (Array.isArray(item)) {
            for (const child of item) {
                walk(child);
            }
            return;
        }
        if (React.isValidElement(item)) {
            const props = item.props as (Record<string, unknown> & { children?: React.ReactNode; text?: unknown }) | null;
            if (props && (isAgentSecretProp(props['data-agent-secret']) || isAgentSecretProp(props['data-agent-ignore']))) {
                return;
            }
            if (props && typeof props.text === 'string' && props.text.trim()) {
                parts.push(props.text.trim());
                return;
            }
            if (props && 'children' in props) {
                walk(props.children);
            }
            return;
        }
        if (typeof item === 'object' && 'text' in (item as unknown as Record<string, unknown>)) {
            walk((item as { text?: React.ReactNode }).text);
        }
    };
    walk(node);
    const joined = parts.join(' ').replace(/\s+/g, ' ').trim();
    return joined || undefined;
}

/**
 * Produces a lightweight JSON-safe summary for table rows or option values.
 */
export function toAgentSerializable(value: unknown, depth = 0): unknown {
    if (value === null || value === undefined || typeof value === 'boolean' || typeof value === 'number') {
        return value;
    }
    if (typeof value === 'string') {
        return value.length > 160 ? `${value.slice(0, 157)}...` : value;
    }
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? undefined : value.toISOString();
    }
    if (depth >= 2) {
        return undefined;
    }
    if (Array.isArray(value)) {
        return value
            .slice(0, 10)
            .map(item => toAgentSerializable(item, depth + 1))
            .filter(item => item !== undefined);
    }
    if (typeof value === 'object' && !React.isValidElement(value)) {
        const result: Record<string, unknown> = {};
        let count = 0;
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
            if (k.startsWith('_') || typeof v === 'function') {
                continue;
            }
            const serialized = toAgentSerializable(v, depth + 1);
            if (serialized !== undefined) {
                result[k] = serialized;
                count += 1;
                if (count >= 12) {
                    break;
                }
            }
        }
        return result;
    }
    return undefined;
}

/**
 * Deterministically resolves an option by exact value first, falling back to a unique
 * plain-text label match. Throws on ambiguity instead of guessing.
 */
export function resolveAgentOption<T>(
    options: readonly T[],
    target: unknown,
    getValue: (option: T) => unknown,
    getLabel: (option: T) => string | undefined,
    kind = 'Option'
): T | undefined {
    const exactMatches = options.filter(option => getValue(option) === target);
    if (exactMatches.length === 1) {
        return exactMatches[0];
    }
    if (exactMatches.length > 1) {
        throw new Error(`Ambiguous ${kind.toLowerCase()} value "${String(target)}" (${exactMatches.length} matches).`);
    }

    const targetLabel = String(target);
    const labelMatches = options.filter(option => {
        const label = getLabel(option);
        return label !== undefined && label === targetLabel;
    });
    if (labelMatches.length === 1) {
        return labelMatches[0];
    }
    if (labelMatches.length > 1) {
        throw new Error(
            `Ambiguous ${kind.toLowerCase()} label "${targetLabel}" (${labelMatches.length} matches). Pass an exact value instead.`
        );
    }
    return undefined;
}
