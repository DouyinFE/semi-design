import React from 'react';
import cls from 'classnames';
import PropTypes from 'prop-types';
import { isEqual, noop, omit, isEmpty, isArray, pick } from 'lodash';
import TransferFoundation, { TransferAdapter, BasicDataItem, OnSortEndProps } from '@douyinfe/semi-foundation/transfer/foundation';
import { _generateDataByType, _generateSelectedItems } from '@douyinfe/semi-foundation/transfer/transferUtils';
import { cssClasses, strings, numbers } from '@douyinfe/semi-foundation/transfer/constants';
import '@douyinfe/semi-foundation/transfer/transfer.scss';
import BaseComponent from '../_base/baseComponent';
import LocaleConsumer from '../locale/localeConsumer';
import { Locale } from '../locale/interface';
import { Checkbox } from '../checkbox/index';
import Input, { InputProps } from '../input/index';
import Spin from '../spin';
import Button from '../button';
import Tree from '../tree';
import Pagination from '../pagination';
import { IconClose, IconSearch, IconHandle } from '@douyinfe/semi-icons';
import { Value as TreeValue, TreeProps } from '../tree/interface';
import { RenderItemProps, Sortable } from '../_sortable';
import { verticalListSortingStrategy } from '@dnd-kit/sortable';
import { FixedSizeList as VirtualList, ListChildComponentProps } from 'react-window';
import AutoSizer from '../tree/autoSizer';
import { AgentComponent } from '@ui-connect/core';
import { extractAgentText, resolveAgentOption, toAgentSerializable } from '../_utils/agent';

export interface DataItem extends BasicDataItem {
    label?: React.ReactNode;
    style?: React.CSSProperties;
    fullPath?: Array<FullPathItem>
}

export interface FullPathItem extends BasicDataItem {
    label?: React.ReactNode;
    style?: React.CSSProperties
}

export interface GroupItem {
    title?: string;
    children?: Array<DataItem>
}

export interface TreeItem extends DataItem {
    children: Array<TreeItem>
}

export interface RenderSourceItemProps extends DataItem {
    checked: boolean;
    onChange?: () => void
}

export interface RenderSelectedItemProps extends DataItem {
    onRemove?: () => void;
    sortableHandle?: any;
    /**
     * The full path of the node in treeList mode (only available when showPath is true)
     */
    fullPath?: Array<FullPathItem>
}

export interface EmptyContent {
    left?: React.ReactNode;
    right?: React.ReactNode;
    search?: React.ReactNode
}

export type Type = 'list' | 'groupList' | 'treeList';

export interface SourcePanelProps {
    value: Array<string | number>;
    /* Loading */
    loading: boolean;
    /* Whether there are no items that match the current search value */
    noMatch: boolean;
    /* Items that match the current search value */
    filterData: Array<DataItem>;
    /* All items */
    sourceData: Array<DataItem>;
    /* transfer props' dataSource */
    propsDataSource: DataSource;
    /* Whether to select all */
    allChecked: boolean;
    /* Number of filtered results */
    showNumber: number;
    /* Input search box value */
    inputValue: string;
    /* The function that should be called when the search box changes */
    onSearch: (searchString: string) => void;
    /* The function that should be called when all the buttons on the left are clicked */
    onAllClick: () => void;
    /* Selected item on the left */
    selectedItems: Map<string | number, DataItem>;
    /* The function that should be called when selecting or deleting a single option */
    onSelectOrRemove: (item: DataItem) => void;
    /* The function that should be called when selecting an option, */
    onSelect: (value: Array<string | number>) => void
}

export type OnSortEnd = ({ oldIndex, newIndex }: OnSortEndProps) => void;

export interface SelectedPanelProps {
    /* Number of selected options */
    length: number;
    /* Collection of all selected options */
    selectedData: Array<DataItem>;
    /* Callback function that should be called when click to clear */
    onClear: () => void;
    /* The function that should be called when a single option is deleted */
    onRemove: (item: DataItem) => void;
    /* The function that should be called when reordering the results */
    onSortEnd: OnSortEnd
}

export interface VirtualizeProps {
    /* Height of virtualized list */
    height?: number | string;
    /* Width of virtualized list */
    width?: number | string;
    /* Size of each item in the virtualized list */
    itemSize: number
}

export interface PaginationProps {
    /** Current page number (controlled) */
    currentPage?: number;
    /** Default current page number (uncontrolled) */
    defaultCurrentPage?: number;
    /** Number of items per page */
    pageSize?: number;
    /** Callback when page changes */
    onPageChange?: (currentPage: number) => void
}

export interface ResolvedDataItem extends DataItem {
    _parent?: {
        title: string
    };
    _optionKey?: string | number
}

export interface DraggableResolvedDataItem {
    key?: string | number;
    index?: number;
    item?: ResolvedDataItem
}

