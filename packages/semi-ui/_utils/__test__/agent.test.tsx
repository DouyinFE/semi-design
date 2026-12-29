import React, { useState } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { createTools } from '@ui-connect/core/bridge';
import {
    AutoComplete,
    Button,
    Calendar,
    Carousel,
    Cascader,
    Checkbox,
    CheckboxGroup,
    Col,
    ColorPicker,
    DatePicker,
    Descriptions,
    Dropdown,
    Form,
    ImagePreview,
    Input,
    InputNumber,
    List,
    Modal,
    Nav,
    Popconfirm,
    Radio,
    RadioGroup,
    Rating,
    Row,
    Select,
    SideSheet,
    Slider,
    Switch,
    Table,
    Tabs,
    TagInput,
    TextArea,
    TimePicker,
    Tooltip,
    Transfer,
    Tree,
    TreeSelect,
    Upload,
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
                    <Button htmlType="submit">Submit Profile</Button>
                </Form>
            );
            const snap1 = await bridge.snapshot();
            const all1 = flattenNodes(snap1.components);
            const form = all1.find(node => node.type === 'form');
            const rating = all1.find(node => node.type === 'rating');
            const submitBtn = all1.find(node => node.type === 'button' && node.label === 'Submit Profile');

            expect(form).toBeDefined();
            expect(form?.actions).not.toContain('submit');
            expect(rating?.label).toBe('Satisfaction');
            if (!form || !submitBtn) {
                throw new Error('Expected Form and submit button to be registered');
            }

            await bridge.act(submitBtn.ref, 'click');
            await new Promise(resolve => setTimeout(resolve, 20));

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

    it('does not leak secret field errors on parent Form state when submitting via submit button', async () => {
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
                    <Button htmlType="submit">Save Key</Button>
                </Form>
            );

            const snap1 = await bridge.snapshot();
            const all1 = flattenNodes(snap1.components);
            const form = all1.find(node => node.type === 'form');
            const saveBtn = all1.find(node => node.type === 'button' && node.label === 'Save Key');
            expect(form).toBeDefined();
            expect(form?.actions).not.toContain('submit');
            if (!form || !saveBtn) {
                throw new Error('Expected Form and Save Key button to be registered');
            }

            await bridge.act(saveBtn.ref, 'click');
            await new Promise(resolve => setTimeout(resolve, 50));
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

            // Once async validation passes, clicking Save Key triggers onSubmit.
            shouldPass = true;
            const okRes = await bridge.act(saveBtn.ref, 'click');
            expect(okRes.ok).toBe(true);
            await new Promise(resolve => setTimeout(resolve, 50));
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

    it('supports mounting Semi components before createTools() without requiring re-render (0.2.0 hot-attach)', async () => {
        let clicked = 0;
        render(
            <div>
                <Input aria-label="Pre-mounted Input" defaultValue="hello" />
                <Button onClick={() => { clicked += 1; }}>Pre-mounted Action</Button>
            </div>
        );

        const bridge = createBridgeHelpers();
        try {
            const snap = await bridge.snapshot();
            const all = flattenNodes(snap.components);
            const input = all.find(node => node.type === 'input' && node.label === 'Pre-mounted Input');
            const button = all.find(node => node.type === 'button' && node.label === 'Pre-mounted Action');

            expect(input?.state?.value).toBe('hello');
            expect(button).toBeDefined();
            if (!input || !button) {
                throw new Error('Expected pre-mounted components to be discoverable on hot-attach');
            }

            const setRes = await bridge.act(input.ref, 'setValue', { value: 'updated' });
            expect(setRes.ok).toBe(true);
            const clickRes = await bridge.act(button.ref, 'click');
            expect(clickRes.ok).toBe(true);
            expect(clicked).toBe(1);
        } finally {
            bridge.dispose();
        }
    });

    it('excludes <Input type="hidden" /> from snapshot and query while keeping visible sibling inputs', async () => {
        const bridge = createBridgeHelpers();
        try {
            render(
                <div>
                    <Input aria-label="CSRF Token" type="hidden" defaultValue="csrf_secret_123" />
                    <Input aria-label="Visible Name" defaultValue="Alice" />
                </div>
            );

            const snap = await bridge.snapshot();
            expect(JSON.stringify(snap)).not.toContain('csrf_secret_123');
            expect(JSON.stringify(snap)).not.toContain('CSRF Token');
            const all = flattenNodes(snap.components);
            expect(all.filter(node => node.type === 'input')).toHaveLength(1);
            expect(all.find(node => node.type === 'input')?.label).toBe('Visible Name');
        } finally {
            bridge.dispose();
        }
    });

    it('prevents bypassing a disabled submit button via Form and routes submission through the actual button', async () => {
        const submitted: Array<Record<string, unknown>> = [];

        const bridge = createBridgeHelpers();
        try {
            const { rerender } = render(
                <Form
                    aria-label="Guarded Submit Form"
                    onSubmit={values => { submitted.push(values as Record<string, unknown>); }}
                >
                    <Form.Input field="title" label="Title" initValue="Hello" />
                    <Button htmlType="submit" disabled>Save Draft</Button>
                </Form>
            );

            const snap1 = await bridge.snapshot();
            const all1 = flattenNodes(snap1.components);
            const form = all1.find(node => node.type === 'form');
            const disabledBtn = all1.find(node => node.type === 'button' && node.label === 'Save Draft');
            expect(form?.actions).not.toContain('submit');
            expect(disabledBtn?.actions).toEqual([]);
            if (!form || !disabledBtn) {
                throw new Error('Expected Form and disabled Save Draft button');
            }

            await expect(bridge.act(form.ref, 'submit')).rejects.toThrow();
            await expect(bridge.act(disabledBtn.ref, 'click')).rejects.toThrow();
            expect(submitted).toHaveLength(0);

            rerender(
                <Form
                    aria-label="Guarded Submit Form"
                    onSubmit={values => { submitted.push(values as Record<string, unknown>); }}
                >
                    <Form.Input field="title" label="Title" initValue="Hello" />
                    <Button htmlType="submit">Save Draft</Button>
                </Form>
            );

            const snap2 = await bridge.snapshot();
            const enabledBtn = flattenNodes(snap2.components).find(
                node => node.type === 'button' && node.label === 'Save Draft'
            );
            if (!enabledBtn) {
                throw new Error('Expected enabled Save Draft button');
            }
            const okRes = await bridge.act(enabledBtn.ref, 'click');
            expect(okRes.ok).toBe(true);
            await new Promise(resolve => setTimeout(resolve, 20));
            expect(submitted).toEqual([{ title: 'Hello' }]);
        } finally {
            bridge.dispose();
        }
    });

    it('matches Select options deterministically, rejects ambiguous labels, and preserves callback parity', async () => {
        const selectedEvents: unknown[] = [];
        const deselectedEvents: unknown[] = [];
        const createdEvents: unknown[] = [];
        const changes: unknown[] = [];

        const bridge = createBridgeHelpers();
        try {
            render(
                <div>
                    <Select
                        aria-label="Ambiguous Select"
                        optionList={[
                            { value: 'a', label: 'Duplicate' },
                            { value: 'b', label: 'Duplicate' },
                        ]}
                    />
                    <Select
                        aria-label="Callback Select"
                        multiple
                        allowCreate
                        filter
                        defaultValue={['x']}
                        onSelect={val => { selectedEvents.push(val); }}
                        onDeselect={val => { deselectedEvents.push(val); }}
                        onCreate={opt => { createdEvents.push(opt); }}
                        onChange={val => { changes.push(val); }}
                        optionList={[
                            { value: 'x', label: 'X-Option' },
                            { value: 'y', label: 'Y-Option' },
                        ]}
                    />
                </div>
            );

            const snap = await bridge.snapshot();
            const all = flattenNodes(snap.components);
            const ambiguous = all.find(node => node.type === 'select' && node.label === 'Ambiguous Select');
            const callbackSelect = all.find(node => node.type === 'select' && node.label === 'Callback Select');
            if (!ambiguous || !callbackSelect) {
                throw new Error('Expected Select components to be registered');
            }

            // Ambiguous label must reject rather than silently picking the first item.
            await expect(bridge.act(ambiguous.ref, 'setValue', { value: 'Duplicate' })).rejects.toThrow(/ambiguous/i);
            // Exact value resolves unambiguously even when labels collide.
            const exactRes = await bridge.act(ambiguous.ref, 'setValue', { value: 'b' });
            expect(exactRes.ok).toBe(true);

            // Multi-select diff triggers onDeselect, onSelect, onCreate, and onChange.
            const multiRes = await bridge.act(callbackSelect.ref, 'setValue', { value: ['y', 'custom-tag'] });
            expect(multiRes.ok).toBe(true);
            expect(deselectedEvents).toEqual(['x']);
            expect(selectedEvents).toEqual(['y', 'custom-tag']);
            expect(createdEvents).toHaveLength(1);
            expect(changes).toEqual([['y', 'custom-tag']]);
        } finally {
            bridge.dispose();
        }
    });

    it('enforces human-vs-Agent constraints across RadioGroup, CheckboxGroup, Slider, TagInput, SideSheet, Rating, and Tree', async () => {
        const sliderValues: number[] = [];
        const tagExceeds: unknown[] = [];
        const tagInputExceeds: string[] = [];

        const bridge = createBridgeHelpers();
        try {
            render(
                <SideSheet
                    visible
                    title="Locked Drawer"
                    closable={false}
                    maskClosable={false}
                    motion={false}
                >
                    <div>Drawer body</div>
                </SideSheet>
            );

            const snap = await bridge.snapshot();
            const all = flattenNodes(snap.components);

            const sideSheet = all.find(node => node.type === 'drawer' && node.label === 'Locked Drawer');
            expect(sideSheet).toBeDefined();
            expect(sideSheet?.actions).not.toContain('close');
            if (!sideSheet) {
                throw new Error('Expected SideSheet');
            }
            await expect(bridge.act(sideSheet.ref, 'close')).rejects.toThrow();

            cleanup();

            render(
                <div>
                    <RadioGroup aria-label="Plan" defaultValue="free">
                        <Radio value="free">Free</Radio>
                        <Radio value="pro" disabled>Pro</Radio>
                    </RadioGroup>
                    <CheckboxGroup
                        aria-label="Features"
                        defaultValue={['a']}
                        options={[
                            { label: 'Alpha', value: 'a' },
                            { label: 'Locked', value: 'b', disabled: true },
                        ]}
                    />
                    <Slider
                        aria-label="Volume"
                        min={0}
                        max={100}
                        step={10}
                        defaultValue={20}
                        onChange={val => { sliderValues.push(Number(val)); }}
                    />
                    <TagInput
                        aria-label="Tags"
                        max={2}
                        maxLength={5}
                        allowDuplicates={false}
                        defaultValue={['one']}
                        onExceed={list => { tagExceeds.push(list); }}
                        onInputExceed={val => { tagInputExceeds.push(val); }}
                    />
                    <Rating aria-label="Score" defaultValue={3} allowClear={false} />
                    <Tree
                        aria-label="Org Tree"
                        treeData={[
                            { key: 'n1', value: 'eng', label: 'Engineering' },
                            { key: 'n2', value: 'sec', label: 'Security', disabled: true },
                        ]}
                    />
                </div>
            );

            const snap2 = await bridge.snapshot();
            const all2 = flattenNodes(snap2.components);
            const radio = all2.find(node => node.type === 'radio-group' && node.label === 'Plan');
            const checkbox = all2.find(node => node.type === 'checkbox-group' && node.label === 'Features');
            const slider = all2.find(node => node.type === 'slider' && node.label === 'Volume');
            const tagInput = all2.find(node => node.type === 'tag-input' && node.label === 'Tags');
            const rating = all2.find(node => node.type === 'rating' && node.label === 'Score');
            const tree = all2.find(node => node.type === 'tree' && node.label === 'Org Tree');

            if (!radio || !checkbox || !slider || !tagInput || !rating || !tree) {
                throw new Error('Expected all priority components to be registered');
            }

            // RadioGroup rejects disabled and nonexistent options.
            await expect(bridge.act(radio.ref, 'setValue', { value: 'pro' })).rejects.toThrow(/disabled/i);
            await expect(bridge.act(radio.ref, 'setValue', { value: 'missing' })).rejects.toThrow(/not found/i);

            // CheckboxGroup rejects toggling disabled options.
            await expect(bridge.act(checkbox.ref, 'setValue', { value: ['a', 'b'] })).rejects.toThrow(/disabled/i);

            // Slider snaps to step=10.
            const sliderRes = await bridge.act(slider.ref, 'setValue', { value: 37 });
            expect(sliderRes.ok).toBe(true);
            expect(sliderValues[sliderValues.length - 1]).toBe(40);

            // TagInput enforces allowDuplicates, maxLength, and max.
            await expect(bridge.act(tagInput.ref, 'addTag', { value: 'one' })).rejects.toThrow(/duplicate/i);
            await expect(bridge.act(tagInput.ref, 'addTag', { value: 'toolong' })).rejects.toThrow(/maxLength/i);
            expect(tagInputExceeds).toEqual(['toolong']);
            await expect(bridge.act(tagInput.ref, 'setValue', { values: ['a', 'b', 'c'] })).rejects.toThrow(/more than 2/i);
            expect(tagExceeds).toHaveLength(1);

            // Rating rejects clearing to 0 when allowClear={false}.
            await expect(bridge.act(rating.ref, 'setValue', { value: 0 })).rejects.toThrow(/allowClear/i);

            // Tree rejects disabled nodes.
            await expect(bridge.act(tree.ref, 'select', { value: 'sec' })).rejects.toThrow(/disabled/i);
        } finally {
            bridge.dispose();
        }
    });

    it('redacts direct data-agent-secret on TextArea and InputNumber, enforces Input/TextArea maxLength, and validates disabled/ambiguous/invalid actions', async () => {
        const dateChanges: unknown[] = [];
        const timeChanges: unknown[] = [];
        const selectChanges: unknown[] = [];

        const bridge = createBridgeHelpers();
        try {
            render(
                <div>
                    <TextArea aria-label="Secret Key" data-agent-secret="true" defaultValue="sk_textarea_secret" />
                    <InputNumber aria-label="Secret PIN" data-agent-secret="true" defaultValue={987654} />
                    <Input aria-label="Short Code" maxLength={4} defaultValue="ab" />
                    <TextArea aria-label="Short Note" maxLength={5} defaultValue="hi" />
                    <Select
                        aria-label="Locked Multi Select"
                        multiple
                        defaultValue={['locked']}
                        onChange={val => { selectChanges.push(val); }}
                        optionList={[
                            { value: 'locked', label: 'Locked', disabled: true },
                            { value: 'open', label: 'Open' },
                        ]}
                    />
                    <Cascader
                        aria-label="Region Cascader"
                        treeData={[
                            {
                                value: 'us',
                                label: 'US',
                                children: [{ value: 'us-dt', label: 'Downtown' }],
                            },
                            {
                                value: 'ca',
                                label: 'CA',
                                disabled: true,
                                children: [{ value: 'ca-dt', label: 'Downtown' }],
                            },
                        ]}
                    />
                    <DatePicker
                        aria-label="Booking Date"
                        disabledDate={date => Boolean(date && date.getFullYear() === 2025 && date.getMonth() === 0 && date.getDate() === 1)}
                        onChange={(_date, dateStr) => { dateChanges.push(dateStr); }}
                    />
                    <TimePicker
                        aria-label="Meeting Time"
                        disabledHours={() => [3]}
                        onChange={(_time, timeStr) => { timeChanges.push(timeStr); }}
                    />
                    <Tabs defaultActiveKey="t1">
                        <Tabs.TabPane tab="One" itemKey="t1">Body 1</Tabs.TabPane>
                    </Tabs>
                    <Tree aria-label="Small Tree" treeData={[{ key: 'k1', value: 'v1', label: 'Node 1' }]} />
                    <Transfer dataSource={[{ key: 'tk1', value: 'tv1', label: 'Item 1' }]} />
                </div>
            );

            const snap = await bridge.snapshot();
            expect(JSON.stringify(snap)).not.toContain('sk_textarea_secret');
            expect(JSON.stringify(snap)).not.toContain('987654');

            const all = flattenNodes(snap.components);
            const secretTextArea = all.find(n => n.type === 'textarea' && n.label === 'Secret Key');
            const secretNum = all.find(n => n.type === 'input-number' && n.label === 'Secret PIN');
            const shortCode = all.find(n => n.type === 'input' && n.label === 'Short Code');
            const shortNote = all.find(n => n.type === 'textarea' && n.label === 'Short Note');
            const lockedSelect = all.find(n => n.type === 'select' && n.label === 'Locked Multi Select');
            const cascader = all.find(n => n.type === 'cascader' && n.label === 'Region Cascader');
            const datePicker = all.find(n => n.type === 'date-picker' && n.label === 'Booking Date');
            const timePicker = all.find(n => n.type === 'time-picker' && n.label === 'Meeting Time');
            const tabs = all.find(n => n.type === 'tabs');
            const tree = all.find(n => n.type === 'tree' && n.label === 'Small Tree');
            const transfer = all.find(n => n.type === 'transfer');

            expect(secretTextArea?.state?.value).toBe('[redacted]');
            expect(secretNum?.state?.value).toBe('[redacted]');

            if (!shortCode || !shortNote || !lockedSelect || !cascader || !datePicker || !timePicker || !tabs || !tree || !transfer) {
                throw new Error('Expected all regression test components to be registered');
            }

            // Input & TextArea enforce maxLength.
            await expect(bridge.act(shortCode.ref, 'setValue', { value: '12345' })).rejects.toThrow(/maxLength/i);
            await expect(bridge.act(shortNote.ref, 'setValue', { value: '123456' })).rejects.toThrow(/maxLength/i);

            // Multi-select keeps pre-selected disabled option, rejects removing it, allows adding enabled sibling.
            await expect(bridge.act(lockedSelect.ref, 'setValue', { value: [] })).rejects.toThrow(/disabled/i);
            const keepRes = await bridge.act(lockedSelect.ref, 'setValue', { value: ['locked', 'open'] });
            expect(keepRes.ok).toBe(true);
            expect(selectChanges[selectChanges.length - 1]).toEqual(['locked', 'open']);

            // Cascader rejects duplicate ambiguous label, disabled ancestor branch, and non-leaf when changeOnSelect=false.
            await expect(bridge.act(cascader.ref, 'setValue', { value: 'Downtown' })).rejects.toThrow(/ambiguous/i);
            await expect(bridge.act(cascader.ref, 'setValue', { value: 'ca-dt' })).rejects.toThrow(/disabled/i);
            await expect(bridge.act(cascader.ref, 'setValue', { value: 'us' })).rejects.toThrow(/not a leaf/i);

            // DatePicker rejects invalid and disabled dates, accepts valid ISO date.
            await expect(bridge.act(datePicker.ref, 'setValue', { value: 'not-a-date' })).rejects.toThrow(/Invalid date/i);
            await expect(bridge.act(datePicker.ref, 'setValue', { value: '2025-01-01' })).rejects.toThrow(/disabled/i);
            const isoRes = await bridge.act(datePicker.ref, 'setValue', { value: '2026-05-15T00:00:00.000Z' });
            expect(isoRes.ok).toBe(true);
            expect(dateChanges.length).toBe(1);

            // TimePicker rejects invalid format and disabled hours without mutating inputValue.
            await expect(bridge.act(timePicker.ref, 'setValue', { value: 'not-a-time' })).rejects.toThrow(/Invalid time/i);
            await expect(bridge.act(timePicker.ref, 'setValue', { value: '03:15:00' })).rejects.toThrow(/disabled/i);
            expect(timeChanges).toEqual([]);
            const validTimeRes = await bridge.act(timePicker.ref, 'setValue', { value: '10:30:00' });
            expect(validTimeRes.ok).toBe(true);
            expect(timeChanges).toEqual(['10:30:00']);

            // Tree, Tabs, and Transfer throw clean not-found errors instead of TypeError.
            await expect(bridge.act(tabs.ref, 'setActiveKey', { key: 'missing' })).rejects.toThrow(/not found/i);
            await expect(bridge.act(tree.ref, 'select', { value: 'missing' })).rejects.toThrow(/not found/i);
            await expect(bridge.act(transfer.ref, 'select', { value: 'missing' })).rejects.toThrow(/not found/i);
        } finally {
            bridge.dispose();
        }
    });

    it('fires onChange on uncontrolled Select (single/multiple/clear), honors Popconfirm custom button onClick, and keeps Descriptions snapshots side-effect-free', async () => {
        const singleChanges: unknown[] = [];
        let singleCleared = 0;
        const multiChanges: unknown[] = [];
        let confirmDefaultCalled = 0;
        let confirmCustomCalled = 0;
        let cancelDefaultCalled = 0;
        let cancelCustomCalled = 0;
        let valueRenderCalls = 0;

        const bridge = createBridgeHelpers({
            confirm: () => true,
        });
        try {
            render(
                <div>
                    <Select
                        aria-label="Uncontrolled Single"
                        defaultValue="a"
                        showClear
                        onChange={val => { singleChanges.push(val); }}
                        onClear={() => { singleCleared += 1; }}
                        optionList={[
                            { value: 'a', label: 'Alpha' },
                            { value: 'b', label: 'Beta' },
                        ]}
                    />
                    <Select
                        aria-label="Uncontrolled Multi"
                        multiple
                        defaultValue={['a']}
                        onChange={val => { multiChanges.push(val); }}
                        optionList={[
                            { value: 'a', label: 'Alpha' },
                            { value: 'b', label: 'Beta' },
                        ]}
                    />
                    <Popconfirm
                        visible
                        trigger="custom"
                        motion={false}
                        title="Custom Button Popconfirm"
                        onConfirm={() => { confirmDefaultCalled += 1; }}
                        onCancel={() => { cancelDefaultCalled += 1; }}
                        okButtonProps={{
                            onClick: () => { confirmCustomCalled += 1; },
                        }}
                        cancelButtonProps={{
                            onClick: () => { cancelCustomCalled += 1; },
                        }}
                    >
                        <Button>Trigger</Button>
                    </Popconfirm>
                    <Descriptions
                        data={[
                            {
                                key: 'API Secret',
                                value: () => {
                                    valueRenderCalls += 1;
                                    return <span data-agent-secret="true">sk_desc_secret_999</span>;
                                },
                            },
                            { key: 'Env', value: 'production' },
                        ]}
                    />
                </div>
            );

            const renderCallsBeforeSnapshot = valueRenderCalls;
            const snap = await bridge.snapshot();
            // Snapshot must not re-invoke Descriptions render functions or leak child secret values.
            expect(valueRenderCalls).toBe(renderCallsBeforeSnapshot);
            expect(JSON.stringify(snap)).not.toContain('sk_desc_secret_999');

            const all = flattenNodes(snap.components);
            const singleSelect = all.find(n => n.type === 'select' && n.label === 'Uncontrolled Single');
            const multiSelect = all.find(n => n.type === 'select' && n.label === 'Uncontrolled Multi');
            const popconfirm = all.find(n => n.type === 'popconfirm');
            const descriptions = all.find(n => n.type === 'descriptions');

            expect(descriptions?.state).toEqual({ count: 2 });
            if (!singleSelect || !multiSelect || !popconfirm || !descriptions) {
                throw new Error('Expected Select, Popconfirm, and Descriptions components');
            }
            const descDetail = await bridge.query({ ref: descriptions.ref });
            expect(descDetail.components[0]?.items).toBeUndefined();
            expect(valueRenderCalls).toBe(renderCallsBeforeSnapshot);

            // Uncontrolled single Select fires onChange when switching A -> B and on clear (React 16 unbatched path).
            const singleRes = await bridge.act(singleSelect.ref, 'setValue', { value: 'b' });
            expect(singleRes.ok).toBe(true);
            expect(singleChanges).toEqual(['b']);

            const clearRes = await bridge.act(singleSelect.ref, 'clear');
            expect(clearRes.ok).toBe(true);
            expect(singleChanges).toEqual(['b', undefined]);
            expect(singleCleared).toBe(1);

            // Uncontrolled multi Select fires onChange when adding option.
            const multiRes = await bridge.act(multiSelect.ref, 'setValue', { value: ['a', 'b'] });
            expect(multiRes.ok).toBe(true);
            expect(multiChanges).toEqual([['a', 'b']]);

            // Popconfirm ok/cancel delegate to custom okButtonProps/cancelButtonProps onClick when overridden.
            const okRes = await bridge.act(popconfirm.ref, 'ok');
            expect(okRes.ok).toBe(true);
            expect(confirmCustomCalled).toBe(1);
            expect(confirmDefaultCalled).toBe(0);

            const cancelRes = await bridge.act(popconfirm.ref, 'cancel');
            expect(cancelRes.ok).toBe(true);
            expect(cancelCustomCalled).toBe(1);
            expect(cancelDefaultCalled).toBe(0);
        } finally {
            bridge.dispose();
        }
    });

    it('uses atomic single-item toggle for controlled multiple TreeSelect and Cascader without emitting duplicate onChange calls', async () => {
        const treeChanges: unknown[] = [];
        const cascaderChanges: unknown[] = [];

        function ControlledMultiSelectors() {
            const [treeVal, setTreeVal] = useState<string[]>(['one']);
            const [cascaderVal, setCascaderVal] = useState<string[][]>([['us', 'ny']]);
            return (
                <div>
                    <TreeSelect
                        aria-label="Multi Tree"
                        multiple
                        value={treeVal}
                        onChange={val => {
                            const next = Array.isArray(val) ? val.map(String) : [];
                            treeChanges.push(next);
                            setTreeVal(next);
                        }}
                        treeData={[
                            { key: 'k1', value: 'one', label: 'One' },
                            { key: 'k2', value: 'two', label: 'Two' },
                        ]}
                    />
                    <Cascader
                        aria-label="Multi Cascader"
                        multiple
                        value={cascaderVal}
                        onChange={val => {
                            const next = Array.isArray(val) ? (val as string[][]) : [];
                            cascaderChanges.push(next);
                            setCascaderVal(next);
                        }}
                        treeData={[
                            {
                                value: 'us',
                                label: 'US',
                                children: [
                                    { value: 'ny', label: 'New York' },
                                    { value: 'sf', label: 'San Francisco' },
                                ],
                            },
                        ]}
                    />
                </div>
            );
        }

        const bridge = createBridgeHelpers();
        try {
            render(<ControlledMultiSelectors />);
            const snap = await bridge.snapshot();
            const all = flattenNodes(snap.components);
            const multiTree = all.find(n => n.type === 'tree-select' && n.label === 'Multi Tree');
            const multiCascader = all.find(n => n.type === 'cascader' && n.label === 'Multi Cascader');

            expect(multiTree?.actions.some(a => a.startsWith('toggle'))).toBe(true);
            expect(multiTree?.actions.some(a => a.startsWith('setValue'))).toBe(false);
            expect(multiCascader?.actions.some(a => a.startsWith('toggle'))).toBe(true);
            expect(multiCascader?.actions.some(a => a.startsWith('setValue'))).toBe(false);
            if (!multiTree || !multiCascader) {
                throw new Error('Expected controlled multiple TreeSelect and Cascader');
            }

            // TreeSelect: uncheck 'one' then check 'two' -> each toggle emits exactly one onChange.
            const t1 = await bridge.act(multiTree.ref, 'toggle', { value: 'one' });
            expect(t1.ok).toBe(true);
            expect(treeChanges).toEqual([[]]);

            const t2 = await bridge.act(multiTree.ref, 'toggle', { value: 'two' });
            expect(t2.ok).toBe(true);
            expect(treeChanges).toEqual([[], ['two']]);

            // Cascader: uncheck 'ny' then check 'sf' -> each toggle emits exactly one onChange.
            const c1 = await bridge.act(multiCascader.ref, 'toggle', { value: ['us', 'ny'] });
            expect(c1.ok).toBe(true);
            expect(cascaderChanges).toEqual([[]]);

            const c2 = await bridge.act(multiCascader.ref, 'toggle', { value: ['us', 'sf'] });
            expect(c2.ok).toBe(true);
            expect(cascaderChanges).toEqual([[], [['us', 'sf']]]);
        } finally {
            bridge.dispose();
        }
    });

    it('redacts nested data-agent-secret in Tabs text, omits setValue on needConfirm/inputReadOnly DatePicker, invokes onClear on Input/TextArea, and honors TreeSelect keyMaps', async () => {
        let inputCleared = 0;
        let textAreaCleared = 0;
        const treeSelected: unknown[] = [];

        const bridge = createBridgeHelpers();
        try {
            render(
                <div>
                    <Tabs defaultActiveKey="t1">
                        <Tabs.TabPane
                            itemKey="t1"
                            tab={
                                <span>
                                    Ticket <span data-agent-secret="true">13800138000</span>
                                </span>
                            }
                        >
                            Ticket content
                        </Tabs.TabPane>
                    </Tabs>
                    <DatePicker aria-label="Confirm Picker" type="dateTime" needConfirm />
                    <DatePicker aria-label="ReadOnly Input Picker" inputReadOnly />
                    <Input
                        aria-label="Filter Input"
                        defaultValue="abc"
                        showClear
                        onClear={() => { inputCleared += 1; }}
                    />
                    <TextArea
                        aria-label="Filter Note"
                        defaultValue="xyz"
                        showClear
                        onClear={() => { textAreaCleared += 1; }}
                    />
                    <TreeSelect
                        aria-label="Org Picker"
                        defaultValue="dept-eng"
                        keyMaps={{ key: 'nodeId', value: 'deptId', label: 'name' }}
                        onChange={val => { treeSelected.push(val); }}
                        treeData={[
                            { nodeId: 'n1', deptId: 'dept-eng', name: 'Engineering' } as any,
                            { nodeId: 'n2', deptId: 'dept-ops', name: 'Operations' } as any,
                        ]}
                    />
                </div>
            );

            const snap = await bridge.snapshot();
            expect(JSON.stringify(snap)).not.toContain('13800138000');

            const all = flattenNodes(snap.components);
            const tabs = all.find(n => n.type === 'tabs');
            const confirmPicker = all.find(n => n.type === 'date-picker' && n.label === 'Confirm Picker');
            const readonlyPicker = all.find(n => n.type === 'date-picker' && n.label === 'ReadOnly Input Picker');
            const filterInput = all.find(n => n.type === 'input' && n.label === 'Filter Input');
            const filterNote = all.find(n => n.type === 'textarea' && n.label === 'Filter Note');
            const orgPicker = all.find(n => n.type === 'tree-select' && n.label === 'Org Picker');

            if (!tabs || !confirmPicker || !readonlyPicker || !filterInput || !filterNote || !orgPicker) {
                throw new Error('Expected Tabs, DatePickers, Input, TextArea, and TreeSelect');
            }

            // Tabs ui_query preserves non-secret title while stripping nested data-agent-secret text.
            const tabDetail = await bridge.query({ ref: tabs.ref });
            expect(JSON.stringify(tabDetail)).not.toContain('13800138000');
            expect(tabDetail.components[0]?.items).toEqual([{ key: 't1', label: 'Ticket' }]);

            // DatePicker omits setValue when needConfirm or inputReadOnly is set.
            expect(confirmPicker.actions.some(a => a.startsWith('setValue'))).toBe(false);
            expect(readonlyPicker.actions.some(a => a.startsWith('setValue'))).toBe(false);

            // Input and TextArea clear actions trigger onClear.
            const clearInputRes = await bridge.act(filterInput.ref, 'clear');
            expect(clearInputRes.ok).toBe(true);
            expect(inputCleared).toBe(1);

            const clearNoteRes = await bridge.act(filterNote.ref, 'clear');
            expect(clearNoteRes.ok).toBe(true);
            expect(textAreaCleared).toBe(1);

            // TreeSelect reads mapped value (deptId) and selects by mapped label (name).
            expect(orgPicker.state?.value).toBe('dept-eng');
            const selectOrgRes = await bridge.act(orgPicker.ref, 'setValue', { value: 'Operations' });
            expect(selectOrgRes.ok).toBe(true);
            expect(treeSelected).toEqual(['dept-ops']);
        } finally {
            bridge.dispose();
        }
    });

    it('validates DatePicker range endpoints & showClear=false, aligns TreeSelect merged value, and supports Select remote search', async () => {
        const rangeChanges: unknown[] = [];
        const deptChanges: unknown[] = [];
        const searchQueries: string[] = [];
        const remoteSelected: unknown[] = [];

        const directory = [
            { value: 'u-alice', label: 'Alice Chen' },
            { value: 'u-bob', label: 'Bob Wu' },
        ];

        function BusinessScenarioFixture() {
            const [rangeVal, setRangeVal] = useState<any>(undefined);
            const [deptVal, setDeptVal] = useState<string[]>([]);
            const [remoteOptions, setRemoteOptions] = useState<Array<{ value: string; label: string }>>([]);
            const [assignee, setAssignee] = useState<string[]>([]);

            return (
                <div>
                    <DatePicker
                        aria-label="Report Range"
                        type="dateRange"
                        value={rangeVal}
                        onChange={(date, dateStr) => {
                            rangeChanges.push(dateStr);
                            setRangeVal(date);
                        }}
                    />
                    <DatePicker
                        aria-label="Locked Date"
                        defaultValue="2026-01-01"
                        showClear={false}
                        inputReadOnly
                    />
                    <TreeSelect
                        aria-label="Department Filter"
                        multiple
                        value={deptVal}
                        onChange={val => {
                            const next = Array.isArray(val) ? val.map(String) : [];
                            deptChanges.push(next);
                            setDeptVal(next);
                        }}
                        treeData={[
                            {
                                key: 'k-rd',
                                value: 'dept-rd',
                                label: 'R&D',
                                children: [
                                    { key: 'k-fe', value: 'dept-fe', label: 'Frontend' },
                                    { key: 'k-be', value: 'dept-be', label: 'Backend' },
                                ],
                            },
                        ]}
                    />
                    <Select
                        aria-label="Remote Assignee"
                        multiple
                        filter
                        remote
                        optionList={remoteOptions}
                        value={assignee}
                        onSearch={query => {
                            searchQueries.push(query);
                            const q = query.trim().toLowerCase();
                            setRemoteOptions(
                                q ? directory.filter(item => item.label.toLowerCase().includes(q)) : []
                            );
                        }}
                        onChange={val => {
                            const next = Array.isArray(val) ? val.map(String) : [];
                            remoteSelected.push(next);
                            setAssignee(next);
                        }}
                    />
                    <Select
                        aria-label="Static Select"
                        optionList={[{ value: 'open', label: 'Open' }]}
                    />
                </div>
            );
        }

        const bridge = createBridgeHelpers();
        try {
            render(<BusinessScenarioFixture />);
            const initialSnap = await bridge.snapshot();
            const all = flattenNodes(initialSnap.components);
            const reportRange = all.find(n => n.type === 'date-picker' && n.label === 'Report Range');
            const lockedDate = all.find(n => n.type === 'date-picker' && n.label === 'Locked Date');
            const deptFilter = all.find(n => n.type === 'tree-select' && n.label === 'Department Filter');
            const remoteSelect = all.find(n => n.type === 'select' && n.label === 'Remote Assignee');
            const staticSelect = all.find(n => n.type === 'select' && n.label === 'Static Select');

            if (!reportRange || !lockedDate || !deptFilter || !remoteSelect || !staticSelect) {
                throw new Error('Expected DatePickers, TreeSelect, and Selects');
            }

            // 1a. DatePicker dateRange rejects a single date and accepts a full two-endpoint range.
            await expect(
                bridge.act(reportRange.ref, 'setValue', { value: '2026-01-01' })
            ).rejects.toThrow(/Invalid date value/);
            expect(rangeChanges).toEqual([]);

            const validRangeRes = await bridge.act(reportRange.ref, 'setValue', {
                value: '2026-01-01 ~ 2026-01-07',
            });
            expect(validRangeRes.ok).toBe(true);
            expect(rangeChanges).toEqual([['2026-01-01', '2026-01-07']]);

            // 1b. DatePicker with showClear=false omits clear action.
            expect(lockedDate.actions).not.toContain('clear');
            await expect(bridge.act(lockedDate.ref, 'clear')).rejects.toThrow();

            // 2. TreeSelect default related + autoMergeValue keeps snapshot value aligned with onChange.
            const toggleParentRes = await bridge.act(deptFilter.ref, 'toggle', { value: 'dept-rd' });
            expect(toggleParentRes.ok).toBe(true);
            expect(deptChanges).toEqual([['dept-rd']]);

            const afterDeptSnap = await bridge.snapshot();
            const deptAfter = flattenNodes(afterDeptSnap.components).find(
                n => n.type === 'tree-select' && n.label === 'Department Filter'
            );
            expect(deptAfter?.state?.value).toEqual(['dept-rd']);
            expect(deptAfter?.state?.keys).toEqual(expect.arrayContaining(['k-rd', 'k-fe', 'k-be']));

            // 3. Select exposes search only when filter is enabled, and supports remote search + multi-selection.
            expect(staticSelect.actions.some(a => a.startsWith('search'))).toBe(false);
            expect(remoteSelect.actions.some(a => a.startsWith('search'))).toBe(true);

            const searchAlice = await bridge.act(remoteSelect.ref, 'search', { query: 'Alice' });
            expect(searchAlice.ok).toBe(true);
            expect(searchQueries).toEqual(['Alice']);

            const aliceItems = await bridge.query({ ref: remoteSelect.ref });
            expect(aliceItems.components[0]?.items).toEqual([{ value: 'u-alice', label: 'Alice Chen' }]);

            const pickAlice = await bridge.act(remoteSelect.ref, 'setValue', { value: ['Alice Chen'] });
            expect(pickAlice.ok).toBe(true);
            expect(remoteSelected).toEqual([['u-alice']]);

            // Searching a second keyword replaces optionList; keeping previous selection still works.
            const searchBob = await bridge.act(remoteSelect.ref, 'search', { query: 'Bob' });
            expect(searchBob.ok).toBe(true);
            const pickBoth = await bridge.act(remoteSelect.ref, 'setValue', { value: ['u-alice', 'Bob Wu'] });
            expect(pickBoth.ok).toBe(true);
            expect(remoteSelected).toEqual([['u-alice'], ['u-alice', 'u-bob']]);
        } finally {
            bridge.dispose();
        }
    });

    it('commits InputNumber atomically without fake blur, batches Transfer atomically, and passes full synthetic events for Input/TextArea/Switch', async () => {
        const uncNumChanges: unknown[] = [];
        const ctlNumChanges: unknown[] = [];
        const transferChanges: unknown[] = [];
        const transferSelects: string[] = [];
        const transferDeselects: string[] = [];
        let blurCount = 0;
        let eventMethodsCalled = 0;
        const onEventChange = (_v: unknown, e: any) => {
            e.stopPropagation();
            e.preventDefault();
            eventMethodsCalled += 1;
        };

        function AtomicControlsFixture() {
            const [numVal, setNumVal] = useState<number | string>(5);
            const [transferVal, setTransferVal] = useState<string[]>([]);
            return (
                <div>
                    <InputNumber
                        aria-label="Uncontrolled Max"
                        defaultValue={5}
                        max={10}
                        onChange={(v, e) => { e?.stopPropagation?.(); e?.preventDefault?.(); uncNumChanges.push(v); }}
                        onBlur={() => { blurCount += 1; }}
                    />
                    <InputNumber
                        aria-label="Controlled Max"
                        value={numVal}
                        max={10}
                        onChange={(v, e) => { e?.stopPropagation?.(); e?.preventDefault?.(); ctlNumChanges.push(v); setNumVal(v); }}
                        onBlur={() => { blurCount += 1; }}
                    />
                    <Transfer
                        dataSource={[
                            { key: 'a', value: 'a', label: 'Alpha' },
                            { key: 'b', value: 'b', label: 'Beta' },
                            { key: 'c', value: 'c', label: 'Gamma', disabled: true },
                            { key: 7 as any, value: 'seven', label: 'Seven' },
                        ]}
                        value={transferVal}
                        onSelect={item => { transferSelects.push(String(item.key)); }}
                        onDeselect={item => { transferDeselects.push(String(item.key)); }}
                        onChange={vals => { transferChanges.push(vals); setTransferVal(vals as string[]); }}
                    />
                    <Input aria-label="Event Input" defaultValue="init" onChange={onEventChange} />
                    <TextArea aria-label="Event TextArea" defaultValue="init" onChange={onEventChange} />
                    <Switch aria-label="Event Switch" defaultChecked={false} onChange={onEventChange} />
                </div>
            );
        }

        const bridge = createBridgeHelpers();
        try {
            render(<AtomicControlsFixture />);
            const all = flattenNodes((await bridge.snapshot()).components);
            const getRef = (type: string, label?: string) => {
                const node = all.find(n => n.type === type && (label === undefined || n.label === label));
                if (!node) throw new Error(`Missing ${type}${label ? ` (${label})` : ''}`);
                return node.ref;
            };

            // InputNumber clamps to max=10 in one commit without firing a fake onBlur.
            expect((await bridge.act(getRef('input-number', 'Uncontrolled Max'), 'setValue', { value: 99 })).ok).toBe(true);
            expect((await bridge.act(getRef('input-number', 'Controlled Max'), 'setValue', { value: 99 })).ok).toBe(true);
            expect(uncNumChanges).toEqual([10]);
            expect(ctlNumChanges).toEqual([10]);
            expect(blurCount).toBe(0);

            // Transfer rejects invalid batch with zero partial write, and batches select/deselect + numeric key atomically.
            const transferRef = getRef('transfer');
            await expect(bridge.act(transferRef, 'select', { values: ['a', 'missing'] })).rejects.toThrow(/not found/i);
            expect(transferChanges).toEqual([]);
            expect(transferSelects).toEqual([]);

            expect((await bridge.act(transferRef, 'select', { values: ['a', 'b'] })).ok).toBe(true);
            expect(transferChanges).toEqual([['a', 'b']]);
            expect(transferSelects).toEqual(['a', 'b']);

            expect((await bridge.act(transferRef, 'deselect', { values: ['a', 'b'] })).ok).toBe(true);
            expect(transferChanges).toEqual([['a', 'b'], []]);
            expect(transferDeselects).toEqual(['a', 'b']);

            expect((await bridge.act(transferRef, 'select', { key: 7 })).ok).toBe(true);
            expect((await bridge.act(transferRef, 'deselect', { key: 7 })).ok).toBe(true);

            // Input / TextArea / Switch pass full synthetic events.
            expect((await bridge.act(getRef('input', 'Event Input'), 'setValue', { value: 'hello' })).ok).toBe(true);
            expect((await bridge.act(getRef('textarea', 'Event TextArea'), 'setValue', { value: 'world' })).ok).toBe(true);
            const switchRef = getRef('switch', 'Event Switch');
            expect((await bridge.act(switchRef, 'toggle')).ok).toBe(true);
            expect((await bridge.act(switchRef, 'setChecked', { checked: false })).ok).toBe(true);
            expect(eventMethodsCalled).toBe(4);
        } finally {
            bridge.dispose();
        }
    });

    it('handles Navigation links & Portal submenus, local date-only parsing, nested groups, Tree keyMaps, AutoComplete disambiguation, ColorPicker custom triggers, inputSchemas, and ImagePreview bounds', async () => {
        const navSelects: unknown[] = [];
        const navClicks: unknown[] = [];
        const portalSelects: unknown[] = [];
        const portalNavClicks: unknown[] = [];
        const customFormatDates: unknown[] = [];
        const calendarClicks: Date[] = [];
        const nestedCheckValues: unknown[] = [];
        const nestedRadioValues: unknown[] = [];
        const expandedTreeKeys: unknown[] = [];
        const selectedTreeKeys: unknown[] = [];
        const autoCompleteSelections: unknown[] = [];
        const pickedColors: string[] = [];
        let itemClickCount = 0;
        let anchorClickCount = 0;
        let portalItemClicks = 0;

        const bridge = createBridgeHelpers();
        try {
            render(
                <div>
                    <Nav aria-label="Primary Nav" onSelect={d => { navSelects.push(d.selectedKeys); }} onClick={d => { navClicks.push(d.itemKey); }}>
                        <Nav.Item
                            itemKey="docs"
                            text="Docs"
                            link="#docs"
                            linkOptions={{
                                className: 'custom-nav-link',
                                onClick: (e: React.MouseEvent) => { e.preventDefault(); anchorClickCount += 1; },
                            }}
                            onClick={() => { itemClickCount += 1; }}
                        />
                        <Nav.Sub itemKey="sub" text="More"><Nav.Item itemKey="hidden-child" text="Hidden Child" /></Nav.Sub>
                    </Nav>
                    <Nav
                        aria-label="Horizontal Nav"
                        mode="horizontal"
                        onSelect={d => { portalSelects.push({ keys: d.selectedKeys, count: d.selectedItems.length }); }}
                        onClick={d => { portalNavClicks.push(d.itemKey); }}
                    >
                        <Nav.Sub itemKey="h-sub" text="Sub" dropdownProps={{ trigger: 'custom', visible: true, motion: false }}>
                            <Nav.Item itemKey="h-child" text="Portal Child" onClick={() => { portalItemClicks += 1; }} />
                        </Nav.Sub>
                    </Nav>
                    <DatePicker aria-label="US Date" format="MM/dd/yyyy" onChange={(_d, s) => { customFormatDates.push(s); }} />
                    <Calendar mode="month" displayValue={new Date(2026, 0, 10)} onClick={(_e, d) => { calendarClicks.push(d); }} />
                    <CheckboxGroup aria-label="Grid Checks" onChange={v => { nestedCheckValues.push(v); }}>
                        <Row><Col span={12}><Checkbox value="a">Alpha</Checkbox></Col><Col span={12}><Checkbox value="b">Beta</Checkbox></Col></Row>
                    </CheckboxGroup>
                    <RadioGroup aria-label="Grid Radios" onChange={e => { nestedRadioValues.push(e.target.value); }}>
                        <Row><Col span={12}><Radio value="r1">Option 1</Radio></Col><Col span={12}><Radio value="r2">Option 2</Radio></Col></Row>
                    </RadioGroup>
                    <Tree
                        aria-label="Mapped Tree"
                        keyMaps={{ key: 'id', value: 'code', label: 'title', children: 'nodes', disabled: 'locked' }}
                        onExpand={k => { expandedTreeKeys.push(k); }}
                        onSelect={k => { selectedTreeKeys.push(k); }}
                        treeData={[{
                            id: 'p1',
                            code: 'parent-code',
                            title: 'Parent Node',
                            nodes: [
                                { id: 'c1', code: 'child-code', title: 'Child Node', locked: false, disabled: true },
                                { id: 'c2', code: 'locked-code', title: 'Locked Node', locked: true },
                            ],
                        } as any]}
                    />
                    <AutoComplete
                        aria-label="Disambiguate AC"
                        data={[{ value: 'first', label: 'second' }, { value: 'second', label: 'other' }]}
                        onSelect={v => { autoCompleteSelections.push(v); }}
                    />
                    <ColorPicker usePopover onChange={v => { pickedColors.push(v.hex); }}><Button>Pick Color</Button></ColorPicker>
                    <Carousel><div>Slide 1</div><div>Slide 2</div></Carousel>
                    <Upload action="/upload" defaultFileList={[{ uid: 'u1', name: 'doc.pdf', status: 'success', size: '1KB' }]} />
                </div>
            );

            const all = flattenNodes((await bridge.snapshot()).components);
            const getRef = (type: string, label?: string) => {
                const node = all.find(n => n.type === type && (label === undefined || n.label === label));
                if (!node) throw new Error(`Missing ${type}${label ? ` (${label})` : ''}`);
                return node.ref;
            };

            // Navigation clicks inner <a> (even with custom linkOptions.className), rejects unmounted submenus, and clicks mounted Portal submenus.
            const navRef = getRef('nav', 'Primary Nav');
            expect((await bridge.act(navRef, 'select', { item: 'docs' })).ok).toBe(true);
            expect({ anchorClickCount, itemClickCount, navClicks, navSelects }).toEqual({
                anchorClickCount: 1, itemClickCount: 1, navClicks: ['docs'], navSelects: [['docs']],
            });
            await expect(bridge.act(navRef, 'select', { item: 'hidden-child' })).rejects.toThrow(/not currently mounted/i);

            expect((await bridge.act(getRef('nav', 'Horizontal Nav'), 'select', { item: 'h-child' })).ok).toBe(true);
            expect({ portalSelects, portalNavClicks, portalItemClicks }).toEqual({
                portalSelects: [{ keys: ['h-child'], count: 1 }], portalNavClicks: ['h-child'], portalItemClicks: 1,
            });

            // DatePicker custom format and Calendar preserve local date for YYYY-MM-DD and reject invalid calendar rollovers.
            expect((await bridge.act(getRef('date-picker', 'US Date'), 'setValue', { value: '2026-01-02' })).ok).toBe(true);
            expect(customFormatDates).toEqual(['01/02/2026']);
            const calRef = getRef('calendar');
            expect((await bridge.act(calRef, 'clickDate', { date: '2026-01-02' })).ok).toBe(true);
            expect([calendarClicks[0]?.getFullYear(), calendarClicks[0]?.getMonth(), calendarClicks[0]?.getDate()]).toEqual([2026, 0, 2]);
            await expect(bridge.act(calRef, 'clickDate', { date: '2026-02-30' })).rejects.toThrow(/Invalid calendar date/i);

            // Nested CheckboxGroup & RadioGroup discover options inside Row/Col.
            expect((await bridge.act(getRef('checkbox-group', 'Grid Checks'), 'setValue', { value: ['Alpha', 'b'] })).ok).toBe(true);
            expect(nestedCheckValues).toEqual([['a', 'b']]);
            expect((await bridge.act(getRef('radio-group', 'Grid Radios'), 'setValue', { value: 'Option 2' })).ok).toBe(true);
            expect(nestedRadioValues).toEqual(['r2']);

            // Tree honors keyMaps for value, label, children (expand), and disabled override.
            const treeRef = getRef('tree', 'Mapped Tree');
            const treeDetail = await bridge.query({ ref: treeRef });
            expect(treeDetail.components[0]?.items).toEqual(expect.arrayContaining([
                expect.objectContaining({ key: 'p1', value: 'parent-code', label: 'Parent Node' }),
                expect.objectContaining({ key: 'c2', value: 'locked-code', label: 'Locked Node', disabled: true }),
            ]));
            expect((await bridge.act(treeRef, 'expand', { value: 'parent-code' })).ok).toBe(true);
            expect(expandedTreeKeys).toEqual([['p1']]);
            expect((await bridge.act(treeRef, 'select', { value: 'Child Node' })).ok).toBe(true);
            expect(selectedTreeKeys).toEqual(['c1']);
            await expect(bridge.act(treeRef, 'select', { value: 'locked-code' })).rejects.toThrow(/disabled/i);

            // AutoComplete prefers exact value match over earlier label collision.
            expect((await bridge.act(getRef('auto-complete', 'Disambiguate AC'), 'setValue', { value: 'second' })).ok).toBe(true);
            expect(autoCompleteSelections).toEqual(['second']);

            // Closed ColorPicker with custom children is registered and accepts setColor.
            const cpRef = getRef('color-picker');
            expect((await bridge.act(cpRef, 'setColor', { color: '#ff0000' })).ok).toBe(true);
            expect(pickedColors[pickedColors.length - 1]?.toLowerCase()).toBe('#ff0000');

            // inputSchema is exposed on newly annotated actions.
            for (const [ref, action, prop] of [
                [cpRef, 'setColor', 'color'],
                [calRef, 'clickDate', 'date'],
                [getRef('carousel'), 'goTo', 'index'],
                [getRef('upload'), 'removeFile', 'uid'],
            ] as const) {
                const detail = await bridge.query({ ref });
                expect((detail.components[0]?.actions as any)?.[action]?.inputSchema?.properties?.[prop]).toBeDefined();
            }

            // ImagePreview exposes prev/next strictly within valid bounds (first, last, empty).
            for (const { src, currentIndex, hasPrev, hasNext } of [
                { src: ['a.png', 'b.png'], currentIndex: 0, hasPrev: false, hasNext: true },
                { src: ['a.png', 'b.png'], currentIndex: 1, hasPrev: true, hasNext: false },
                { src: [] as string[], currentIndex: 0, hasPrev: false, hasNext: false },
            ]) {
                cleanup();
                render(<ImagePreview visible src={src} currentIndex={currentIndex} />);
                const preview = flattenNodes((await bridge.snapshot()).components).find(n => n.type === 'image-preview');
                expect(preview?.actions.includes('prev')).toBe(hasPrev);
                expect(preview?.actions.includes('next')).toBe(hasNext);
            }
        } finally {
            bridge.dispose();
        }
    });
});
