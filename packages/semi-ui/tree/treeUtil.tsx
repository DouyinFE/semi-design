import React from 'react';
import { cloneDeepWith, isPlainObject } from 'lodash';
import { flattenTreeData } from '@douyinfe/semi-foundation/tree/treeUtil';
import { FlattenNode } from './interface';

// The hide motion renders from a snapshot, so refresh it with the new data while keeping its node set
export function refreshFlattenNodes(snapshot: FlattenNode[], treeData: any[], keyEntities: Record<string, any>, keyMaps: any): FlattenNode[] {
    const snapshotKeys = new Set(snapshot.map(node => node.key));
    return flattenTreeData(treeData, new Set(Object.keys(keyEntities)), keyMaps)
        .filter(node => snapshotKeys.has(node.key));
}

export function cloneDeep(treeNodeList: any) {
    return cloneDeepWith(treeNodeList, val => {
        // only clone treeNode inner data and skip user data
        if (isPlainObject(val) && !val._innerDataTag) {
            return val;
        }
        if (React.isValidElement(val)) {
            return val;
        }
    });
}