export type DataSource = Array<DataItem> | Array<GroupItem> | Array<TreeItem>;

interface HeaderConfig {
    totalContent: string;
    allContent: string;
    onAllClick: () => void;
    type: string;
    showButton: boolean;
    num: number;
    allChecked?: boolean;
    leafOnlyNum?: number
}

type SourceHeaderProps = {
    num: number;
    showButton: boolean;
    allChecked: boolean;
    onAllClick: () => void;
    leafOnlyNum?: number
}

type SelectedHeaderProps = {
    num: number;
    showButton: boolean;
    onClear: () => void
}

export interface TransferState {
    data: Array<ResolvedDataItem>;
    selectedItems: Map<number | string, ResolvedDataItem>;
    searchResult: Set<number | string>;
    inputValue: string;
    leftCurrentPage: number
}

export interface TransferProps {
    style?: React.CSSProperties;
    className?: string;
    disabled?: boolean;
    dataSource?: DataSource;
    filter?: boolean | ((sugInput: string, item: DataItem) => boolean);
    defaultValue?: Array<string | number>;
    value?: Array<string | number>;
    inputProps?: InputProps;
    type?: Type;
    emptyContent?: EmptyContent;
    draggable?: boolean;
    treeProps?: Omit<TreeProps, 'value' | 'ref' | 'onChange'>;
    showPath?: boolean;
    loading?: boolean;
    virtualize?: VirtualizeProps;
    /** Pagination configuration for left panel */
    pagination?: PaginationProps;
    onChange?: (values: Array<string | number>, items: Array<DataItem>) => void;
    onSelect?: (item: DataItem) => void;
    onDeselect?: (item: DataItem) => void;
    onSearch?: (sunInput: string) => void;
    renderSourceItem?: (item: RenderSourceItemProps) => React.ReactNode;
    renderSelectedItem?: (item: RenderSelectedItemProps) => React.ReactNode;
    renderSourcePanel?: (sourcePanelProps: SourcePanelProps) => React.ReactNode;
    renderSelectedPanel?: (selectedPanelProps: SelectedPanelProps) => React.ReactNode;
    renderSourceHeader?: (headProps: SourceHeaderProps) => React.ReactNode;
    renderSelectedHeader?: (headProps: SelectedHeaderProps) => React.ReactNode
}

const prefixCls = cssClasses.PREFIX;
const VirtualizedSelectedListOuter = React.forwardRef<HTMLDivElement, any>((props, ref) => (
    <div {...props} ref={ref} role="list" aria-label="Selected list" />
));
class Transfer extends BaseComponent<TransferProps, TransferState> {
    static propTypes = {
        style: PropTypes.object,
        className: PropTypes.string,
        disabled: PropTypes.bool,
        dataSource: PropTypes.array,
        filter: PropTypes.oneOfType([PropTypes.func, PropTypes.bool]),
        onSearch: PropTypes.func,
        inputProps: PropTypes.object,
        value: PropTypes.array,
        defaultValue: PropTypes.array,
        onChange: PropTypes.func,
        onSelect: PropTypes.func,
        onDeselect: PropTypes.func,
        renderSourceItem: PropTypes.func,
        renderSelectedItem: PropTypes.func,
        loading: PropTypes.bool,
        type: PropTypes.oneOf(['list', 'groupList', 'treeList']),
        treeProps: PropTypes.object,
        showPath: PropTypes.bool,
        emptyContent: PropTypes.shape({
            search: PropTypes.node,
            left: PropTypes.node,
            right: PropTypes.node,
        }),
        renderSourcePanel: PropTypes.func,
        renderSelectedPanel: PropTypes.func,
        draggable: PropTypes.bool,
        virtualize: PropTypes.object,
        pagination: PropTypes.shape({
            currentPage: PropTypes.number,
            defaultCurrentPage: PropTypes.number,
            pageSize: PropTypes.number,
            onPageChange: PropTypes.func,
        }),
    };

    static defaultProps = {
        type: strings.TYPE_LIST,
        dataSource: [] as DataSource,
        onSearch: noop,
        onChange: noop,
        onSelect: noop,
        onDeselect: noop,
        onClear: noop,
        defaultValue: [] as Array<string | number>,
        emptyContent: {},
        showPath: false,
    };

    _treeRef: Tree = null;
    rootRef: React.RefObject<HTMLDivElement>;

