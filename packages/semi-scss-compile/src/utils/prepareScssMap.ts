export type ScssFiles = Record<string, string>;

export interface ScssMap {
    components: Record<string, ScssFiles>;
    theme: ScssFiles
}

// This order controls variable precedence in custom.scss only. The CSS entry
// must retain the original component order to preserve the cascade.
const variableOrder = [
    'tooltip', 'anchor', 'autoComplete', 'avatar', 'backtop', 'badge', 'banner', 'breadcrumb', 'button',
    'calendar', 'card', 'carousel', 'cascader', 'checkbox', 'collapse', 'collapsible', 'datePicker',
    'descriptions', 'divider', 'dropdown', 'empty', 'form', 'grid', 'highlight', 'image', 'input',
    'inputNumber', 'list', 'modal', 'navigation', 'notification', 'pagination', 'popconfirm', 'popover',
    'progress', 'radio', 'rating', 'scrollList', 'select', 'sideSheet', 'skeleton', 'slider', 'space',
    'spin', 'steps', 'switch', 'table', 'tabs', 'tag', 'tagInput', 'timePicker', 'timeline', 'toast',
    'transfer', 'tree', 'treeSelect', 'typography', 'upload'
];

export function prepareScssMap(source: ScssMap) {
    const { 'local.scss': local, 'custom.scss': custom, ...theme } = source.theme;
    const components: ScssMap['components'] = Object.create(null);
    const names = Object.keys(source.components);
    const imports = ['theme/index', 'theme/global'];
    if (theme['animation.scss']) {
        imports.push('theme/animation');
    }

    for (const name of names) {
        const entry = name === '_portal' ? 'portal' : name === 'keyframes' ? 'rotate' : name;
        imports.push(`components/${name}/${entry}`);

        // The caller can cache and reuse the same source files across themes.
        const files = { ...source.components[name] };
        if (local && files['variables.scss']) {
            files['variables.scss'] += `\n\n\n\n//inject custom theme variables\n${local}`;
        }
        components[name] = files;
    }
    imports.push('components/button/iconButton', 'components/input/textarea');

    if (custom) {
        const variables = names
            .sort((a, b) => variableOrder.indexOf(a) - variableOrder.indexOf(b))
            .map(name => components[name]['variables.scss'])
            .filter(Boolean);
        theme['index.scss'] = [
            theme['index.scss'], ...variables, local || '', `body:not(:not(body)){${custom}};`, ''
        ].join('\n');
    }

    const index = imports.map(file => `@import "./${file}.scss";\n`).join('');
    return { components, theme, index };
}
