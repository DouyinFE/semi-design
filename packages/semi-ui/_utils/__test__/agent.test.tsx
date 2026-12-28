import React, { useState } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { createTools } from '@ui-connect/core/bridge';
import {
    Button,
    Dropdown,
    Form,
    Input,
    InputNumber,
    List,
    Modal,
    Popconfirm,
    Select,
    Switch,
    Table,
    Tooltip,
} from '../../index';

interface SnapshotNode {
    ref: string;
    type: string;
    label?: string;
    row?: string;
    state?: Record<string, unknown>;
    errors?: string[];
    masked?: boolean;
    confirm?: string;
    actions: string[];
    children?: SnapshotNode[]
}

function flattenNodes(nodes: SnapshotNode[]): SnapshotNode[] {
    const out: SnapshotNode[] = [];
    const walk = (list: SnapshotNode[]) => {
        for (const item of list) {
            out.push(item);
            if (item.children) {
                walk(item.children);
            }
        }
    };
    walk(nodes);
    return out;
}

function createBridgeHelpers(
    options?: Parameters<typeof createTools>[0]
) {
    const toolset = createTools(options);
    const byName = Object.fromEntries(toolset.tools.map(tool => [tool.name, tool]));
    return {
        dispose: toolset.dispose,
        snapshot: async () => (await byName.ui_snapshot.execute({})) as { components: SnapshotNode[] },
        query: async (input: Record<string, unknown>) =>
            (await byName.ui_query.execute(input)) as { components: Array<Record<string, unknown>> },
        actRaw: (ref: string, action: string, args?: Record<string, unknown>) =>
            byName.ui_act.execute({
                ref,
                action,
                ...(args ? { args } : {}),
            }) as Promise<Record<string, unknown>>,
        act: async (ref: string, action: string, args?: Record<string, unknown>) => {
            let result!: {
                ok?: boolean;
                status?: string;
                toolExecuted?: boolean;
                changes?: Array<{ ref: string; key: string; value: unknown }>;
                error?: { message: string; code?: string }
            };
            await act(async () => {
                result = (await byName.ui_act.execute({
                    ref,
                    action,
                    ...(args ? { args } : {}),
                })) as {
                    ok?: boolean;
                    status?: string;
                    toolExecuted?: boolean;
                    changes?: Array<{ ref: string; key: string; value: unknown }>;
                    error?: { message: string; code?: string }
                };
            });
            return result;
        },
    };
}