    constructor(props: TransferProps) {
        super(props);
        this.rootRef = React.createRef();
        const { defaultValue = [], type, pagination } = props;
        const dataSource = type === strings.TYPE_TREE_TO_LIST ? props.treeProps?.treeData ?? props.dataSource : props.dataSource;
        this.foundation = new TransferFoundation<TransferProps, TransferState>(this.adapter);
        this.state = {
            data: [],
            selectedItems: new Map(),
            searchResult: new Set(),
            inputValue: '',
            leftCurrentPage: pagination?.defaultCurrentPage ?? pagination?.currentPage ?? 1,
        };
        if (Boolean(dataSource) && isArray(dataSource)) {
            // @ts-ignore Avoid reporting errors this.state.xxx is read-only
            this.state.data = _generateDataByType(dataSource, type, props.treeProps?.keyMaps);
        }
        if (Boolean(defaultValue) && isArray(defaultValue)) {
            // @ts-ignore Avoid reporting errors this.state.xxx is read-only
            this.state.selectedItems = _generateSelectedItems(defaultValue, dataSource !== props.dataSource && Array.isArray(props.dataSource)
                ? this.state.data.concat(_generateDataByType(props.dataSource, type)) : this.state.data);
        }

        this.onSelectOrRemove = this.onSelectOrRemove.bind(this);
        this.onInputChange = this.onInputChange.bind(this);
        this.onSortEnd = this.onSortEnd.bind(this);
        this.handleLeftPageChange = this.handleLeftPageChange.bind(this);
    }

    static getDerivedStateFromProps(props: TransferProps, state: TransferState) {
        const { value, type, filter, pagination } = props;
        const dataSource = type === strings.TYPE_TREE_TO_LIST ? props.treeProps?.treeData ?? props.dataSource : props.dataSource;
        const mergedState = {} as TransferState;
        let newData = state.data;
        let newSelectedItems = state.selectedItems;
        if (Boolean(dataSource) && Array.isArray(dataSource)) {
            newData = _generateDataByType(dataSource, type, props.treeProps?.keyMaps);
            mergedState.data = newData;
        }
        if (Boolean(value) && Array.isArray(value)) {
            const selectionData = dataSource !== props.dataSource && Array.isArray(props.dataSource)
                ? newData.concat(_generateDataByType(props.dataSource, type)) : newData;
            newSelectedItems = _generateSelectedItems(value, selectionData);
            mergedState.selectedItems = newSelectedItems;
        }
        if (!isEqual(state.data, newData)) {
            if (typeof state.inputValue === 'string' && state.inputValue !== '') {
                const filterFunc = typeof filter === 'function' ?
                    (item: DataItem) => filter(state.inputValue, item) :
                    (item: DataItem) => typeof item.label === 'string' && item.label.includes(state.inputValue);
                const searchData = type === strings.TYPE_TREE_TO_LIST ? newData : newData.filter(filterFunc);
                const searchResult = new Set(searchData.map(item => item.key));
                mergedState.searchResult = searchResult;
            }
        }

        // Handle controlled pagination
        if (pagination && typeof pagination.currentPage === 'number') {
            mergedState.leftCurrentPage = pagination.currentPage;
        }

        return isEmpty(mergedState) ? null : mergedState;
    }

    get adapter(): TransferAdapter<TransferProps, TransferState> {
        return {
            ...super.adapter,
            getSelected: () => new Map(this.state.selectedItems),
            updateSelected: selectedItems => {
                this.setState({ selectedItems });
            },
            notifyChange: (values, items) => {
                this.props.onChange(values, items);
            },
            notifySearch: input => {
                this.props.onSearch(input);
            },
            notifySelect: item => {
                this.props.onSelect(item);
            },
            notifyDeselect: item => {
                this.props.onDeselect(item);
            },
            updateInput: input => {
                // Reset page to 1 when search input changes
                this.setState({ inputValue: input, leftCurrentPage: 1 });
            },
            updateSearchResult: searchResult => {
                this.setState({ searchResult });
            },
            searchTree: keyword => {
                this._treeRef && (this._treeRef as any).search(keyword); // TODO check this._treeRef.current?
            },
            updateCurrentPage: currentPage => {
                this.setState({ leftCurrentPage: currentPage });
            },
            notifyPageChange: currentPage => {
                this.props.pagination?.onPageChange?.(currentPage);
            },
        };
    }

    onInputChange(value: string) {
        this.foundation.handleInputChange(value, true);
    }

    handleLeftPageChange(currentPage: number) {
        this.foundation.handlePageChange(currentPage);
    }

    search(value: string) {
        // The search method is used to provide the user with a manually triggered search
        // Since the method is manually called by the user, setting the second parameter to false does not trigger the onSearch callback to notify the user
        this.foundation.handleInputChange(value, false);
    }

    onSelectOrRemove(item: ResolvedDataItem) {
        this.foundation.handleSelectOrRemove(item);
    }

    onSortEnd(callbackProps: OnSortEndProps) {
        this.foundation.handleSortEnd(callbackProps);
    }

