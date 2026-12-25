import React, { useState } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { createTools } from '@ui-connect/core/bridge';
import {
    Button,
    Dropdown,
    Form,
    Input,
    InputNumber,
    Modal,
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

function createBridgeHelpers() {
    const toolset = createTools();
    const byName = Object.fromEntries(toolset.tools.map(tool => [tool.name, tool]));
    return {
        dispose: toolset.dispose,
        snapshot: async () => (await byName.ui_snapshot.execute({})) as { components: SnapshotNode[] },
        query: async (input: Record<string, unknown>) =>
            (await byName.ui_query.execute(input)) as { components: Array<Record<string, unknown>> },
        act: async (ref: string, action: string, args?: Record<string, unknown>) => {
            let result!: {
                ok: boolean;
                changes?: Array<{ ref: string; key: string; value: unknown }>
            };
            await act(async () => {
                result = (await byName.ui_act.execute({
                    ref,
                    action,
                    ...(args ? { args } : {}),
                })) as {
                    ok: boolean;
                    changes?: Array<{ ref: string; key: string; value: unknown }>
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

        render(<ControlledDemo />);
        const bridge = createBridgeHelpers();
        try {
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
        const bridge = createBridgeHelpers();
        try {
            const snap1 = await bridge.snapshot();
            const all1 = flattenNodes(snap1.components);
            const form = all1.find(node => node.type === 'form');
            const rating = all1.find(node => node.type === 'rating');

            expect(form).toBeDefined();
            expect(rating?.label).toBe('Satisfaction');
            if (!form) {
                throw new Error('Expected Form to be registered');
            }

            await bridge.act(form.ref, 'submit');
            await act(async () => {
                await new Promise(resolve => setTimeout(resolve, 30));
            });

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
        const bridge = createBridgeHelpers();
        try {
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
        const { rerender } = render(
            <div>
                <Button>Background Action</Button>
                <Modal visible title="Confirm Delete" okType="danger" motion={false}>
                    <div>Delete this record?</div>
                </Modal>
            </div>
        );
        const bridge = createBridgeHelpers();
        try {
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
            expect(dropdown).toBeDefined();
            expect(ddNodes.some(node => node.type === 'button' && node.label === 'More Actions')).toBe(true);
            if (!dropdown) {
                throw new Error('Expected Dropdown to be registered');
            }

            const selectRes = await bridge.act(dropdown.ref, 'select', { item: 'Export CSV' });
            expect(selectRes.ok).toBe(true);
            expect(picked).toBe('csv');
        } finally {
            bridge.dispose();
        }
    });

    it('preserves external refs and Tooltip trigger wrapping without regressions', async () => {
        const buttonRef = React.createRef<Button>();
        const inputRef = React.createRef<HTMLInputElement>();
        let clicked = false;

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

        const bridge = createBridgeHelpers();
        try {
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
});