describe('Semi UI @ui-connect/core agent contract', () => {
    afterEach(() => {
        cleanup();
    });

    it('supports ui_snapshot, ui_query, and controlled ui_act round-trip', async () => {
        const submitted: Array<{ name: string; role: string }> = [];

        function ControlledDemo() {
            const [name, setName] = useState('Alice');
            const [role, setRole] = useState('viewer');
            return (
                <div>
                    <Input aria-label="Member Name" value={name} onChange={value => setName(value)} />
                    <Select
                        aria-label="Member Role"
                        value={role}
                        onChange={value => setRole(String(value))}
                        optionList={[
                            { value: 'viewer', label: 'Viewer' },
                            { value: 'admin', label: 'Admin' },
                        ]}
                    />
                    <Button onClick={() => submitted.push({ name, role })}>Save Member</Button>
                </div>
            );
        }

        const bridge = createBridgeHelpers();
        try {
            render(<ControlledDemo />);
            const snap = await bridge.snapshot();
            const all = flattenNodes(snap.components);
            const nameInput = all.find(node => node.type === 'input' && node.label === 'Member Name');
            const roleSelect = all.find(node => node.type === 'select' && node.label === 'Member Role');
            const saveBtn = all.find(node => node.type === 'button' && node.label === 'Save Member');

            expect(nameInput).toBeDefined();
            expect(roleSelect).toBeDefined();
            expect(saveBtn).toBeDefined();
            if (!nameInput || !roleSelect || !saveBtn) {
                throw new Error('Expected controlled inputs and button to be registered');
            }

            const detail = await bridge.query({ ref: roleSelect.ref });
            expect(detail.components[0]?.items).toEqual([
                { value: 'viewer', label: 'Viewer' },
                { value: 'admin', label: 'Admin' },
            ]);

            const setNameRes = await bridge.act(nameInput.ref, 'setValue', { value: 'Bob' });
            expect(setNameRes.ok).toBe(true);

            const selectRes = await bridge.act(roleSelect.ref, 'setValue', { value: 'admin' });
            expect(selectRes.ok).toBe(true);

            const clickRes = await bridge.act(saveBtn.ref, 'click');
            expect(clickRes.ok).toBe(true);
            expect(submitted).toEqual([{ name: 'Bob', role: 'admin' }]);
        } finally {
            bridge.dispose();
        }
    });

    it('derives Form labels and validation errors via standard W3C ARIA attributes', async () => {
        const bridge = createBridgeHelpers();
        try {
            render(
                <Form aria-label="Profile Form">
                    <Form.Input
                        field="email"
                        label="Work Email"
                        rules={[{ required: true, message: 'Work email is required' }]}
                    />
                    <Form.Rating field="score" label="Satisfaction" initValue={3} />
                </Form>
            );
            const snap1 = await bridge.snapshot();
            const all1 = flattenNodes(snap1.components);
            const form = all1.find(node => node.type === 'form');
            const rating = all1.find(node => node.type === 'rating');

            expect(form).toBeDefined();
            expect(rating?.label).toBe('Satisfaction');
            if (!form) {
                throw new Error('Expected Form to be registered');
            }

            await expect(bridge.act(form.ref, 'submit')).rejects.toThrow(/validation failed/i);

            const snap2 = await bridge.snapshot();
            const emailInput = flattenNodes(snap2.components).find(
                node => node.type === 'input' && node.label === 'Work Email'
            );
            expect(emailInput).toBeDefined();
            expect(emailInput?.errors).toContain('Work email is required');
        } finally {
            bridge.dispose();
        }
    });

    it('derives Table column headers and row context for inline controls', async () => {
        const bridge = createBridgeHelpers();
        try {
            render(
                <Table
                    pagination={false}
                    columns={[
                        { title: 'Channel', dataIndex: 'name' },
                        {
                            title: 'Status',
                            dataIndex: 'enabled',
                            render: (value: boolean) => <Switch checked={value} />,
                        },
                        {
                            title: 'Weight',
                            dataIndex: 'weight',
                            render: (value: number) => <InputNumber value={value} />,
                        },
                    ]}
                    dataSource={[{ key: '1', name: 'OpenAI', enabled: true, weight: 10 }]}
                />
            );
            const snap = await bridge.snapshot();
            const all = flattenNodes(snap.components);
            const rowSwitch = all.find(node => node.type === 'switch');
            const rowWeight = all.find(node => node.type === 'input-number');

            expect(rowSwitch?.label).toBe('Status');
            expect(rowSwitch?.row).toBe('OpenAI');
            expect(rowWeight?.label).toBe('Weight');
            expect(rowWeight?.row).toBe('OpenAI');
        } finally {
            bridge.dispose();
        }
    });

    it('handles Portal overlays for Modal masking and Dropdown item selection', async () => {
        let picked = '';
        const bridge = createBridgeHelpers();
        try {
            const { rerender } = render(
                <div>
                    <Button>Background Action</Button>
                    <Modal visible title="Confirm Delete" okType="danger" motion={false}>
                        <div>Delete this record?</div>
                    </Modal>
                </div>
            );
            const modalSnap = await bridge.snapshot();
            const modalNodes = flattenNodes(modalSnap.components);
            const modal = modalNodes.find(node => node.type === 'modal');
            const bgButton = modalNodes.find(
                node => node.type === 'button' && node.label === 'Background Action'
            );

            expect(modal?.label).toBe('Confirm Delete');
            expect(bgButton?.masked).toBe(true);
            if (!bgButton) {
                throw new Error('Expected background button to be registered');
            }
            await expect(bridge.act(bgButton.ref, 'click')).rejects.toThrow();

            rerender(
                <Dropdown
                    visible
                    trigger="custom"
                    motion={false}
                    menu={[
                        { node: 'item', name: 'Export CSV', onClick: () => { picked = 'csv'; } },
                        { node: 'item', name: 'Archive', onClick: () => { picked = 'archive'; } },
                    ]}
                >
                    <Button>More Actions</Button>
                </Dropdown>
            );

            const ddSnap = await bridge.snapshot();
            const ddNodes = flattenNodes(ddSnap.components);
            const dropdown = ddNodes.find(node => node.type === 'dropdown');
            const exportItem = ddNodes.find(node => node.type === 'menu-item' && node.label === 'Export CSV');
            expect(dropdown).toBeDefined();
            expect(exportItem).toBeDefined();
            expect(ddNodes.some(node => node.type === 'button' && node.label === 'More Actions')).toBe(true);
            if (!dropdown || !exportItem) {
                throw new Error('Expected Dropdown and menu item to be registered');
            }

            const clickItemRes = await bridge.act(exportItem.ref, 'click');
            expect(clickItemRes.ok).toBe(true);
            expect(picked).toBe('csv');
        } finally {
            bridge.dispose();
        }
    });

    it('preserves external refs and Tooltip trigger wrapping without regressions', async () => {
        const buttonRef = React.createRef<Button>();
        const inputRef = React.createRef<HTMLInputElement>();
        let clicked = false;

        const bridge = createBridgeHelpers();
        try {
            render(
                <div>
                    <Tooltip content="Save tip">
                        <Button ref={buttonRef} onClick={() => { clicked = true; }}>
                            Save
                        </Button>
                    </Tooltip>
                    <Input ref={inputRef} aria-label="Alias" defaultValue="semi" />
                </div>
            );

            expect(buttonRef.current).toBeTruthy();
            expect(inputRef.current).toBeInstanceOf(HTMLInputElement);

            const snap = await bridge.snapshot();
            const saveBtn = flattenNodes(snap.components).find(
                node => node.type === 'button' && node.label === 'Save'
            );
            expect(saveBtn).toBeDefined();
            if (!saveBtn) {
                throw new Error('Expected Save button to be registered');
            }
            const res = await bridge.act(saveBtn.ref, 'click');
            expect(res.ok).toBe(true);
            expect(clicked).toBe(true);
        } finally {
            bridge.dispose();
        }
    });

    it('redacts password inputs and honors ancestor or direct data-agent-secret on normal Inputs', async () => {
        const bridge = createBridgeHelpers();
        try {
            const { container } = render(
                <div>
                    <Input aria-label="Password Mode" mode="password" defaultValue="pw123" />
                    <Input aria-label="Password Type" type="password" defaultValue="pw456" />
                    <div data-agent-secret="true">
                        <Input aria-label="API Key" defaultValue="sk_live_abc" />
                    </div>
                    <Input aria-label="Access Token" data-agent-secret="true" prefix="sk_" defaultValue="tok_xyz" />
                    <Input aria-label="Nullable Secret" data-agent-secret={null as unknown as string} defaultValue="visible-null" />
                    <Input aria-label="False Secret" data-agent-secret="false" defaultValue="visible-false" />
                    <Input aria-label="Display Name" defaultValue="Alice" />
                </div>
            );

            const accessTokenWrapper = container.querySelector('input[aria-label="Access Token"]')?.closest('.semi-input-wrapper');
            expect(accessTokenWrapper?.hasAttribute('data-agent-secret')).toBe(true);
            const falseSecretInput = container.querySelector('input[aria-label="False Secret"]');
            expect(falseSecretInput?.hasAttribute('data-agent-secret')).toBe(false);
            expect(falseSecretInput?.closest('.semi-input-wrapper')?.hasAttribute('data-agent-secret')).toBe(false);

            const snap = await bridge.snapshot();
            const all = flattenNodes(snap.components);
            const byLabel = (label: string) => all.find(node => node.type === 'input' && node.label === label);

            expect(byLabel('Password Mode')?.state?.value).toBe('[redacted]');
            expect(byLabel('Password Type')?.state?.value).toBe('[redacted]');
            expect(byLabel('API Key')?.state?.value).toBe('[redacted]');
            expect(byLabel('Access Token')?.state?.value).toBe('[redacted]');
            expect(byLabel('Nullable Secret')?.state?.value).toBe('visible-null');
            expect(byLabel('False Secret')?.state?.value).toBe('visible-false');
            expect(byLabel('Display Name')?.state?.value).toBe('Alice');
        } finally {
            bridge.dispose();
        }
    });

    it('keeps Table and List counts without exposing raw dataSource records or hidden fields', async () => {
        const bridge = createBridgeHelpers();
        try {
            render(
                <div>
                    <Table
                        pagination={false}
                        columns={[
                            { title: 'Customer', dataIndex: 'name' },
                            {
                                title: 'Phone',
                                dataIndex: 'phone',
                                render: () => '138****5678',
                            },
                        ]}
                        dataSource={[
                            {
                                key: '1',
                                name: 'Alice',
                                phone: '13812345678',
                                internalRiskScore: 'HIGH_SECRET_99',
                            },
                        ]}
                    />
                    <List
                        header="Recent Orders"
                        dataSource={[
                            {
                                id: 'ord-1',
                                title: 'Order #1',
                                secretNote: 'DO_NOT_EXPOSE_LIST_FIELD',
                            },
                        ]}
                        renderItem={item => <List.Item main={item.title} />}
                    />
                    <List header="Static Items">
                        <List.Item main="Alpha" />
                        <List.Item main="Beta" />
                    </List>
                </div>
            );

            const snap = await bridge.snapshot();
            const serializedSnap = JSON.stringify(snap);
            expect(serializedSnap).not.toContain('13812345678');
            expect(serializedSnap).not.toContain('HIGH_SECRET_99');
            expect(serializedSnap).not.toContain('DO_NOT_EXPOSE_LIST_FIELD');

            const all = flattenNodes(snap.components);
            const table = all.find(node => node.type === 'table');
            const recentList = all.find(node => node.type === 'list' && node.label === 'Recent Orders');
            const staticList = all.find(node => node.type === 'list' && node.label === 'Static Items');

            expect(table?.state).toEqual({ rowCount: 1 });
            expect(recentList?.state).toEqual({ count: 1, loading: false });
            expect(staticList?.state).toEqual({ count: 2, loading: false });
            if (!table || !recentList) {
                throw new Error('Expected Table and List components to be registered');
            }

            const tableDetail = await bridge.query({ ref: table.ref });
            expect(tableDetail.components[0]?.items).toBeUndefined();
            expect(JSON.stringify(tableDetail)).not.toContain('13812345678');
            expect(JSON.stringify(tableDetail)).not.toContain('HIGH_SECRET_99');

            const listDetail = await bridge.query({ ref: recentList.ref });
            expect(listDetail.components[0]?.items).toBeUndefined();
            expect(JSON.stringify(listDetail)).not.toContain('DO_NOT_EXPOSE_LIST_FIELD');
        } finally {
            bridge.dispose();
        }
    });

    it('honors explicit data-agent-confirm on Dropdown items without forcing confirm on all danger items', async () => {
        const triggered: string[] = [];
        const confirmMessages: string[] = [];
        let allowConfirm = false;

        const bridge = createBridgeHelpers({
            confirm: ({ message }) => {
                confirmMessages.push(message);
                return allowConfirm;
            },
        });
        try {
            render(
                <div>
                    <Dropdown
                        visible
                        trigger="custom"
                        motion={false}
                        render={
                            <Dropdown.Menu>
                                <Dropdown.Item
                                    type="danger"
                                    onClick={() => { triggered.push('clear-draft'); }}
                                >
                                    Clear Draft
                                </Dropdown.Item>
                                <Dropdown.Item
                                    type="danger"
                                    data-agent-confirm="Confirm deleting this order?"
                                    onClick={() => { triggered.push('delete-order'); }}
                                >
                                    Delete Order
                                </Dropdown.Item>
                            </Dropdown.Menu>
                        }
                    >
                        <Button>Row Actions</Button>
                    </Dropdown>
                    <Dropdown
                        visible
                        trigger="custom"
                        motion={false}
                        menu={[
                            {
                                node: 'item',
                                name: 'Purge Cache',
                                active: true,
                                'data-agent-confirm': 'Confirm purging cache?',
                                onClick: () => { triggered.push('purge-cache'); },
                            },
                        ]}
                    >
                        <Button>System Actions</Button>
                    </Dropdown>
                </div>
            );

            const snap = await bridge.snapshot();
            const all = flattenNodes(snap.components);
            const clearDraft = all.find(node => node.type === 'menu-item' && node.label === 'Clear Draft');
            const deleteOrder = all.find(node => node.type === 'menu-item' && node.label === 'Delete Order');
            const purgeCache = all.find(node => node.type === 'menu-item' && node.label === 'Purge Cache');

            expect(clearDraft?.confirm).toBeUndefined();
            expect(deleteOrder?.confirm).toBe('Confirm deleting this order?');
            expect(purgeCache?.confirm).toBe('Confirm purging cache?');
            expect(purgeCache?.state?.selected).toBe(true);
            if (!clearDraft || !deleteOrder || !purgeCache) {
                throw new Error('Expected Dropdown menu items to be registered');
            }

            // Danger item without explicit data-agent-confirm executes directly without confirmation.
            const clearRes = await bridge.act(clearDraft.ref, 'click');
            expect(clearRes.ok).toBe(true);
            expect(confirmMessages).toEqual([]);
            expect(triggered).toEqual(['clear-draft']);

            // Explicit data-agent-confirm blocks execution when rejected.
            const rejectedRes = await bridge.act(deleteOrder.ref, 'click');
            expect(rejectedRes).toMatchObject({ status: 'rejected', toolExecuted: false });
            expect(confirmMessages).toEqual(['Confirm deleting this order?']);
            expect(triggered).toEqual(['clear-draft']);

            // Explicit data-agent-confirm executes once approved (both JSX and menu prop forms).
            allowConfirm = true;
            const deleteRes = await bridge.act(deleteOrder.ref, 'click');
            expect(deleteRes.ok).toBe(true);
            const purgeRes = await bridge.act(purgeCache.ref, 'click');
            expect(purgeRes.ok).toBe(true);
            expect(confirmMessages).toEqual([
                'Confirm deleting this order?',
                'Confirm deleting this order?',
                'Confirm purging cache?',
            ]);
            expect(triggered).toEqual(['clear-draft', 'delete-order', 'purge-cache']);
        } finally {
            bridge.dispose();
        }
    });

    it('keeps nested Dropdown submenu items unmasked and clickable inside an open Modal', async () => {
        let nestedPicked = false;
        const bridge = createBridgeHelpers();
        try {
            render(
                <Modal visible title="Settings Modal" motion={false}>
                    <Dropdown
                        visible
                        trigger="custom"
                        motion={false}
                        render={
                            <Dropdown.Menu>
                                <Dropdown
                                    visible
                                    trigger="custom"
                                    motion={false}
                                    position="rightTop"
                                    render={
                                        <Dropdown.Menu>
                                            <Dropdown.Item
                                                onClick={() => { nestedPicked = true; }}
                                            >
                                                Deep Action
                                            </Dropdown.Item>
                                        </Dropdown.Menu>
                                    }
                                >
                                    <Dropdown.Item>More Submenu</Dropdown.Item>
                                </Dropdown>
                            </Dropdown.Menu>
                        }
                    >
                        <Button>Open Nested</Button>
                    </Dropdown>
                </Modal>
            );

            const snap = await bridge.snapshot();
            const deepItem = flattenNodes(snap.components).find(
                node => node.type === 'menu-item' && node.label === 'Deep Action'
            );
            expect(deepItem).toBeDefined();
            expect(deepItem?.masked).toBeUndefined();
            if (!deepItem) {
                throw new Error('Expected nested submenu item to be registered');
            }

            const res = await bridge.act(deepItem.ref, 'click');
            expect(res.ok).toBe(true);
            expect(nestedPicked).toBe(true);
        } finally {
            bridge.dispose();
        }
    });

    it('blocks Popconfirm ok action when okButtonProps.disabled is true or becomes disabled during confirmation', async () => {
        let confirmed = 0;
        let confirmPrompts = 0;
        let resolvePendingConfirm: ((approved: boolean) => void) | undefined;

        const bridge = createBridgeHelpers({
            confirm: () => {
                confirmPrompts += 1;
                return new Promise<boolean>(resolve => {
                    resolvePendingConfirm = resolve;
                });
            },
        });
        try {
            const { rerender } = render(
                <Popconfirm
                    visible
                    trigger="custom"
                    motion={false}
                    title="Delete cluster?"
                    okButtonProps={{ disabled: true }}
                    onConfirm={() => { confirmed += 1; }}
                >
                    <Button>Delete Cluster</Button>
                </Popconfirm>
            );

            const disabledSnap = await bridge.snapshot();
            const disabledPop = flattenNodes(disabledSnap.components).find(node => node.type === 'popconfirm');
            expect(disabledPop).toBeDefined();
            expect(disabledPop?.state?.okDisabled).toBe(true);
            expect(disabledPop?.actions).not.toContain('ok');
            expect(disabledPop?.actions).toContain('cancel');
            if (!disabledPop) {
                throw new Error('Expected Popconfirm to be registered');
            }

            // Disabled ok button cannot be executed and does not even prompt for confirmation.
            await expect(bridge.act(disabledPop.ref, 'ok')).rejects.toThrow();
            expect(confirmPrompts).toBe(0);
            expect(confirmed).toBe(0);

            // Re-enable ok button, start confirmation, then disable ok before approval resolves.
            rerender(
                <Popconfirm
                    visible
                    trigger="custom"
                    motion={false}
                    title="Delete cluster?"
                    okButtonProps={{ disabled: false }}
                    onConfirm={() => { confirmed += 1; }}
                >
                    <Button>Delete Cluster</Button>
                </Popconfirm>
            );

            const enabledSnap = await bridge.snapshot();
            const enabledPop = flattenNodes(enabledSnap.components).find(node => node.type === 'popconfirm');
            expect(enabledPop?.actions.some(sig => sig.startsWith('ok'))).toBe(true);
            if (!enabledPop) {
                throw new Error('Expected enabled Popconfirm to be registered');
            }

            const racePromise = bridge.actRaw(enabledPop.ref, 'ok');
            await new Promise(resolve => setTimeout(resolve, 0));
            expect(confirmPrompts).toBe(1);

            rerender(
                <Popconfirm
                    visible
                    trigger="custom"
                    motion={false}
                    title="Delete cluster?"
                    okButtonProps={{ disabled: true }}
                    onConfirm={() => { confirmed += 1; }}
                >
                    <Button>Delete Cluster</Button>
                </Popconfirm>
            );

            await act(async () => {
                resolvePendingConfirm?.(true);
                await expect(racePromise).rejects.toThrow();
            });
            expect(confirmed).toBe(0);

            // When ok remains enabled through approval, onConfirm runs normally.
            rerender(
                <Popconfirm
                    visible
                    trigger="custom"
                    motion={false}
                    title="Delete cluster?"
                    okButtonProps={{ disabled: false }}
                    onConfirm={() => { confirmed += 1; }}
                >
                    <Button>Delete Cluster</Button>
                </Popconfirm>
            );

            let okRes: Record<string, unknown> | undefined;
            const okPromise = bridge.actRaw(enabledPop.ref, 'ok');
            await new Promise(resolve => setTimeout(resolve, 0));
            await act(async () => {
                resolvePendingConfirm?.(true);
                okRes = await okPromise;
            });
            expect(okRes?.ok).toBe(true);
            expect(confirmed).toBe(1);
        } finally {
            bridge.dispose();
        }
    });

    it('awaits async Form validation on submit and does not leak secret field errors on parent Form state', async () => {
        let shouldPass = false;
        const submitted: Array<Record<string, unknown>> = [];
        const failed: Array<Record<string, unknown>> = [];

        const bridge = createBridgeHelpers();
        try {
            render(
                <Form
                    aria-label="Secret Key Form"
                    onSubmit={values => { submitted.push(values as Record<string, unknown>); }}
                    onSubmitFail={errors => { failed.push(errors as Record<string, unknown>); }}
                >
                    <Form.Input
                        field="apiKey"
                        label="API Key"
                        data-agent-secret="true"
                        initValue="sk_live_999"
                        validate={async (val: string) => {
                            await new Promise(resolve => setTimeout(resolve, 20));
                            return shouldPass ? '' : `Key ${val} is rejected`;
                        }}
                    />
                </Form>
            );

            const snap1 = await bridge.snapshot();
            const form = flattenNodes(snap1.components).find(node => node.type === 'form');
            expect(form).toBeDefined();
            if (!form) {
                throw new Error('Expected Form to be registered');
            }

            // Async validation failure must reject ui_act and trigger onSubmitFail without calling onSubmit.
            await expect(bridge.act(form.ref, 'submit')).rejects.toThrow(/validation failed/i);
            expect(submitted).toHaveLength(0);
            expect(failed).toHaveLength(1);

            const snapAfterFail = await bridge.snapshot();
            expect(JSON.stringify(snapAfterFail)).not.toContain('sk_live_999');
            const allAfterFail = flattenNodes(snapAfterFail.components);
            const formAfterFail = allAfterFail.find(node => node.type === 'form');
            const secretInput = allAfterFail.find(node => node.type === 'input' && node.label === 'API Key');
            expect(formAfterFail?.state).toEqual({ fieldCount: 1, errorCount: 1 });
            expect(formAfterFail?.state?.errors).toBeUndefined();
            expect(secretInput?.errors).toEqual(['[redacted]']);

            // Once async validation passes, submit resolves with ok: true and triggers onSubmit.
            shouldPass = true;
            const okRes = await bridge.act(form.ref, 'submit');
            expect(okRes.ok).toBe(true);
            expect(submitted).toEqual([{ apiKey: 'sk_live_999' }]);
        } finally {
            bridge.dispose();
        }
    });

    it('enforces max and triggers onExceed for multiple Select without passing exceeding values to onChange', async () => {
        const changes: unknown[] = [];
        const exceeded: Array<Record<string, unknown>> = [];

        function ControlledMaxSelect() {
            const [selected, setSelected] = useState<string[]>([]);
            return (
                <Select
                    aria-label="Primary Tag"
                    multiple
                    max={1}
                    value={selected}
                    onChange={val => {
                        changes.push(val);
                        setSelected(Array.isArray(val) ? val.map(String) : []);
                    }}
                    onExceed={opt => { exceeded.push(opt as Record<string, unknown>); }}
                    optionList={[
                        { value: 'a', label: 'Alpha' },
                        { value: 'b', label: 'Beta' },
                    ]}
                />
            );
        }

        const bridge = createBridgeHelpers();
        try {
            render(<ControlledMaxSelect />);
            const snap = await bridge.snapshot();
            const select = flattenNodes(snap.components).find(
                node => node.type === 'select' && node.label === 'Primary Tag'
            );
            expect(select?.state).toMatchObject({ multiple: true, max: 1 });
            if (!select) {
                throw new Error('Expected Select to be registered');
            }

            await expect(bridge.act(select.ref, 'setValue', { value: ['a', 'b'] })).rejects.toThrow(
                /Cannot select more than 1/
            );
            expect(changes).toEqual([]);
            expect(exceeded).toHaveLength(1);
            expect(exceeded[0]).toMatchObject({ value: 'b', label: 'Beta' });

            const okRes = await bridge.act(select.ref, 'setValue', { value: ['a'] });
            expect(okRes.ok).toBe(true);
            expect(changes).toEqual([['a']]);
        } finally {
            bridge.dispose();
        }
    });
});