    renderFilter(locale: Locale['Transfer']) {
        const { inputProps, filter, disabled } = this.props;
        if (typeof filter === 'boolean' && !filter) {
            return null;
        }
        return (
            <div role="search" aria-label="Transfer filter" className={`${prefixCls}-filter`}>
                <Input
                    prefix={<IconSearch />}
                    placeholder={locale.placeholder}
                    showClear
                    value={this.state.inputValue}
                    disabled={disabled}
                    onChange={this.onInputChange}
                    {...inputProps}
                    data-agent-ignore="true"
                />
            </div>
        );
    }

    renderHeader(headerConfig: HeaderConfig) {
        const { disabled, renderSourceHeader, renderSelectedHeader } = this.props;
        const { totalContent, allContent, onAllClick, type, showButton } = headerConfig;
        const headerCls = cls({
            [`${prefixCls}-header`]: true,
            [`${prefixCls}-right-header`]: type === 'right',
            [`${prefixCls}-left-header`]: type === 'left',
        });

        if (type === 'left' && typeof renderSourceHeader === 'function') {
            const { num, showButton, allChecked, onAllClick, leafOnlyNum } = headerConfig;
            return renderSourceHeader({ num, showButton, allChecked, onAllClick, leafOnlyNum });
        }
        
        if (type === 'right' && typeof renderSelectedHeader === 'function') {
            const { num, showButton, onAllClick: onClear } = headerConfig;
            return renderSelectedHeader({ num, showButton, onClear });                 
        }

        return (
            <div className={headerCls}>
                <span className={`${prefixCls}-header-total`}>{totalContent}</span>
                {showButton ? (
                    <Button
                        theme="borderless"
                        disabled={disabled}
                        type="tertiary"
                        size="small"
                        className={`${prefixCls}-header-all`}
                        onClick={onAllClick}
                        data-agent-ignore="true"
                    >
                        {allContent}
                    </Button>
                ) : null}
            </div>
        );
    }

    renderLeftItem(item: ResolvedDataItem, index: number) {
        const { renderSourceItem, disabled } = this.props;
        const { selectedItems } = this.state;
        const checked = selectedItems.has(item.key);
        if (renderSourceItem) {
            return renderSourceItem({ ...item, checked, onChange: () => this.onSelectOrRemove(item) });
        }
        const leftItemCls = cls({
            [`${prefixCls}-item`]: true,
            [`${prefixCls}-item-disabled`]: item.disabled,
        });
        return (
            <Checkbox
                key={index}
                disabled={item.disabled || disabled}
                className={leftItemCls}
                checked={checked}
                role="listitem"
                onChange={() => this.onSelectOrRemove(item)}
                x-semi-children-alias={`dataSource[${index}].label`}
                data-agent-ignore="true"
            >
                {item.label}
            </Checkbox>
        );
    }

    renderLeft(locale: Locale['Transfer']) {
        const { data, selectedItems, inputValue, searchResult, leftCurrentPage } = this.state;
        const { loading, type, emptyContent, renderSourcePanel, dataSource, pagination } = this.props;
        const totalToken = locale.total;
        const inSearchMode = inputValue !== '';
        const showNumber = inSearchMode ? searchResult.size : data.length;
        const filterData = inSearchMode ? data.filter(item => searchResult.has(item.key)) : data;
        
        // Calculate leaf node count for treeList mode
        let leafOnlyNum: number | undefined;
        if (type === strings.TYPE_TREE_TO_LIST) {
            const leafData = inSearchMode 
                ? filterData.filter((item: any) => item.isLeaf) 
                : data.filter((item: any) => item.isLeaf);
            leafOnlyNum = leafData.length;
        }
        
        // Whether to select all should be a judgment, whether the filtered data on the left is a subset of the selected items
        // For example, the filtered data on the left is 1, 3, 4;
        // The selected option is 1,2,3,4, it is true
        // The selected option is 2,3,4, then it is false
        let filterDataAllDisabled = true;
        const leftContainsNotInSelected = Boolean(filterData.find(f => {
            if (f.disabled) {
                return false;
            } else {
                if (filterDataAllDisabled) {
                    filterDataAllDisabled = false;
                }
                return !selectedItems.has(f.key);
            }
        }));

        const totalText = totalToken.replace('${total}', `${showNumber}`);

        const headerConfig: HeaderConfig = {
            totalContent: totalText,
            allContent: leftContainsNotInSelected ? locale.selectAll : locale.clearSelectAll,
            onAllClick: () => this.foundation.handleAll(leftContainsNotInSelected),
            type: 'left',
            showButton: type !== strings.TYPE_TREE_TO_LIST && !filterDataAllDisabled,
            num: showNumber,
            allChecked: !leftContainsNotInSelected,
            leafOnlyNum
        };
        const inputCom = this.renderFilter(locale);
        const headerCom = this.renderHeader(headerConfig);
        const noMatch = inSearchMode && searchResult.size === 0;
        const emptySearch = emptyContent.search ? emptyContent.search : locale.emptySearch;
        const emptyLeft = emptyContent.left ? emptyContent.left : locale.emptyLeft;
        const emptyDataCom = this.renderEmpty('left', emptyLeft);
        const emptySearchCom = this.renderEmpty('left', emptySearch);

        const loadingCom = <Spin />;

        // Calculate pagination
        const pageSize = pagination?.pageSize ?? numbers.DEFAULT_PAGE_SIZE;
        const hasPagination = Boolean(pagination);
        const currentPage = leftCurrentPage;
        const totalPage = Math.ceil(filterData.length / pageSize);
        const startIndex = (currentPage - 1) * pageSize;
        const endIndex = startIndex + pageSize;
        const paginatedData = hasPagination ? filterData.slice(startIndex, endIndex) : filterData;

        let content: React.ReactNode = null;
        switch (true) {
            case loading:
                content = loadingCom;
                break;
            case noMatch:
                content = emptySearchCom;
                break;
            case data.length === 0:
                content = emptyDataCom;
                break;
            case type === strings.TYPE_TREE_TO_LIST:
                content = (
                    <>
                        {headerCom}
                        {this.renderLeftTree()}
                    </>
                );
                break;
            case !noMatch && (type === strings.TYPE_LIST || type === strings.TYPE_GROUP_LIST):
                content = (
                    <>
                        {headerCom}
                        {this.renderLeftList(paginatedData)}
                        {hasPagination && totalPage > 1 && (
                            <div className={`${prefixCls}-left-pagination`}>
                                <Pagination
                                    total={filterData.length}
                                    currentPage={currentPage}
                                    pageSize={pageSize}
                                    onPageChange={this.handleLeftPageChange}
                                    data-agent-ignore="true"
                                />
                            </div>
                        )}
                    </>
                );
                break;
            default:
                content = null;
                break;
        }

        const { values } = this.foundation.getValuesAndItemsFromMap(selectedItems);

        const renderProps: SourcePanelProps = {
            loading,
            noMatch,
            filterData,
            sourceData: data,
            propsDataSource: dataSource,
            allChecked: !leftContainsNotInSelected,
            showNumber,
            inputValue,
            selectedItems,
            value: values,
            onSelect: this.foundation.handleSelect.bind(this.foundation),
            onAllClick: () => this.foundation.handleAll(leftContainsNotInSelected),
            onSearch: this.onInputChange,
            onSelectOrRemove: (item: ResolvedDataItem) => this.onSelectOrRemove(item),
        };

        if (renderSourcePanel) {
            return renderSourcePanel(renderProps);
        }

        return (
            <section className={`${prefixCls}-left`}>
                {inputCom}
                {content}
            </section>
        );
    }

    renderGroupTitle(group: GroupItem, index: number) {
        const groupCls = cls(`${prefixCls }-group-title`);
        return (
            <div className={groupCls} key={`title-${index}`}>
                {group.title}
            </div>
        );
    }

    renderLeftTree() {
        const { selectedItems } = this.state;
        const { disabled, dataSource, treeProps } = this.props;
        const { values } = this.foundation.getValuesAndItemsFromMap(selectedItems);
        const onChange = (value: TreeValue) => {
            this.foundation.handleSelect(value);
        };
        const restTreeProps = omit(treeProps, ['value', 'ref', 'onChange']);
        return (
            <Tree
                disabled={disabled}
                treeData={dataSource as any}
                multiple
                disableStrictly
                value={treeProps?.onChangeWithObject ? Array.from(selectedItems.values()) : values}
                defaultExpandAll
                leafOnly
                ref={tree => this._treeRef = tree}
                filterTreeNode
                searchRender={false}
                searchStyle={{ padding: 0 }}
                style={{ flex: 1, overflow: 'overlay' }}
                onChange={onChange}
                {...restTreeProps}
                data-agent-ignore="true"
            />
        );
    }

    renderLeftList(visibileItems: Array<ResolvedDataItem>) {
        const content = [] as Array<React.ReactNode>;
        const groupStatus = new Map();

        visibileItems.forEach((item, index) => {
            const parentGroup = item._parent;
            const optionContent = this.renderLeftItem(item, index);
            if (parentGroup && groupStatus.has(parentGroup.title)) {
                // group content already insert
                content.push(optionContent);
            } else if (parentGroup) {
                const groupContent = this.renderGroupTitle(parentGroup, index);
                groupStatus.set(parentGroup.title, true);
                content.push(groupContent);
                content.push(optionContent);
            } else {
                content.push(optionContent);
            }
        });
        return <div className={`${prefixCls}-left-list`} role="list" aria-label="Option list">{content}</div>;
    }

    getFullPath(item: ResolvedDataItem): Array<FullPathItem> | undefined {
        const { type, showPath } = this.props;
        const shouldShowPath = type === strings.TYPE_TREE_TO_LIST && showPath === true;

        if (!shouldShowPath || !Array.isArray(item.path)) {
            return undefined;
        }

        return item.path.map((pathItem: FullPathItem) => ({ ...pathItem }));
    }

    renderRightItem = (item: ResolvedDataItem, sortableHandle?: any): React.ReactNode => {
        const { renderSelectedItem, draggable, type, showPath } = this.props;
        const onRemove = () => this.foundation.handleSelectOrRemove(item);
        const rightItemCls = cls({
            [`${prefixCls}-item`]: true,
            [`${prefixCls}-right-item`]: true,
            [`${prefixCls}-right-item-draggable`]: draggable
        });
        const shouldShowPath = type === strings.TYPE_TREE_TO_LIST && showPath === true;
        const fullPath = this.getFullPath(item);

        const label = shouldShowPath ? this.foundation._generatePath(item) : item.label;

        if (renderSelectedItem) {
            return renderSelectedItem({ ...item, fullPath, onRemove, sortableHandle });
        }

        const DragHandle = sortableHandle && sortableHandle(() => (
            <IconHandle role="button" aria-label="Drag and sort" className={`${prefixCls}-right-item-drag-handler`} />
        ));

        return (
            // https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes/tabindex
            <div role="listitem" className={rightItemCls} key={item.key}>
                {draggable && sortableHandle ? <DragHandle /> : null}
                <div className={`${prefixCls}-right-item-text`}>{label}</div>
                <IconClose
                    onClick={onRemove}
                    aria-disabled={item.disabled}
                    className={cls(`${prefixCls}-item-close-icon`, {
                        [`${prefixCls}-item-close-icon-disabled`]: item.disabled
                    })}
                />
            </div>
        );
    }

    renderSortItem = (props: RenderItemProps): React.ReactNode => {
        const { id, sortableHandle } = props;
        const { selectedItems } = this.state;
        const selectedData = [...selectedItems.values()];
        const item = selectedData.find(item => item.key === id);
        return this.renderRightItem(item, sortableHandle);
    }

    renderEmpty(type: string, emptyText: React.ReactNode) {
        const emptyCls = cls({
            [`${prefixCls}-empty`]: true,
            [`${prefixCls}-right-empty`]: type === 'right',
            [`${prefixCls}-left-empty`]: type === 'left',
        });
        return <div aria-label="empty" className={emptyCls}>{emptyText}</div>;
    }

    renderRightSortableList(selectedData: Array<ResolvedDataItem>) {
        const sortItems = selectedData.map(item => item.key);
        const sortList = <Sortable
            strategy={verticalListSortingStrategy} 
            onSortEnd={this.onSortEnd} 
            items={sortItems} 
            renderItem={this.renderSortItem} 
            prefix={`${prefixCls}-right-item`}
            dragOverlayCls={`${prefixCls}-right-item-drag-item-move`}
        />;
        return sortList;
    }

    renderVirtualizedItem = ({ index, style, data }: ListChildComponentProps<ResolvedDataItem[]>) => (
        <div role="presentation" style={style}>
            {this.renderRightItem(data[index])}
        </div>
    );

    renderVirtualizedSelectedList(selectedData: Array<ResolvedDataItem>) {
        const { virtualize } = this.props;
        if (!virtualize || isEmpty(virtualize)) {
            return null;
        }
        const { height, width, itemSize } = virtualize;

        // Keep item identity stable when removing/inserting items.
        // Otherwise react-window may reuse DOM nodes by index and cause visual glitches.
        const itemKey = (index: number) => {
            const item = selectedData[index];
            return item?.key ?? index;
        };

        const listCls = `${prefixCls}-right-list ${prefixCls}-right-virtual-list`;

        // Use AutoSizer to automatically calculate height if height is not specified or is percentage
        if (typeof height !== 'number') {
            return (
                <div style={{ flexGrow: 1, minHeight: 0 }}>
                    <AutoSizer defaultHeight={height} defaultWidth={width}>
                        {({ height: autoHeight, width: autoWidth }: { height: string | number; width: string | number }) => (
                            <VirtualList
                                height={autoHeight}
                                // Keep consistent with existing TreeSelect usage: AutoSizer width may be string (e.g. '100%').
                                // @ts-ignore react-window typing expects number but runtime can handle CSS width strings.
                                width={autoWidth}
                                itemCount={selectedData.length}
                                itemData={selectedData}
                                itemSize={itemSize}
                                itemKey={itemKey}
                                className={listCls}
                                // @ts-ignore react-window typing is too strict for custom outer element
                                outerElementType={VirtualizedSelectedListOuter}
                            >
                                {this.renderVirtualizedItem}
                            </VirtualList>
                        )}
                    </AutoSizer>
                </div>
            );
        }

        // Directly use VirtualList with specified height
        return (
            <VirtualList
                height={height}
                width={width || '100%'}
                itemCount={selectedData.length}
                itemData={selectedData}
                itemSize={itemSize}
                itemKey={itemKey}
                className={listCls}
                // @ts-ignore react-window typing is too strict for custom outer element
                outerElementType={VirtualizedSelectedListOuter}
            >
                {this.renderVirtualizedItem}
            </VirtualList>
        );
    }

    renderRight(locale: Locale['Transfer']) {
        const { selectedItems } = this.state;
        const { emptyContent, renderSelectedPanel, draggable, virtualize } = this.props;
        const selectedData = [...selectedItems.values()].map(item => ({
            ...item,
            fullPath: this.getFullPath(item)
        }));

        // when custom render panel
        const renderProps: SelectedPanelProps = {
            length: selectedData.length,
            selectedData,
            onClear: () => this.foundation.handleClear(),
            onRemove: item => this.foundation.handleSelectOrRemove(item),
            onSortEnd: props => this.onSortEnd(props)
        };
        if (renderSelectedPanel) {
            return renderSelectedPanel(renderProps);
        }
        const selectedToken = locale.selected;
        const selectedText = selectedToken.replace('${total}', `${selectedData.length}`);
        const hasValidSelected = selectedData.findIndex(item => !item.disabled) !== -1;
        const headerConfig = {
            totalContent: selectedText,
            allContent: locale.clear,
            onAllClick: () => this.foundation.handleClear(),
            type: 'right',
            showButton: Boolean(selectedData.length) && hasValidSelected,
            num: selectedData.length,
        };
        const headerCom = this.renderHeader(headerConfig);
        const emptyCom = this.renderEmpty('right', emptyContent.right ? emptyContent.right : locale.emptyRight);
        const panelCls = `${prefixCls}-right`;

        let content = null;

        // Check if virtualization should be used
        const shouldVirtualize = virtualize && !isEmpty(virtualize);

        switch (true) {
            // when empty
            case !selectedData.length:
                content = emptyCom;
                break;
            // Use virtualized list when virtualize prop is provided
            case shouldVirtualize && selectedData.length && !draggable:
                content = this.renderVirtualizedSelectedList(selectedData);
                break;
            // Use normal list
            case !shouldVirtualize && selectedData.length && !draggable:
                const list = (
                    <div className={`${prefixCls}-right-list`} role="list" aria-label="Selected list">
                        {selectedData.map(item => this.renderRightItem({ ...item }))}
                    </div>
                );
                content = list;
                break;
            // Use sortable list when draggable is true
            case selectedData.length && draggable:
                content = this.renderRightSortableList(selectedData);
                break;
            default:
                break;
        }

        return (
            <section className={panelCls}>
                {headerCom}
                {content}
            </section>
        );
    }

    render() {
        const { className, style, disabled, renderSelectedPanel, renderSourcePanel, ...rest } = this.props;
        const transferCls = cls(prefixCls, className, {
            [`${prefixCls}-disabled`]: disabled,
            [`${prefixCls}-custom-panel`]: renderSelectedPanel && renderSourcePanel,
        });

        return (
            <LocaleConsumer componentName="Transfer">
                {(locale: Locale['Transfer']) => (
                    <div
                        ref={this.rootRef}
                        className={transferCls}
                        style={style}
                        aria-label={(this.props as any)['aria-label']}
                        aria-labelledby={(this.props as any)['aria-labelledby']}
                        aria-errormessage={(this.props as any)['aria-errormessage']}
                        aria-describedby={(this.props as any)['aria-describedby']}
                        aria-invalid={(this.props as any)['aria-invalid']}
                        {...this.getDataAttr(rest)}
                    >
                        {this.renderLeft(locale)}
                        {this.renderRight(locale)}
                        <AgentComponent
                            getAdapter={this.getAgentAdapter}
                        />
                    </div>
                )}
            </LocaleConsumer>
        );
    }

    getAgentAdapter = () => {
        const resolveItem = (target: unknown) => {
            const byKey = this.state.data.find(d => d.key === target);
            if (byKey) {
                return byKey;
            }
            const matched = resolveAgentOption(
                this.state.data,
                target,
                d => d.value,
                d => extractAgentText(d.label),
                'Transfer item'
            );
            if (!matched) {
                throw new Error(`Transfer item not found: ${String(target)}`);
            }
            return matched;
        };

        // Validate all targets against a single snapshot before mutating state so batch
        // operations stay atomic under React 18 batching and controlled mode.
        const applySelectionBatch = (params: Record<string, any> | undefined, mode: 'select' | 'deselect') => {
            if (this.props.disabled) {
                throw new Error('Transfer is disabled');
            }
            const raw = params?.values ?? params?.keys ?? (params?.value ?? params?.key ?? params?.label);
            const targets = Array.isArray(raw) ? raw : [raw];
            const resolved: DataItem[] = [];
            for (const target of targets) {
                const item = resolveItem(target);
                if (item.disabled) {
                    throw new Error(`Transfer item is disabled: ${String(target)}`);
                }
                resolved.push(item);
            }
            const nextSelected = new Map(this.state.selectedItems);
            const changedItems: DataItem[] = [];
            for (const item of resolved) {
                const isSelected = nextSelected.has(item.key);
                if (mode === 'select' && !isSelected) {
                    nextSelected.set(item.key, item);
                    changedItems.push(item);
                } else if (mode === 'deselect' && isSelected) {
                    nextSelected.delete(item.key);
                    changedItems.push(item);
                }
            }
            if (changedItems.length === 0) {
                return;
            }
            for (const item of changedItems) {
                const changedItem = (this.foundation as any)._injectFullPath(item);
                if (mode === 'select') {
                    this.adapter.notifySelect(changedItem);
                } else {
                    this.adapter.notifyDeselect(changedItem);
                }
            }
            if (!(this.foundation as any)._isControlledComponent()) {
                this.adapter.updateSelected(nextSelected);
            }
            (this.foundation as any)._notifyChange(nextSelected);
        };

        return {
            type: 'transfer',
            getElement: () => this.rootRef.current,
            getMeta: () => ({
                disabled: Boolean(this.props.disabled),
            }),
            getState: () => {
                const { values } = this.foundation.getValuesAndItemsFromMap(this.state.selectedItems);
                return {
                    selectedValues: toAgentSerializable(values),
                    selectedKeys: Array.from(this.state.selectedItems.keys()),
                    totalCount: this.state.data.length,
                };
            },
            getItems: () =>
                this.state.data.map(item => ({
                    key: item.key,
                    value: toAgentSerializable(item.value),
                    label: extractAgentText(item.label),
                    selected: this.state.selectedItems.has(item.key),
                    disabled: Boolean(item.disabled),
                })),
            actions: {
                select: {
                    description: 'Select item(s) by key, value, or label',
                    inputSchema: {
                        type: 'object' as const,
                        properties: {
                            values: { type: 'array' as const },
                            keys: { type: 'array' as const },
                            value: { type: ['string', 'number'] as const },
                            key: { type: ['string', 'number'] as const },
                            label: { type: 'string' as const },
                        },
                    },
                    execute: (params?: Record<string, any>) => {
                        applySelectionBatch(params, 'select');
                    },
                },
                deselect: {
                    description: 'Deselect item(s) by key, value, or label',
                    inputSchema: {
                        type: 'object' as const,
                        properties: {
                            values: { type: 'array' as const },
                            keys: { type: 'array' as const },
                            value: { type: ['string', 'number'] as const },
                            key: { type: ['string', 'number'] as const },
                            label: { type: 'string' as const },
                        },
                    },
                    execute: (params?: Record<string, any>) => {
                        applySelectionBatch(params, 'deselect');
                    },
                },
                setValue: {
                    description: 'Replace selected values with the given array',
                    inputSchema: {
                        type: 'object' as const,
                        properties: {
                            values: { type: 'array' as const },
                            value: { type: 'array' as const },
                        },
                    },
                    execute: (params?: Record<string, any>) => {
                        if (this.props.disabled) {
                            throw new Error('Transfer is disabled');
                        }
                        const raw = params?.values ?? params?.value;
                        const targets = Array.isArray(raw) ? raw : [];
                        const resolvedItems = targets.map(resolveItem);
                        const desiredKeys = new Set(resolvedItems.map(item => item.key));
                        for (const item of resolvedItems) {
                            if (item.disabled && !this.state.selectedItems.has(item.key)) {
                                throw new Error(`Transfer item is disabled: ${String(item.key)}`);
                            }
                        }
                        for (const [key, item] of this.state.selectedItems.entries()) {
                            if (item.disabled && !desiredKeys.has(key)) {
                                throw new Error(`Transfer item is disabled: ${String(key)}`);
                            }
                        }
                        this.foundation.handleSelect(resolvedItems.map(item => item.value));
                    },
                },
                selectAll: {
                    description: 'Select all available items',
                    execute: () => {
                        if (this.props.disabled) {
                            throw new Error('Transfer is disabled');
                        }
                        this.foundation.handleAll(true);
                    },
                },
                clear: {
                    description: 'Clear all selected items',
                    execute: () => {
                        if (this.props.disabled) {
                            throw new Error('Transfer is disabled');
                        }
                        this.foundation.handleClear();
                    },
                },
            },
        };
    };
}

export default Transfer;
